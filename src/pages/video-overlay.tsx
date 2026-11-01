import '~/instrument';

import * as Sentry from '@sentry/react';
import type { CSSProperties, ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import render from '~app/render';
import { useTwitch } from '~context/twitch';

import { getUser } from '~/api/twitch';
import { StateEventName, useQuizUpdate } from '~/hooks/useQuizUpdate';
import '~/i18n/lang';
import { getAnswerShares } from '~/lib/answerStats';
import type { AnswerShare } from '~/lib/answerStats';
import backend from '~/lib/backend';
import { useCountdown } from '~/lib/serverClock';
import supabase from '~/supabase';
import '~/styles/globals.css';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type ScoringType = 'correct_count' | 'time_bonus' | 'weighted';

type Question = {
	id: string;
	title: string;
	answer1: string;
	answer2: string;
	answer3: string | null;
	answer4: string | null;
	good_answer: number;
	points?: number;
	// Set by the backend when the question starts (server clock).
	started_at?: string | null;
};

type ViewerScore = { viewerId: string; name: string; score: number };
type LeaderboardResponse = { scores: ViewerScore[]; scoringType: string };

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const LABELS = ['A', 'B', 'C', 'D'];

const CARD_STYLE: CSSProperties = {
	background: 'rgba(24, 24, 27, 0.92)',
	backdropFilter: 'blur(20px)',
	border: '1px solid rgba(145, 70, 255, 0.2)',
	borderRadius: '1rem',
	boxShadow: '0 -4px 32px rgba(0,0,0,0.5), 0 0 60px rgba(145,70,255,0.08)',
};

const AVATAR_GRADIENTS = [
	'linear-gradient(135deg, #9146ff, #00d2ff)',
	'linear-gradient(135deg, #00d2ff, #0070f3)',
	'linear-gradient(135deg, #ff6b6b, #ff9f43)',
	'linear-gradient(135deg, #e056fd, #686de0)',
	'linear-gradient(135deg, #00b894, #00cec9)',
];

function getAnswers(q: Question): string[] {
	return [q.answer1, q.answer2, q.answer3, q.answer4].filter(Boolean) as string[];
}

// ---------------------------------------------------------------------------
// Atoms
// ---------------------------------------------------------------------------

function ShimmerBar({ color }: { color?: string }) {
	if (color) {
		return <div style={{ height: '2px', background: color }} />;
	}
	return (
		<div
			style={{
				height: '2px',
				background: 'linear-gradient(90deg, #9146ff, #00d2ff, #9146ff)',
				backgroundSize: '200% 100%',
				animation: 'shimmer 3s linear infinite',
			}}
		/>
	);
}

function QuizBadge({
	viewerName,
	color,
	onRequestIdShare,
}: {
	viewerName: string;
	color: string;
	// Set while the viewer still plays under a random pseudo
	onRequestIdShare?: () => void;
}) {
	const { t } = useTranslation();
	return (
		<div className="flex items-center gap-1.5 px-3 pt-2.5 pb-0.5">
			<span
				style={{
					display: 'inline-block',
					width: '0.4375rem',
					height: '0.4375rem',
					borderRadius: '50%',
					background: color,
					boxShadow: `0 0 8px ${color}`,
					animation: 'pulse-dot 1.8s ease-in-out infinite',
					flexShrink: 0,
				}}
			/>
			<span className="text-[0.75rem] font-bold uppercase tracking-[1.2px]" style={{ color }}>
				Quickiz
			</span>
			<span className="ml-auto text-[0.75rem] text-[#adadb8] font-medium truncate max-w-[6.875rem]">
				{viewerName}
			</span>
			{onRequestIdShare && (
				<button
					onClick={onRequestIdShare}
					className="text-[0.6875rem] text-[#9146ff] font-semibold underline underline-offset-2 hover:opacity-80 shrink-0"
					title={t('Share your Twitch identity to appear with your pseudo on the leaderboard.')}
				>
					{t('Use my Twitch name')}
				</button>
			)}
		</div>
	);
}

type AnswerState = 'idle' | 'selected' | 'correct' | 'wrong' | 'dim';

function AnswerBtn({
	label,
	text,
	state,
	onClick,
	disabled,
	share,
}: {
	label: string;
	text: string;
	state: AnswerState;
	onClick?: () => void;
	disabled?: boolean;
	// Share of viewers who picked this answer (answer reveal only)
	share?: AnswerShare;
}) {
	const cardStyle: CSSProperties =
		state === 'selected'
			? {
					background: 'rgba(145,70,255,0.18)',
					border: '1px solid #9146ff',
					boxShadow: '0 0 0 1px rgba(145,70,255,0.3)',
				}
			: state === 'correct'
				? {
						background: 'rgba(35,180,100,0.15)',
						border: '1px solid #23b464',
						boxShadow: '0 0 0 1px rgba(35,180,100,0.25)',
					}
				: state === 'wrong'
					? { background: 'rgba(240,71,71,0.12)', border: '1px solid rgba(240,71,71,0.5)' }
					: state === 'dim'
						? {
								background: 'rgba(255,255,255,0.04)',
								border: '1px solid rgba(255,255,255,0.08)',
								opacity: 0.28,
							}
						: {
								background: 'rgba(255,255,255,0.04)',
								border: '1px solid rgba(255,255,255,0.08)',
							};

	const badgeStyle: CSSProperties =
		state === 'selected'
			? { background: '#9146ff', color: '#fff' }
			: state === 'correct'
				? { background: '#23b464', color: '#fff' }
				: state === 'wrong'
					? { background: '#f04747', color: '#fff' }
					: { background: 'rgba(145,70,255,0.35)', color: '#e3d1ff' };

	const textColor = state === 'correct' ? '#23b464' : state === 'wrong' ? '#f04747' : '#efeff1';

	return (
		<button
			onClick={onClick}
			disabled={disabled}
			className="relative overflow-hidden rounded-[0.625rem] p-2.5 text-left flex gap-1.5 items-start transition-all duration-150 disabled:cursor-not-allowed"
			// Keep the stats of dimmed answers readable
			style={share && state === 'dim' ? { ...cardStyle, opacity: 0.6 } : cardStyle}
		>
			{share && (
				<span
					className="absolute inset-y-0 left-0 transition-[width] duration-700 ease-out"
					style={{
						width: `${share.percent}%`,
						background:
							state === 'correct' ? 'rgba(35,180,100,0.22)' : 'rgba(255,255,255,0.08)',
					}}
				/>
			)}
			<span
				className="relative shrink-0 w-6 h-6 rounded-[0.375rem] flex items-center justify-center text-[0.8125rem] font-black mt-px"
				style={badgeStyle}
			>
				{label}
			</span>
			<span
				className="relative grow text-[1rem] font-medium leading-[1.35]"
				style={{
					color: textColor,
					textDecoration: state === 'wrong' ? 'line-through' : undefined,
				}}
			>
				{text}
			</span>
			{share && (
				<span className="relative shrink-0 text-right leading-tight mt-px tabular-nums">
					<span className="block text-[0.9375rem] font-black" style={{ color: textColor }}>
						{share.percent}%
					</span>
					<span className="block text-[0.6875rem] font-medium text-[#adadb8]">{share.count}</span>
				</span>
			)}
		</button>
	);
}

function OverlayCard({ shimmerColor, children }: { shimmerColor?: string; children: ReactNode }) {
	return (
		<div className="fixed inset-0 pointer-events-none flex flex-col justify-end pb-12 px-3">
			<div className="w-full overflow-hidden pointer-events-auto" style={CARD_STYLE}>
				<ShimmerBar color={shimmerColor} />
				{children}
			</div>
		</div>
	);
}

// ---------------------------------------------------------------------------
// Timer Ring
// ---------------------------------------------------------------------------

const SMALL_R = 17;
const SMALL_CIRC = 2 * Math.PI * SMALL_R;

function TimerRing({ timeLeft, duration }: { timeLeft: number; duration: number }) {
	const expired = timeLeft === 0;
	const urgent = timeLeft <= 5;
	const color = urgent ? '#f04747' : '#9146ff';
	const offset = SMALL_CIRC * Math.max(0, 1 - timeLeft / duration);

	if (expired) {
		return (
			<div
				className="shrink-0 w-10 h-10 rounded-full flex items-center justify-center"
				style={{
					border: '2px solid rgba(173,173,184,0.25)',
					background: 'rgba(173,173,184,0.07)',
				}}
			>
				<span className="text-[1.0625rem]">⌛</span>
			</div>
		);
	}

	return (
		<div className="relative shrink-0 w-10 h-10">
			<svg viewBox="0 0 40 40" width="100%" height="100%" style={{ transform: 'rotate(-90deg)' }}>
				<circle
					cx="20"
					cy="20"
					r={SMALL_R}
					fill="none"
					stroke="rgba(145,70,255,0.12)"
					strokeWidth="3"
				/>
				<circle
					cx="20"
					cy="20"
					r={SMALL_R}
					fill="none"
					stroke={color}
					strokeWidth="3"
					strokeLinecap="round"
					strokeDasharray={SMALL_CIRC}
					strokeDashoffset={offset}
					style={{
						filter: `drop-shadow(0 0 3px ${color}88)`,
						transition: 'stroke-dashoffset 1s linear',
					}}
				/>
			</svg>
			<div className="absolute inset-0 flex items-center justify-center">
				<span
					className="text-[0.9375rem] font-black tabular-nums"
					style={{
						color: urgent ? '#f04747' : '#efeff1',
						animation: urgent ? 'shake .15s ease infinite alternate' : undefined,
					}}
				>
					{timeLeft}
				</span>
			</div>
		</div>
	);
}

// ---------------------------------------------------------------------------
// Question
// ---------------------------------------------------------------------------

function QuestionView({
	question,
	duration,
	viewerId,
	viewerName,
	selectedAnswer,
	onAnswer,
}: {
	question: Question;
	duration: number;
	viewerId: string;
	viewerName: string;
	selectedAnswer: number | null;
	// index is null when the answer could not be recorded by the backend
	onAnswer: (index: number | null, timeLeft: number | null) => void;
}) {
	const { t } = useTranslation();
	const [sendFailed, setSendFailed] = useState(false);
	// started_at is always set: broadcasts and resyncs are both built from the DB.
	const timeLeft = useCountdown(question.started_at, duration);
	const answers = getAnswers(question);

	const isLocked = selectedAnswer !== null || timeLeft === 0;

	const handleClick = async (index: number) => {
		if (isLocked) {
			return;
		}
		onAnswer(index, timeLeft);
		setSendFailed(false);
		try {
			// viewerId is NOT sent — the backend uses the Twitch JWT identity instead.
			await backend.post('/api/quiz/answer', {
				answer: index,
				questionId: question.id,
				viewerName,
			});
		} catch (err) {
			// Unselect so the viewer is not shown points for an answer the backend never stored.
			console.error('[Quickiz] Failed to send answer:', err);
			onAnswer(null, null);
			setSendFailed(true);
		}
	};

	return (
		<>
			<div className="flex items-center gap-3 px-3.5 pt-3 pb-2.5">
				<p className="flex-1 text-[1.125rem] font-bold leading-snug text-[#efeff1]">
					{question.title}
				</p>
				<TimerRing timeLeft={timeLeft} duration={duration} />
			</div>
			<div className="grid grid-cols-2 gap-2 px-3 pb-3">
				{answers.map((ans, i) => (
					<AnswerBtn
						key={i}
						label={LABELS[i]}
						text={ans}
						state={
							selectedAnswer === i
								? 'selected'
								: isLocked && selectedAnswer === null
									? 'dim'
									: 'idle'
						}
						onClick={() => handleClick(i)}
						disabled={isLocked}
					/>
				))}
			</div>
			{sendFailed && (
				<p className="px-3.5 pb-2.5 -mt-1 text-[0.75rem] text-[#f04747]">
					{t('Your answer could not be sent, please try again.')}
				</p>
			)}
		</>
	);
}

// ---------------------------------------------------------------------------
// Answer reveal
// ---------------------------------------------------------------------------

function ResultBadge({
	isCorrect,
	timeout,
	points = 1,
}: {
	isCorrect: boolean;
	timeout: boolean;
	points?: number;
}) {
	if (timeout) {
		return (
			<div
				className="shrink-0 w-10 h-10 rounded-full flex items-center justify-center"
				style={{
					border: '2px solid rgba(173,173,184,0.25)',
					background: 'rgba(173,173,184,0.07)',
				}}
			>
				<span className="text-[1.0625rem]">⌛</span>
			</div>
		);
	}
	if (isCorrect) {
		return (
			<div className="shrink-0 flex items-center gap-1.5">
				<span className="text-[0.8125rem] font-black leading-none" style={{ color: '#23b464' }}>
					+{points} pt{points !== 1 ? 's' : ''}
				</span>
				<div
					className="w-10 h-10 rounded-full flex items-center justify-center"
					style={{
						border: '2px solid #23b464',
						background: 'rgba(35,180,100,0.22)',
						boxShadow: '0 0 10px rgba(35,180,100,0.35)',
					}}
				>
					<span className="text-[1.25rem] leading-none">🎉</span>
				</div>
			</div>
		);
	}
	return (
		<div
			className="shrink-0 w-10 h-10 rounded-full flex items-center justify-center"
			style={{ border: '2px solid rgba(240,71,71,0.4)', background: 'rgba(240,71,71,0.1)' }}
		>
			<span className="text-[1.125rem]">😬</span>
		</div>
	);
}

function AnswerRevealView({
	question,
	selectedAnswer,
	earnedPoints,
	answerCounts,
}: {
	question: Question;
	selectedAnswer: number | null;
	earnedPoints: number | null;
	answerCounts?: number[];
}) {
	const { t } = useTranslation();
	const answers = getAnswers(question);
	const shares = answerCounts ? getAnswerShares(answerCounts) : null;
	const total = answerCounts?.reduce((sum, c) => sum + c, 0) ?? 0;
	const isCorrect = selectedAnswer !== null && selectedAnswer === question.good_answer;
	const timeout = selectedAnswer === null;

	return (
		<>
			<div className="flex items-center gap-3 px-3.5 pt-3 pb-2.5">
				<p className="flex-1 text-[1.125rem] font-bold leading-snug text-[#efeff1]">
					{question.title}
				</p>
				<ResultBadge isCorrect={isCorrect} timeout={timeout} points={earnedPoints ?? 1} />
			</div>
			<div className="grid grid-cols-2 gap-2 px-3 pb-3">
				{answers.map((ans, i) => {
					const isGood = i === question.good_answer;
					const isWrong = selectedAnswer === i && !isGood;
					return (
						<AnswerBtn
							key={i}
							label={LABELS[i]}
							text={ans}
							state={isGood ? 'correct' : isWrong ? 'wrong' : 'dim'}
							disabled
							share={shares?.[i]}
						/>
					);
				})}
			</div>
			{answerCounts && (
				<p className="px-3.5 pb-2.5 -mt-1 text-[0.75rem] text-[#adadb8]">
					{t('answersCount', { count: total })}
				</p>
			)}
		</>
	);
}

// ---------------------------------------------------------------------------
// Join screen
// ---------------------------------------------------------------------------

function JoinScreen({ onJoin }: { onJoin: () => void }) {
	const { t } = useTranslation();
	return (
		<div className="px-4 py-6 flex flex-col items-center gap-3.5 text-center">
			<div
				className="w-[3.25rem] h-[3.25rem] rounded-full flex items-center justify-center text-[1.625rem]"
				style={{
					background: 'linear-gradient(135deg, rgba(145,70,255,0.3), rgba(0,210,255,0.15))',
					border: '1px solid rgba(145,70,255,0.3)',
				}}
			>
				🎮
			</div>
			<div>
				<p className="text-[1.0625rem] font-black text-[#efeff1]">{t('Join the quiz')}</p>
				<p className="text-[0.875rem] text-[#adadb8] mt-1.5 leading-relaxed">
					{t('Share your Twitch identity to participate and appear on the leaderboard.')}
				</p>
			</div>
			<button
				onClick={onJoin}
				className="w-full py-2.5 rounded-[0.625rem] text-[0.9375rem] font-bold text-white transition-opacity hover:opacity-90"
				style={{
					background: 'linear-gradient(135deg, #9146ff, #7b2fff)',
					boxShadow: '0 4px 20px rgba(145,70,255,0.4)',
				}}
			>
				{t('Join')}
			</button>
		</div>
	);
}

// ---------------------------------------------------------------------------
// Waiting screen
// ---------------------------------------------------------------------------

function WaitingScreen({ viewerName }: { viewerName: string }) {
	const { t } = useTranslation();
	return (
		<div className="px-4 py-7 flex flex-col items-center gap-2.5 text-center">
			<div className="flex gap-1.5">
				{([0, 0.2, 0.4] as const).map((delay, i) => (
					<span
						key={i}
						className="w-1.5 h-1.5 rounded-full bg-[#9146ff]"
						style={{ animation: `bounce-dot 1.4s ease-in-out ${delay}s infinite` }}
					/>
				))}
			</div>
			<p className="text-[1rem] font-bold text-[#efeff1]">
				{t('Welcome')}, <span style={{ color: '#9146ff' }}>{viewerName}</span>
			</p>
			<p className="text-[0.875rem] text-[#adadb8] leading-relaxed">
				{t('waiting for the streamer to begin the quiz')}
			</p>
		</div>
	);
}

// ---------------------------------------------------------------------------
// Late join screen
// ---------------------------------------------------------------------------

function LateJoinView() {
	const { t } = useTranslation();
	return (
		<div className="px-4 py-7 flex flex-col items-center gap-2.5 text-center">
			<span className="text-[1.5rem]">⏳</span>
			<p className="text-[1rem] font-bold text-[#efeff1]">{t('Question in progress')}</p>
			<p className="text-[0.875rem] text-[#adadb8] leading-relaxed">
				{t('You arrived mid-question. Wait for the next one to participate!')}
			</p>
		</div>
	);
}

// Shown during answer reveal when the viewer missed the question — distinct from
// LateJoinView so the message accurately reflects "answer being revealed" not "in progress".
function WaitingForNextView() {
	const { t } = useTranslation();
	return (
		<div className="px-4 py-7 flex flex-col items-center gap-2.5 text-center">
			<div className="flex gap-1.5">
				{([0, 0.2, 0.4] as const).map((delay, i) => (
					<span
						key={i}
						className="w-1.5 h-1.5 rounded-full bg-[#9146ff]"
						style={{ animation: `bounce-dot 1.4s ease-in-out ${delay}s infinite` }}
					/>
				))}
			</div>
			<p className="text-[1rem] font-bold text-[#efeff1]">{t('Waiting for next question')}</p>
			<p className="text-[0.875rem] text-[#adadb8] leading-relaxed">
				{t('You missed this question. Get ready for the next one!')}
			</p>
		</div>
	);
}

// ---------------------------------------------------------------------------
// Leaderboard
// ---------------------------------------------------------------------------

function LeaderBoardView({ totalQuestions }: { totalQuestions: number }) {
	const { t } = useTranslation();
	const [scores, setScores] = useState<ViewerScore[]>([]);
	const [scoringType, setScoringType] = useState<string>('correct_count');

	useEffect(() => {
		backend.get<LeaderboardResponse>('/api/quiz/leaderboard').then(({ data }) => {
			setScores(data.scores ?? []);
			setScoringType(data.scoringType ?? 'correct_count');
		});
	}, []);

	const medals = ['🥇', '🥈', '🥉'];

	const scoreSuffix =
		scoringType === 'correct_count' ? (
			<span className="text-[0.6875rem] text-[#adadb8] font-medium">/{totalQuestions}</span>
		) : (
			<span className="text-[0.6875rem] text-[#adadb8] font-medium"> pts</span>
		);

	const renderRow = (s: ViewerScore, rank: number) => (
		<li key={s.viewerId} className="flex items-center gap-1.5 min-w-0">
			{rank <= medals.length ? (
				<span className="text-[0.9375rem] w-5 text-center shrink-0">{medals[rank - 1]}</span>
			) : (
				<span className="text-[0.75rem] font-black text-[#adadb8] w-5 text-center shrink-0">{rank}</span>
			)}
			<div
				className="w-4 h-4 rounded-full shrink-0 flex items-center justify-center text-[0.6875rem] font-bold text-white"
				style={{ background: AVATAR_GRADIENTS[(rank - 1) % AVATAR_GRADIENTS.length] }}
			>
				{s.name[0]?.toUpperCase()}
			</div>
			<span className="flex-1 text-[0.8125rem] font-medium text-[#efeff1] truncate min-w-0">{s.name}</span>
			<span className="text-[0.8125rem] font-black text-[#23b464] shrink-0">
				{s.score}
				{scoreSuffix}
			</span>
		</li>
	);

	const nextScores = scores.slice(5, 10);

	return (
		<div className="px-3 py-3 flex gap-3 items-stretch">
			{/* Title */}
			<div className="flex flex-col items-center justify-center text-center shrink-0 w-[22%]">
				<span className="text-[1.5rem]">🏆</span>
				<h2 className="text-[0.9375rem] font-black text-[#efeff1]">{t('Leaderboard')}</h2>
				<span className="text-[0.75rem] text-[#adadb8]">
					{totalQuestions} {t('questions')}
				</span>
			</div>

			<div className="w-px bg-white/[0.06] shrink-0" />

			{scores.length === 0 ? (
				<p className="flex-1 self-center text-[0.8125rem] text-[#adadb8] text-center py-3">
					{t('No answers yet')}
				</p>
			) : (
				<>
					{/* Ranks 1–5 */}
					<ol className="flex flex-col gap-1.5 flex-1 min-w-0">
						{scores.slice(0, 5).map((s, i) => renderRow(s, i + 1))}
					</ol>

					<div className="w-px bg-white/[0.06] shrink-0" />

					{/* Ranks 6–10 */}
					<ol className="flex flex-col gap-1.5 flex-1 min-w-0">
						{nextScores.map((s, i) => renderRow(s, i + 6))}
					</ol>
				</>
			)}
		</div>
	);
}

// ---------------------------------------------------------------------------
// App
// ---------------------------------------------------------------------------

const App = () => {
	const ut = useTwitch();
	const viewerId = ut.authorized?.userId ?? '';

	const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
	// Time remaining (seconds) when viewer clicked their answer — used to compute time_bonus points at reveal time
	const [answerTimeLeft, setAnswerTimeLeft] = useState<number | null>(null);
	const [quizStarted, setQuizStarted] = useState(false);
	// true once the initial HTTP state fetch settles (success or error).
	// Until then we treat any QUESTION event as a potential late join to avoid a
	// race where a Realtime broadcast arrives before the fetch response.
	const [fetchDone, setFetchDone] = useState(false);
	// ID of the question that was already in progress when the viewer opened the overlay.
	// Set once from the initial HTTP fetch — realtime never replays old broadcasts,
	// so this is the only way a mid-session question can reach the viewer.
	const lockedQuestionIdRef = useRef<string | null>(null);
	const scoringTypeRef = useRef<ScoringType>('correct_count');
	const [viewerName, setViewerName] = useState<string>(() => {
		const stored = localStorage.getItem('quickiz_viewer_name');
		if (stored) {
			return stored;
		}
		const generated = `Viewer-${crypto.randomUUID().slice(0, 6)}`;
		localStorage.setItem('quickiz_viewer_name', generated);
		return generated;
	});
	const [isJoined, setIsJoined] = useState<boolean>(() => Twitch.ext.viewer.isLinked);
	const [isLinked, setIsLinked] = useState<boolean>(() => Twitch.ext.viewer.isLinked);

	useEffect(() => {
		document.body.style.background = 'transparent';
		document.documentElement.style.background = 'transparent';
		// Every overlay size is in rem: scaling the root font-size with the iframe
		// width keeps the card readable from a small player up to fullscreen.
		document.documentElement.style.fontSize = 'clamp(14px, 1.25vw, 30px)';
	}, []);

	// DEBUG: the card sometimes overflows the visible video. Compare the iframe
	// size with the player/video sizes reported by Twitch to find out why.
	// Every measurement is a breadcrumb; a Sentry event is sent (once per size,
	// debounced) only when the iframe does not look like the 16:9 video.
	useEffect(() => {
		let display: string | undefined;
		let video: string | undefined;
		let timer: ReturnType<typeof setTimeout> | undefined;
		const reported = new Set<string>();

		const measure = (reason: string) => {
			const { innerWidth: w, innerHeight: h } = window;
			const ratio = w / h;
			const [displayW, displayH] = (display ?? '').split('x').map(Number);
			const size = {
				reason,
				iframe: `${w}x${h}`,
				ratio: Number(ratio.toFixed(3)),
				displayResolution: display,
				videoResolution: video,
				box16x9: `${Math.round(Math.min(w, (h * 16) / 9))}x${Math.round(Math.min(h, (w * 9) / 16))}`,
				devicePixelRatio: window.devicePixelRatio,
			};
			Sentry.addBreadcrumb({ category: 'overlay.size', level: 'info', data: size });

			const notVideoRatio = Math.abs(ratio - 16 / 9) > 0.04;
			const biggerThanPlayer = displayW > 0 && (w > displayW + 2 || h > displayH + 2);
			const key = `${size.iframe}|${display}`;
			if ((notVideoRatio || biggerThanPlayer) && !reported.has(key)) {
				reported.add(key);
				Sentry.captureMessage('Overlay iframe size mismatch', {
					level: 'warning',
					tags: { 'overlay.not_16x9': notVideoRatio, 'overlay.bigger_than_player': biggerThanPlayer },
					contexts: { overlaySize: size },
				});
			}
		};
		// Resizes come in bursts (theater mode, fullscreen): only keep the final size.
		const schedule = (reason: string) => {
			clearTimeout(timer);
			timer = setTimeout(() => measure(reason), 1000);
		};

		Twitch.ext.onContext((context, changed) => {
			display = context.displayResolution;
			video = context.videoResolution;
			if (changed.includes('displayResolution') || changed.includes('videoResolution')) {
				schedule('context');
			}
		});
		const onResize = () => schedule('resize');
		window.addEventListener('resize', onResize);
		schedule('mount');
		return () => {
			clearTimeout(timer);
			window.removeEventListener('resize', onResize);
		};
	}, []);

	// Last JWT held while playing under a random pseudo. Twitch issues a new
	// opaque id on identity share: the backend needs this token to move the
	// answers sent under the old id to the new one.
	const previousTokenRef = useRef<string | null>(null);

	// Twitch re-fires onAuthorized (new JWT, ut.authorized changes) when the viewer
	// grants identity sharing — viewer.onChanged only covers subscription changes.
	useEffect(() => {
		if (!Twitch.ext.viewer.isLinked || !Twitch.ext.viewer.id) {
			previousTokenRef.current = ut.authorized?.token ?? null;
			return;
		}
		setIsJoined(true);
		setIsLinked(true);
		getUser(Twitch.ext.viewer.id)
			.then((user) => {
				setViewerName(user.display_name);
				const previousToken = previousTokenRef.current;
				if (previousToken) {
					previousTokenRef.current = null;
					return backend.post('/api/quiz/viewer-name', {
						viewerName: user.display_name,
						previousToken,
					});
				}
			})
			.catch((err) => console.error('[Quickiz] Failed to resolve viewer name:', err));
	}, [ut.authorized]);

	const handleJoin = () => {
		Twitch.ext.actions.requestIdShare();
		setIsJoined(true);
	};

	// Lets a viewer who declined at join time share their identity later on.
	// The pseudo is swapped by the ut.authorized effect once Twitch confirms.
	const requestIdShare = isLinked ? undefined : () => Twitch.ext.actions.requestIdShare();

	const channelId = ut.authorized?.channelId;
	const {
		quizState: { name, data },
		resync,
	} = useQuizUpdate(`quickiz.${channelId}`);

	// Fetch current state on mount so viewers who arrive mid-session land on the right screen.
	// AbortController cancels the stale first-mount fetch when React Strict Mode
	// unmounts/remounts the component, preventing it from clobbering the fresh fetch.
	useEffect(() => {
		const controller = new AbortController();
		resync(controller.signal)
			.then((state) => {
				if (state.stateName === 'QUESTION') {
					const q = (state.stateData as { question?: { id: string } })?.question;
					if (q) {
						lockedQuestionIdRef.current = q.id;
					}
				}
				setFetchDone(true);
			})
			.catch((err) => {
				if (!controller.signal.aborted) {
					// On genuine failure (not an intentional abort) unblock rendering so
					// the viewer isn't stuck on LateJoinView forever.
					setFetchDone(true);
					console.error('[Quickiz] Failed to fetch initial quiz state:', err);
				}
			});
		return () => controller.abort();
	}, []);

	// Real-time fallback: subscribe to Postgres Changes on this streamer's quiz rows,
	// in case a broadcast is lost.
	//
	// Only the quiz table is watched: every transition (session and broadcast
	// routes) writes question rows first and the quiz row LAST, so the quiz
	// update is the one that guarantees a consistent state. The question table
	// has no streamer_id and can't be filtered server-side — watching it made
	// every viewer refetch on any channel's question change.
	// The 300 ms debounce coalesces the quiz updates of a single transition
	// (e.g. other quizzes reset + active quiz) into one /api/quiz/state fetch.
	//
	// lockedQuestionIdRef is intentionally NOT updated here — it is set once from
	// the initial HTTP fetch and must never be overwritten by re-syncs.
	useEffect(() => {
		if (!fetchDone || !channelId) return;

		let debounceTimer: ReturnType<typeof setTimeout> | null = null;

		const syncState = () => {
			if (debounceTimer) clearTimeout(debounceTimer);
			debounceTimer = setTimeout(() => {
				// ignore errors — next DB change will trigger a new attempt
				resync().catch(() => {});
			}, 300);
		};

		const sub = supabase
			.channel(`quiz-db-changes.${channelId}`)
			.on(
				'postgres_changes',
				{
					event: 'UPDATE',
					schema: 'public',
					table: 'quiz',
					filter: `streamer_id=eq.${channelId}`,
				},
				syncState,
			)
			.subscribe();

		return () => {
			if (debounceTimer) clearTimeout(debounceTimer);
			sub.unsubscribe();
		};
	}, [fetchDone, channelId]);

	// Re-sync on WebSocket reconnect: if the Supabase channel drops and
	// re-establishes, any broadcast sent during the gap would have been missed.
	// A separate lightweight channel subscription detects the reconnect event and
	// re-fetches the current state via HTTP (including IDLE: the quiz may have
	// been stopped during the gap).
	// lockedQuestionIdRef is intentionally NOT updated here.
	useEffect(() => {
		if (!fetchDone || !channelId) return;
		let subscribeCount = 0;
		const sub = supabase.channel(`quiz-reconnect.${channelId}`).subscribe((status) => {
			if (status !== 'SUBSCRIBED') return;
			subscribeCount += 1;
			if (subscribeCount <= 1) return; // skip the initial connection
			resync().catch(() => {
				/* ignore */
			});
		});
		return () => {
			sub.unsubscribe();
		};
	}, [fetchDone, channelId]);

	// Only reset when a genuinely new question starts — not when transitioning to ANSWER_REVEAL
	useEffect(() => {
		if (name === StateEventName.QUESTION) {
			setSelectedAnswer(null);
			setAnswerTimeLeft(null);
		}
	}, [(data as { question?: Question } | undefined)?.question?.id]);

	useEffect(() => {
		if (name === StateEventName.QUESTION) {
			setQuizStarted(true);
		}
	}, [name]);

	// Derive accent color and shimmer from current state
	let accentColor = '#9146ff';
	let shimmerColor: string | undefined;

	if (name === StateEventName.ANSWER_REVEAL) {
		const q = (data as { question?: Question } | undefined)?.question;
		if (!q || selectedAnswer === null) {
			accentColor = '#adadb8';
			shimmerColor = '#adadb8';
		} else if (selectedAnswer === q.good_answer) {
			accentColor = '#23b464';
			shimmerColor = 'linear-gradient(90deg, #23b464, #00d2ff)';
		} else {
			accentColor = '#f04747';
			shimmerColor = 'linear-gradient(90deg, #f04747, #ff9f43)';
		}
	} else if (name === StateEventName.LEADERBOARD) {
		accentColor = '#ffc700';
		shimmerColor = 'linear-gradient(90deg, #ffc700, #ff9f43)';
	}

	// Streamer hid the overlay — nothing is rendered for any viewer.
	if (name === StateEventName.HIDDEN) {
		return null;
	}

	if (!isJoined) {
		return (
			<OverlayCard>
				<JoinScreen onJoin={handleJoin} />
			</OverlayCard>
		);
	}

	if (name === StateEventName.QUESTION) {
		const {
			question,
			duration,
			scoringType = 'correct_count',
		} = data as { question: Question; duration: number; scoringType?: ScoringType };
		scoringTypeRef.current = scoringType;
		// Show LateJoinView when:
		//   • The HTTP fetch hasn't settled yet (can't determine late-join status — safer
		//     to block than to let an unverified viewer interact with the question), OR
		//   • The fetch confirmed this question was already running when the viewer opened.
		const joinedLate = !fetchDone || lockedQuestionIdRef.current === question.id;
		if (joinedLate) {
			return (
				<OverlayCard>
					<QuizBadge viewerName={viewerName} color="#adadb8" onRequestIdShare={requestIdShare} />
					<LateJoinView />
				</OverlayCard>
			);
		}
		return (
			<OverlayCard>
				<QuizBadge viewerName={viewerName} color={accentColor} onRequestIdShare={requestIdShare} />
				<QuestionView
					question={question}
					duration={duration}
					viewerId={viewerId}
					viewerName={viewerName}
					selectedAnswer={selectedAnswer}
					onAnswer={(index, timeLeft) => {
						setSelectedAnswer(index);
						setAnswerTimeLeft(timeLeft);
					}}
				/>
			</OverlayCard>
		);
	}

	if (name === StateEventName.ANSWER_REVEAL) {
		const {
			question,
			scoringType: revealScoringType,
			answerCounts,
		} = data as { question: Question; scoringType?: ScoringType; answerCounts?: number[] };
		const joinedLate = lockedQuestionIdRef.current === question.id;
		if (joinedLate) {
			// Viewer missed this question — show a waiting message (not "in progress"
			// since the question is already over at this point).
			return (
				<OverlayCard>
					<QuizBadge viewerName={viewerName} color="#adadb8" onRequestIdShare={requestIdShare} />
					<WaitingForNextView />
				</OverlayCard>
			);
		}
		// Compute earned points from fresh ANSWER_REVEAL data so question.points is never stale
		const st = revealScoringType ?? scoringTypeRef.current;
		const earnedPoints =
			selectedAnswer === null
				? null
				: st === 'time_bonus'
					? (answerTimeLeft ?? 0)
					: st === 'weighted'
						? (question.points ?? 1)
						: 1;
		return (
			<OverlayCard shimmerColor={shimmerColor}>
				<QuizBadge viewerName={viewerName} color={accentColor} onRequestIdShare={requestIdShare} />
				<AnswerRevealView
					question={question}
					selectedAnswer={selectedAnswer}
					earnedPoints={earnedPoints}
					answerCounts={answerCounts}
				/>
			</OverlayCard>
		);
	}

	if (name === StateEventName.LEADERBOARD) {
		const { totalQuestions } = data as { totalQuestions: number };
		return (
			<OverlayCard shimmerColor={shimmerColor}>
				<LeaderBoardView totalQuestions={totalQuestions} />
			</OverlayCard>
		);
	}

	if (!quizStarted) {
		return (
			<OverlayCard>
				<QuizBadge viewerName={viewerName} color={accentColor} onRequestIdShare={requestIdShare} />
				<WaitingScreen viewerName={viewerName} />
			</OverlayCard>
		);
	}

	return null;
};

render(<App />);
