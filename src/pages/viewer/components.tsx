import type { CSSProperties } from 'react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { getAnswerShares } from '~/lib/answerStats';
import type { AnswerShare } from '~/lib/answerStats';
import backend from '~/lib/backend';
import { useCountdown } from '~/lib/serverClock';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type ScoringType = 'correct_count' | 'time_bonus' | 'weighted';

export type Question = {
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

export type ViewerScore = { viewerId: string; name: string; score: number };
export type LeaderboardResponse = { scores: ViewerScore[]; scoringType: string };

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const LABELS = ['A', 'B', 'C', 'D'];

export const CARD_STYLE: CSSProperties = {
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

/** overlay: card over the video, wide. mobile: full-width panel under the video, narrow. */
export type ViewerLayout = 'overlay' | 'mobile';

// One answer per row on a phone: long answers stay readable and the buttons are easier to tap
const ANSWER_GRID: Record<ViewerLayout, string> = {
	overlay: 'grid grid-cols-2 gap-2 px-3 pb-3',
	mobile: 'grid grid-cols-1 gap-2 px-3 pb-3',
};

function getAnswers(q: Question): string[] {
	return [q.answer1, q.answer2, q.answer3, q.answer4].filter(Boolean) as string[];
}

// ---------------------------------------------------------------------------
// Atoms
// ---------------------------------------------------------------------------

export function ShimmerBar({ color }: { color?: string }) {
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

export function QuizBadge({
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
					title={t(
						'Share your Twitch identity to appear with your pseudo on the leaderboard.',
					)}
				>
					{t('Use my Twitch name')}
				</button>
			)}
		</div>
	);
}

export type AnswerState = 'idle' | 'selected' | 'correct' | 'wrong' | 'dim';

export function AnswerBtn({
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
					<span className="block text-[0.6875rem] font-medium text-[#adadb8]">
						{share.count}
					</span>
				</span>
			)}
		</button>
	);
}

// ---------------------------------------------------------------------------
// Timer Ring
// ---------------------------------------------------------------------------

const SMALL_R = 17;
const SMALL_CIRC = 2 * Math.PI * SMALL_R;

export function TimerRing({ timeLeft, duration }: { timeLeft: number; duration: number }) {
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
			<svg
				viewBox="0 0 40 40"
				width="100%"
				height="100%"
				style={{ transform: 'rotate(-90deg)' }}
			>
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

export function QuestionView({
	question,
	duration,
	viewerId,
	viewerName,
	selectedAnswer,
	onAnswer,
	layout = 'overlay',
}: {
	question: Question;
	duration: number;
	viewerId: string;
	viewerName: string;
	selectedAnswer: number | null;
	// index is null when the answer could not be recorded by the backend
	onAnswer: (index: number | null, timeLeft: number | null) => void;
	layout?: ViewerLayout;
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
			<div className={ANSWER_GRID[layout]}>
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

export function ResultBadge({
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

export function AnswerRevealView({
	question,
	selectedAnswer,
	earnedPoints,
	answerCounts,
	layout = 'overlay',
}: {
	question: Question;
	selectedAnswer: number | null;
	earnedPoints: number | null;
	answerCounts?: number[];
	layout?: ViewerLayout;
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
			<div className={ANSWER_GRID[layout]}>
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

export function JoinScreen({ onJoin }: { onJoin: () => void }) {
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

export function WaitingScreen({ viewerName }: { viewerName: string }) {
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

export function LateJoinView() {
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
export function WaitingForNextView() {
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

export function LeaderBoardView({
	totalQuestions,
	layout = 'overlay',
}: {
	totalQuestions: number;
	layout?: ViewerLayout;
}) {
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
				<span className="text-[0.75rem] font-black text-[#adadb8] w-5 text-center shrink-0">
					{rank}
				</span>
			)}
			<div
				className="w-4 h-4 rounded-full shrink-0 flex items-center justify-center text-[0.6875rem] font-bold text-white"
				style={{ background: AVATAR_GRADIENTS[(rank - 1) % AVATAR_GRADIENTS.length] }}
			>
				{s.name[0]?.toUpperCase()}
			</div>
			<span className="flex-1 text-[0.8125rem] font-medium text-[#efeff1] truncate min-w-0">
				{s.name}
			</span>
			<span className="text-[0.8125rem] font-black text-[#23b464] shrink-0">
				{s.score}
				{scoreSuffix}
			</span>
		</li>
	);

	const nextScores = scores.slice(5, 10);

	// Too narrow for side-by-side columns: title on top, then ranks 1–10 in one list
	if (layout === 'mobile') {
		return (
			<div className="px-3 py-3 flex flex-col gap-3">
				<div className="flex items-center gap-2">
					<span className="text-[1.5rem]">🏆</span>
					<h2 className="flex-1 text-[1.0625rem] font-black text-[#efeff1]">
						{t('Leaderboard')}
					</h2>
					<span className="text-[0.75rem] text-[#adadb8]">
						{totalQuestions} {t('questions')}
					</span>
				</div>
				{scores.length === 0 ? (
					<p className="text-[0.875rem] text-[#adadb8] text-center py-3">
						{t('No answers yet')}
					</p>
				) : (
					<ol className="flex flex-col gap-2">
						{scores.slice(0, 10).map((s, i) => renderRow(s, i + 1))}
					</ol>
				)}
			</div>
		);
	}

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
