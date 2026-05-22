import type { CSSProperties } from 'react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import render from '~app/render';
import { getUser } from '~/api/twitch';
import backend from '~/lib/backend';
import { useTwitch } from '~context/twitch';
import { StateEventName, useQuizUpdate } from '~/hooks/useQuizUpdate';
import '~/i18n/lang';
import '~/styles/globals.css';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type Question = {
	id: string;
	title: string;
	answer1: string;
	answer2: string;
	answer3: string | null;
	answer4: string | null;
	good_answer: number;
};

type ViewerScore = { viewerId: string; name: string; correct: number };

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const LABELS = ['A', 'B', 'C', 'D'];
const CIRCUMFERENCE = 2 * Math.PI * 30; // r=30

const CARD_STYLE: CSSProperties = {
	background: 'rgba(24, 24, 27, 0.92)',
	backdropFilter: 'blur(20px)',
	borderTop: '1px solid rgba(145, 70, 255, 0.2)',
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

function QuizBadge({ viewerName, color }: { viewerName: string; color: string }) {
	return (
		<div className="flex items-center gap-1.5 px-3 pt-2.5 pb-0.5">
			<span
				style={{
					display: 'inline-block',
					width: 7,
					height: 7,
					borderRadius: '50%',
					background: color,
					boxShadow: `0 0 8px ${color}`,
					animation: 'pulse-dot 1.8s ease-in-out infinite',
					flexShrink: 0,
				}}
			/>
			<span className="text-[10px] font-bold uppercase tracking-[1.2px]" style={{ color }}>
				Quickiz
			</span>
			<span className="ml-auto text-[10px] text-[#adadb8] font-medium truncate max-w-[110px]">
				{viewerName}
			</span>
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
}: {
	label: string;
	text: string;
	state: AnswerState;
	onClick?: () => void;
	disabled?: boolean;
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
						: { background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' };

	const badgeStyle: CSSProperties =
		state === 'selected'
			? { background: '#9146ff', color: '#fff' }
			: state === 'correct'
				? { background: '#23b464', color: '#fff' }
				: state === 'wrong'
					? { background: 'rgba(240,71,71,0.3)', color: '#f04747' }
					: { background: 'rgba(145,70,255,0.2)', color: '#9146ff' };

	const textColor =
		state === 'correct' ? '#23b464' : state === 'wrong' ? '#f04747' : '#efeff1';

	return (
		<button
			onClick={onClick}
			disabled={disabled}
			className="rounded-[10px] p-2.5 text-left flex gap-1.5 items-start transition-all duration-150 disabled:cursor-not-allowed"
			style={cardStyle}
		>
			<span
				className="shrink-0 w-5 h-5 rounded-[5px] flex items-center justify-center text-[10px] font-black mt-px"
				style={badgeStyle}
			>
				{label}
			</span>
			<span
				className="text-[12px] font-medium leading-[1.35]"
				style={{ color: textColor, textDecoration: state === 'wrong' ? 'line-through' : undefined }}
			>
				{text}
			</span>
		</button>
	);
}

function OverlayCard({
	shimmerColor,
	children,
}: {
	shimmerColor?: string;
	children: React.ReactNode;
}) {
	return (
		<div className="fixed inset-0 pointer-events-none flex flex-col justify-end">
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

function TimerRing({ timeLeft, duration }: { timeLeft: number; duration: number }) {
	const urgent = timeLeft <= 5;
	const offset = CIRCUMFERENCE * Math.max(0, 1 - timeLeft / duration);
	const color = urgent ? '#f04747' : '#9146ff';

	return (
		<div className="flex justify-center py-4 pb-2">
			<div className="relative w-[72px] h-[72px]">
				<svg viewBox="0 0 72 72" width="72" height="72" style={{ transform: 'rotate(-90deg)' }}>
					<circle
						cx="36"
						cy="36"
						r="30"
						fill="none"
						stroke="rgba(145,70,255,0.12)"
						strokeWidth="4"
					/>
					<circle
						cx="36"
						cy="36"
						r="30"
						fill="none"
						stroke={color}
						strokeWidth="4"
						strokeLinecap="round"
						strokeDasharray={CIRCUMFERENCE}
						strokeDashoffset={offset}
						style={{
							filter: `drop-shadow(0 0 4px ${color}88)`,
							transition: 'stroke-dashoffset 1s linear',
						}}
					/>
				</svg>
				<div className="absolute inset-0 flex items-center justify-center">
					<span
						className="text-[22px] font-black tabular-nums"
						style={{
							color: urgent ? '#f04747' : '#efeff1',
							animation: urgent ? 'shake .15s ease infinite alternate' : undefined,
						}}
					>
						{timeLeft}
					</span>
				</div>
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
	onAnswer: (index: number) => void;
}) {
	const { t } = useTranslation();
	const [timeLeft, setTimeLeft] = useState(duration);
	const answers = getAnswers(question);

	useEffect(() => {
		setTimeLeft(duration);
		const interval = setInterval(() => {
			setTimeLeft((prev) => {
				if (prev <= 1) {
					clearInterval(interval);
					return 0;
				}
				return prev - 1;
			});
		}, 1000);
		return () => clearInterval(interval);
	}, [question.id, duration]);

	const isLocked = selectedAnswer !== null || timeLeft === 0;

	const handleClick = async (index: number) => {
		if (isLocked) return;
		onAnswer(index);
		await backend.post('/api/quiz/answer', {
			answer: index,
			questionId: question.id,
			viewerId,
			viewerName,
		});
	};

	const pct = (timeLeft / duration) * 100;

	return (
		<>
			<TimerRing timeLeft={timeLeft} duration={duration} />
			<p className="text-[14px] font-bold leading-snug px-3.5 pb-3 text-center text-[#efeff1]">
				{question.title}
			</p>
			<div className="mx-3 mb-3 h-[2px] rounded-full overflow-hidden bg-white/[0.06]">
				<div
					className="h-full rounded-full transition-[width] duration-1000 ease-linear"
					style={{
						width: `${pct}%`,
						background:
							pct <= 20
								? 'linear-gradient(90deg, #f04747, #ff7c7c)'
								: 'linear-gradient(90deg, #9146ff, #00d2ff)',
					}}
				/>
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
			{selectedAnswer !== null && (
				<p className="text-center text-[12px] font-semibold pb-3 text-[#23b464]">
					✓ {t('Answer recorded!')}
				</p>
			)}
			{timeLeft === 0 && selectedAnswer === null && (
				<p className="text-center text-[12px] pb-3 text-[#adadb8]">{t("Time's up")}</p>
			)}
		</>
	);
}

// ---------------------------------------------------------------------------
// Answer reveal
// ---------------------------------------------------------------------------

function AnswerRevealView({
	question,
	selectedAnswer,
}: {
	question: Question;
	selectedAnswer: number | null;
}) {
	const { t } = useTranslation();
	const answers = getAnswers(question);
	const isCorrect = selectedAnswer !== null && selectedAnswer === question.good_answer;
	const timeout = selectedAnswer === null;

	const banner = timeout
		? {
				icon: '⏱️',
				title: t("Time's up"),
				sub: t("You didn't answer in time"),
				style: {
					background: 'rgba(173,173,184,0.08)',
					border: '1px solid rgba(173,173,184,0.2)',
				} as CSSProperties,
				color: '#adadb8',
			}
		: isCorrect
			? {
					icon: '🎉',
					title: t('Correct!'),
					sub: `+1 ${t('point')}`,
					style: {
						background: 'rgba(35,180,100,0.12)',
						border: '1px solid rgba(35,180,100,0.3)',
					} as CSSProperties,
					color: '#23b464',
				}
			: {
					icon: '😬',
					title: t('Wrong answer'),
					sub: `${t('The correct answer was')} ${LABELS[question.good_answer]}`,
					style: {
						background: 'rgba(240,71,71,0.1)',
						border: '1px solid rgba(240,71,71,0.25)',
					} as CSSProperties,
					color: '#f04747',
				};

	return (
		<>
			<p className="text-[14px] font-bold leading-snug px-3.5 pt-3 pb-3 text-center text-[#efeff1]">
				{question.title}
			</p>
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
						/>
					);
				})}
			</div>
			<div
				className="mx-3 mb-3.5 px-3.5 py-2.5 rounded-[10px] flex items-center gap-2.5"
				style={banner.style}
			>
				<span className="text-[22px]">{banner.icon}</span>
				<div>
					<p className="text-[13px] font-black" style={{ color: banner.color }}>
						{banner.title}
					</p>
					<p className="text-[11px] text-[#adadb8]">{banner.sub}</p>
				</div>
			</div>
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
				className="w-[52px] h-[52px] rounded-full flex items-center justify-center text-[24px]"
				style={{
					background: 'linear-gradient(135deg, rgba(145,70,255,0.3), rgba(0,210,255,0.15))',
					border: '1px solid rgba(145,70,255,0.3)',
				}}
			>
				🎮
			</div>
			<div>
				<p className="text-[15px] font-black text-[#efeff1]">{t('Join the quiz')}</p>
				<p className="text-[12px] text-[#adadb8] mt-1.5 leading-relaxed">
					{t('Share your Twitch identity to participate and appear on the leaderboard.')}
				</p>
			</div>
			<button
				onClick={onJoin}
				className="w-full py-2.5 rounded-[10px] text-[13px] font-bold text-white transition-opacity hover:opacity-90"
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
			<p className="text-[14px] font-bold text-[#efeff1]">
				{t('Welcome')}, <span style={{ color: '#9146ff' }}>{viewerName}</span>
			</p>
			<p className="text-[12px] text-[#adadb8] leading-relaxed">
				{t('waiting for the streamer to begin the quiz')}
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

	useEffect(() => {
		backend.get<ViewerScore[]>('/api/quiz/leaderboard').then(({ data }) => setScores(data));
	}, []);

	const medals = ['🥇', '🥈', '🥉'];

	return (
		<div className="px-3 py-3">
			<div className="flex items-center justify-center gap-1.5 mb-2">
				<span className="text-[15px]">🏆</span>
				<h2 className="text-[13px] font-black text-[#efeff1]">{t('Leaderboard')}</h2>
				<span className="text-[10px] text-[#adadb8] ml-1">· {totalQuestions} {t('questions')}</span>
			</div>

			{scores.length === 0 && (
				<p className="text-[11px] text-[#adadb8] text-center py-3">{t('No answers yet')}</p>
			)}

			<div className="flex gap-2">
				{/* Top 3 */}
				<ol className="flex flex-col gap-1.5 w-[48%] shrink-0">
					{scores.slice(0, 3).map((s, i) => (
						<li key={s.viewerId} className="flex items-center gap-1.5 min-w-0">
							<span className="text-[13px] w-5 text-center shrink-0">{medals[i]}</span>
							<div
								className="w-4 h-4 rounded-full shrink-0 flex items-center justify-center text-[9px] font-bold text-white"
								style={{ background: AVATAR_GRADIENTS[i % AVATAR_GRADIENTS.length] }}
							>
								{s.name[0]?.toUpperCase()}
							</div>
							<span className="flex-1 text-[11px] font-medium text-[#efeff1] truncate min-w-0">
								{s.name}
							</span>
							<span className="text-[11px] font-black text-[#23b464] shrink-0">
								{s.correct}
								<span className="text-[9px] text-[#adadb8] font-medium">/{totalQuestions}</span>
							</span>
						</li>
					))}
				</ol>

				<div className="w-px bg-white/[0.06] shrink-0" />

				{/* Ranks 4–8 */}
				<ol className="flex flex-col gap-1 flex-1 min-w-0">
					{scores.slice(3, 8).map((s, i) => (
						<li key={s.viewerId} className="flex items-center gap-1.5 min-w-0">
							<span className="text-[10px] font-black text-[#adadb8] w-4 text-center shrink-0">
								{i + 4}
							</span>
							<div
								className="w-3.5 h-3.5 rounded-full shrink-0 flex items-center justify-center text-[8px] font-bold text-white"
								style={{ background: AVATAR_GRADIENTS[(i + 3) % AVATAR_GRADIENTS.length] }}
							>
								{s.name[0]?.toUpperCase()}
							</div>
							<span className="flex-1 text-[10px] font-medium text-[#adadb8] truncate min-w-0">
								{s.name}
							</span>
							<span className="text-[10px] font-bold text-[#23b464] shrink-0">
								{s.correct}
								<span className="text-[9px] text-[#adadb8] font-medium">/{totalQuestions}</span>
							</span>
						</li>
					))}
				</ol>
			</div>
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
	const [quizStarted, setQuizStarted] = useState(false);
	const [viewerName, setViewerName] = useState<string>(() => {
		const stored = localStorage.getItem('quickiz_viewer_name');
		if (stored) return stored;
		const generated = `Viewer-${crypto.randomUUID().slice(0, 6)}`;
		localStorage.setItem('quickiz_viewer_name', generated);
		return generated;
	});
	const [isJoined, setIsJoined] = useState<boolean>(() => Twitch.ext.viewer.isLinked);

	useEffect(() => {
		document.body.style.background = 'transparent';
		document.documentElement.style.background = 'transparent';
	}, []);

	useEffect(() => {
		const resolveViewerName = async () => {
			if (Twitch.ext.viewer.isLinked && Twitch.ext.viewer.id) {
				const user = await getUser(Twitch.ext.viewer.id);
				setViewerName(user.display_name);
				setIsJoined(true);
			}
		};
		resolveViewerName();
		Twitch.ext.viewer.onChanged(resolveViewerName);
	}, []);

	const handleJoin = () => {
		Twitch.ext.actions.requestIdShare();
		setIsJoined(true);
	};

	const {
		quizState: { name, data },
	} = useQuizUpdate(`quickiz.${ut.authorized?.channelId}`);

	useEffect(() => {
		setSelectedAnswer(null);
	}, [(data as { question?: Question } | undefined)?.question?.id]);

	useEffect(() => {
		if (name === StateEventName.QUESTION) setQuizStarted(true);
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

	if (!isJoined) {
		return (
			<OverlayCard>
				<JoinScreen onJoin={handleJoin} />
			</OverlayCard>
		);
	}

	if (name === StateEventName.QUESTION) {
		const { question, duration } = data as { question: Question; duration: number };
		return (
			<OverlayCard>
				<QuizBadge viewerName={viewerName} color={accentColor} />
				<QuestionView
					question={question}
					duration={duration}
					viewerId={viewerId}
					viewerName={viewerName}
					selectedAnswer={selectedAnswer}
					onAnswer={setSelectedAnswer}
				/>
			</OverlayCard>
		);
	}

	if (name === StateEventName.ANSWER_REVEAL) {
		const { question } = data as { question: Question };
		return (
			<OverlayCard shimmerColor={shimmerColor}>
				<QuizBadge viewerName={viewerName} color={accentColor} />
				<AnswerRevealView question={question} selectedAnswer={selectedAnswer} />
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
				<QuizBadge viewerName={viewerName} color={accentColor} />
				<WaitingScreen viewerName={viewerName} />
			</OverlayCard>
		);
	}

	return null;
};

render(<App />);
