import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
	QueryClient,
	QueryClientProvider,
	useMutation,
	useQuery,
	useQueryClient,
} from '@tanstack/react-query';
import {
	CheckCircleIcon,
	ChevronRightIcon,
	ChevronsRightIcon,
	EyeIcon,
	HomeIcon,
	PlayIcon,
	RotateCcwIcon,
	SquareIcon,
	TrophyIcon,
} from 'lucide-react';
import { Toaster, toast } from 'sonner';
import render from '~app/render';

import { Button } from '~/components/ui/button';
import { Spinner } from '~/components/ui/spinner';
import { useAnswerCounts } from '~/hooks/useAnswerCounts';
import '~/i18n/lang';
import backend from '~/lib/backend';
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
	good_answer: number; // 0-indexed
	state: 'running' | 'finished' | 'idle';
};

type Quiz = {
	id: string;
	title: string;
	description: string;
	active: boolean;
	questions: Question[];
};

type Phase = 'QUIZ_SELECT' | 'QUIZ_READY' | 'QUESTION_ACTIVE' | 'ANSWER_REVEAL' | 'LEADERBOARD';

const TIMER_OPTIONS = [15, 30, 60];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function getAnswers(q: Question): string[] {
	return [q.answer1, q.answer2, q.answer3, q.answer4].filter(Boolean) as string[];
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function TimerRing({ timeLeft, total }: { timeLeft: number; total: number }) {
	const radius = 28;
	const circumference = 2 * Math.PI * radius;
	const progress = total > 0 ? timeLeft / total : 0;
	const strokeDashoffset = circumference * (1 - progress);
	const isUrgent = timeLeft <= 5;

	return (
		<div className="relative flex items-center justify-center w-20 h-20">
			<svg className="absolute -rotate-90" width="80" height="80">
				<circle cx="40" cy="40" r={radius} fill="none" stroke="#e5e7eb" strokeWidth="6" />
				<circle
					cx="40"
					cy="40"
					r={radius}
					fill="none"
					stroke={isUrgent ? '#ef4444' : '#6366f1'}
					strokeWidth="6"
					strokeDasharray={circumference}
					strokeDashoffset={strokeDashoffset}
					strokeLinecap="round"
					style={{ transition: 'stroke-dashoffset 0.9s linear' }}
				/>
			</svg>
			<span
				className={`text-2xl font-bold tabular-nums ${isUrgent ? 'text-red-500' : 'text-foreground'}`}
			>
				{timeLeft}
			</span>
		</div>
	);
}

function QuestionCard({
	question,
	index,
	revealAnswer = false,
}: {
	question: Question;
	index: number;
	revealAnswer?: boolean;
}) {
	const answers = getAnswers(question);

	return (
		<div className="rounded-lg border bg-card p-4 space-y-3">
			<p className="font-semibold text-sm">
				<span className="text-muted-foreground mr-2">Q{index + 1}.</span>
				{question.title}
			</p>
			<div className="grid grid-cols-2 gap-2">
				{answers.map((answer, i) => {
					const isGood = revealAnswer && i === question.good_answer;
					return (
						<div
							key={i}
							className={`flex items-center gap-2 rounded px-3 py-2 text-sm border ${
								isGood
									? 'border-green-500 bg-green-500/10 text-green-600 font-semibold'
									: 'border-border bg-muted/30'
							}`}
						>
							{isGood && <CheckCircleIcon size={14} className="shrink-0" />}
							<span>{answer}</span>
						</div>
					);
				})}
			</div>
		</div>
	);
}

// ---------------------------------------------------------------------------
// Screens
// ---------------------------------------------------------------------------

function QuizSelectScreen({
	quizzes,
	isLoading,
	onSelect,
}: {
	quizzes: Quiz[] | undefined;
	isLoading: boolean;
	onSelect: (quiz: Quiz) => void;
}) {
	const { t } = useTranslation();

	return (
		<div className="space-y-3">
			<h1 className="text-lg font-bold">🎮 {t('Live Control')}</h1>
			<p className="text-sm text-muted-foreground">{t('Select a quiz to start')}</p>

			{isLoading && (
				<div className="flex justify-center py-8">
					<Spinner className="size-6" />
				</div>
			)}

			{quizzes?.length === 0 && (
				<p className="text-sm text-muted-foreground text-center py-8">
					{t('No quiz available')}
				</p>
			)}

			<div className="space-y-2">
				{quizzes?.map((quiz) => (
					<button
						key={quiz.id}
						onClick={() => onSelect(quiz)}
						className={`w-full text-left rounded-lg border px-4 py-3 hover:bg-accent transition-colors flex items-center justify-between group ${
							quiz.active ? 'border-green-500 bg-green-500/5' : 'bg-card'
						}`}
					>
						<div>
							<div className="flex items-center gap-2">
								<p className="font-medium text-sm">{quiz.title}</p>
								{quiz.active && (
									<span className="inline-flex items-center gap-1 text-xs font-medium text-green-600 bg-green-500/10 border border-green-500/30 rounded-full px-2 py-0.5">
										<span className="size-1.5 rounded-full bg-green-500 animate-pulse" />
										{t('Live')}
									</span>
								)}
							</div>
							<p className="text-xs text-muted-foreground">
								{quiz.questions.length} {t('questions')}
							</p>
						</div>
						<ChevronRightIcon
							size={16}
							className="text-muted-foreground group-hover:text-foreground transition-colors"
						/>
					</button>
				))}
			</div>
		</div>
	);
}

function QuizReadyScreen({
	quiz,
	onLaunchQuestion,
	onShowLeaderboard,
	onChangeQuiz,
	onStopQuiz,
	timerDuration,
	onChangeTimer,
	answerCounts,
}: {
	quiz: Quiz;
	onLaunchQuestion: (q: Question, index: number) => void;
	onShowLeaderboard: () => void;
	onChangeQuiz: () => void;
	onStopQuiz: () => void;
	timerDuration: number;
	onChangeTimer: (d: number) => void;
	answerCounts: Record<string, number>;
}) {
	const { t } = useTranslation();

	const nextQuestion = quiz.questions.find((q) => q.state !== 'finished');
	const nextQuestionIndex = nextQuestion ? quiz.questions.indexOf(nextQuestion) : -1;

	return (
		<div className="space-y-4">
			{/* Header: title + actions */}
			<div className="flex items-start justify-between gap-2">
				<div className="min-w-0">
					<h1 className="text-base font-bold truncate">{quiz.title}</h1>
				</div>
				<div className="flex items-center gap-1 shrink-0">
					<Button size="sm" variant="ghost" onClick={onChangeQuiz} title={t('Home')}>
						<HomeIcon size={13} />
					</Button>
					<Button
						size="sm"
						disabled={!nextQuestion}
						onClick={() => nextQuestion && onLaunchQuestion(nextQuestion, nextQuestionIndex)}
						title={t('Run quiz')}
					>
						<ChevronsRightIcon size={13} />
						<span className="hidden sm:inline">{t('Run')}</span>
					</Button>
					<Button
						size="sm"
						variant="outline"
						onClick={onShowLeaderboard}
						title={t('Show leaderboard')}
					>
						<TrophyIcon size={13} />
						<span className="hidden sm:inline">{t('Leaderboard')}</span>
					</Button>
					<Button size="sm" variant="destructive" onClick={onStopQuiz} title={t('Stop quiz')}>
						<SquareIcon size={13} />
						<span className="hidden sm:inline">{t('Stop')}</span>
					</Button>
				</div>
			</div>

			{/* Timer duration selector */}
			<div className="flex items-center gap-2">
				<span className="text-xs text-muted-foreground">{t('Timer')}:</span>
				{TIMER_OPTIONS.map((d) => (
					<button
						key={d}
						onClick={() => onChangeTimer(d)}
						className={`text-xs px-2 py-1 rounded border transition-colors ${
							timerDuration === d
								? 'bg-primary text-primary-foreground border-primary'
								: 'border-border hover:bg-accent'
						}`}
					>
						{d}s
					</button>
				))}
			</div>

			{/* Question list */}
			<div className="space-y-2">
				<p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
					{t('Questions')}
				</p>
				{quiz.questions.length === 0 && (
					<p className="text-sm text-muted-foreground text-center py-4">
						{t('No questions in this quiz')}
					</p>
				)}
				{quiz.questions.map((question, index) => {
					const count = answerCounts[question.id] ?? 0;
					return (
						<div
							key={question.id}
							className={`rounded-lg border px-3 py-2 flex items-center gap-3 ${
								question.state === 'running' ? 'border-green-500 bg-green-500/5' : 'bg-card'
							}`}
						>
							<span className="text-xs text-muted-foreground font-mono w-5 shrink-0">
								{index + 1}
							</span>
							<div className="grow min-w-0">
								<p className="text-sm truncate flex items-center gap-2">
									<span>{question.title}</span>
									{question.state === 'running' && (
										<span className="inline-flex items-center gap-1 text-xs text-green-600 font-medium">
											<span className="size-1.5 rounded-full bg-green-500 animate-pulse" />
											{t('Running')}
										</span>
									)}
									{question.state === 'finished' && (
										<span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
											<CheckCircleIcon size={10} />
											{t('Finished')}
										</span>
									)}
								</p>
								<div className="flex items-center gap-2 mt-0.5">
									{count >= 0 && (
										<span className="text-xs text-muted-foreground">
											{count} {t('answers')}
										</span>
									)}
								</div>
							</div>
							<Button
								size="sm"
								disabled={question.state === 'finished'}
								onClick={() => onLaunchQuestion(question, index)}
							>
								<PlayIcon size={12} /> {t('Launch')}
							</Button>
						</div>
					);
				})}
			</div>
		</div>
	);
}

function QuestionActiveScreen({
	quiz,
	question,
	questionIndex,
	timeLeft,
	timerDuration,
	onRevealAnswer,
	onChangeQuiz,
	onStopQuiz,
}: {
	quiz: Quiz;
	question: Question;
	questionIndex: number;
	timeLeft: number;
	timerDuration: number;
	onRevealAnswer: () => void;
	onChangeQuiz: () => void;
	onStopQuiz: () => void;
}) {
	const { t } = useTranslation();

	return (
		<div className="space-y-4">
			<div className="flex items-start justify-between gap-2">
				<div className="min-w-0">
					<h1 className="text-base font-bold truncate">{quiz.title}</h1>
					<span className="text-xs text-muted-foreground">
						{questionIndex + 1}/{quiz.questions.length}
					</span>
				</div>
				<div className="flex items-center gap-1 shrink-0">
					<Button size="sm" variant="ghost" onClick={onChangeQuiz} title={t('Home')}>
						<HomeIcon size={13} />
					</Button>
					<Button size="sm" onClick={onRevealAnswer} title={t('Reveal answer')}>
						<EyeIcon size={13} />
						<span className="hidden sm:inline">{t('Reveal')}</span>
					</Button>
					<Button size="sm" variant="destructive" onClick={onStopQuiz} title={t('Stop quiz')}>
						<SquareIcon size={13} />
						<span className="hidden sm:inline">{t('Stop')}</span>
					</Button>
				</div>
			</div>

			<div className="flex items-center gap-4 rounded-lg border bg-card p-4">
				<TimerRing timeLeft={timeLeft} total={timerDuration} />
				<div className="grow">
					<p className="text-xs text-muted-foreground mb-1">{t('Question active')}</p>
					<p className="font-semibold text-sm">{question.title}</p>
				</div>
			</div>

			<QuestionCard question={question} index={questionIndex} />
		</div>
	);
}

function AnswerRevealScreen({
	quiz,
	question,
	questionIndex,
	onNextQuestion,
	onShowLeaderboard,
	onBackToQuiz,
	onChangeQuiz,
	onStopQuiz,
}: {
	quiz: Quiz;
	question: Question;
	questionIndex: number;
	onNextQuestion: (q: Question, index: number) => void;
	onShowLeaderboard: () => void;
	onBackToQuiz: () => void;
	onChangeQuiz: () => void;
	onStopQuiz: () => void;
}) {
	const { t } = useTranslation();
	const nextQuestion = quiz.questions[questionIndex + 1];
	const isLast = !nextQuestion;

	return (
		<div className="space-y-4">
			<div className="flex items-start justify-between gap-2">
				<div className="min-w-0">
					<h1 className="text-base font-bold truncate">{quiz.title}</h1>
					<span className="text-xs text-muted-foreground">
						{questionIndex + 1}/{quiz.questions.length}
					</span>
				</div>
				<div className="flex items-center gap-1 shrink-0">
					<Button size="sm" variant="ghost" onClick={onChangeQuiz} title={t('Home')}>
						<HomeIcon size={13} />
					</Button>
					{!isLast && (
						<Button
							size="sm"
							onClick={() => onNextQuestion(nextQuestion, questionIndex + 1)}
							title={t('Next question')}
						>
							<PlayIcon size={13} />
							<span className="hidden sm:inline">{t('Next')}</span>
						</Button>
					)}
					<Button size="sm" variant="outline" onClick={onBackToQuiz} title={t('Back to quiz')}>
						<RotateCcwIcon size={13} />
						<span className="hidden sm:inline">{t('Back')}</span>
					</Button>
					<Button
						size="sm"
						variant="outline"
						onClick={onShowLeaderboard}
						title={t('Leaderboard')}
					>
						<TrophyIcon size={13} />
						<span className="hidden sm:inline">{t('Leaderboard')}</span>
					</Button>
					<Button size="sm" variant="destructive" onClick={onStopQuiz} title={t('Stop quiz')}>
						<SquareIcon size={13} />
						<span className="hidden sm:inline">{t('Stop')}</span>
					</Button>
				</div>
			</div>

			<QuestionCard question={question} index={questionIndex} revealAnswer />
		</div>
	);
}

function LeaderboardScreen({
	quiz,
	onBackToQuiz,
	onChangeQuiz,
	onStopQuiz,
}: {
	quiz: Quiz;
	onBackToQuiz: () => void;
	onChangeQuiz: () => void;
	onStopQuiz: () => void;
}) {
	const { t } = useTranslation();

	return (
		<div className="space-y-4">
			{/* Header: title + actions */}
			<div className="flex items-start justify-between gap-2">
				<div className="min-w-0">
					<h1 className="text-base font-bold truncate">{quiz.title}</h1>
				</div>
				<div className="flex items-center gap-1 shrink-0">
					<Button size="sm" variant="ghost" onClick={onChangeQuiz} title={t('Home')}>
						<HomeIcon size={13} />
					</Button>
					<Button size="sm" variant="outline" onClick={onBackToQuiz} title={t('Back to quiz')}>
						<RotateCcwIcon size={13} />
						<span className="hidden sm:inline">{t('Back to quiz')}</span>
					</Button>
					<Button size="sm" variant="destructive" onClick={onStopQuiz} title={t('Stop quiz')}>
						<SquareIcon size={13} />
						<span className="hidden sm:inline">{t('Stop')}</span>
					</Button>
				</div>
			</div>

			<div className="rounded-lg border bg-card p-4 flex items-center gap-3">
				<TrophyIcon className="text-yellow-500" size={24} />
				<div>
					<p className="font-semibold text-sm">{t('Leaderboard displayed')}</p>
					<p className="text-xs text-muted-foreground">{t('Viewers can see the scores')}</p>
				</div>
			</div>
		</div>
	);
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

function LiveConfig() {
	const [phase, setPhase] = useState<Phase>('QUIZ_SELECT');
	const [selectedQuiz, setSelectedQuiz] = useState<Quiz | null>(null);
	const [currentQuestionIndex, setCurrentQuestionIndex] = useState<number>(0);
	const [timerDuration, setTimerDuration] = useState<number>(30);
	const [timeLeft, setTimeLeft] = useState<number>(30);
	const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
	const queryClient = useQueryClient();

	const { counts: answerCounts, refetch: refetchAnswerCounts } = useAnswerCounts(
		selectedQuiz?.questions.map((q) => q.id) ?? [],
	);

	const { data: quizzes, isLoading } = useQuery<Quiz[]>({
		queryKey: ['quizzes'],
		queryFn: () => backend.get('/api/quiz').then((res) => res.data),
	});

	const { mutateAsync: launch } = useMutation({
		mutationFn: (payload: { action: string; quizId?: string; questionId?: string; stateData: unknown }) =>
			backend.post('/api/quiz/session', payload).then((res) => res.data),
		onError: () => toast.error('Action failed'),
	});

	const { mutateAsync: broadcast } = useMutation({
		mutationFn: (payload: { stateName: string; stateData: unknown }) =>
			backend.post('/api/quiz/broadcast', payload).then((res) => res.data),
		onError: () => toast.error('Broadcast failed'),
	});

	// Cleanup timer on unmount
	useEffect(() => {
		return () => {
			if (timerRef.current) clearInterval(timerRef.current);
		};
	}, []);

	// Auto-reveal when timer hits 0
	useEffect(() => {
		if (timeLeft === 0 && phase === 'QUESTION_ACTIVE') {
			handleRevealAnswer();
		}
	}, [timeLeft]);

	const startTimer = (duration: number) => {
		if (timerRef.current) clearInterval(timerRef.current);
		setTimeLeft(duration);
		timerRef.current = setInterval(() => {
			setTimeLeft((prev) => {
				if (prev <= 1) {
					clearInterval(timerRef.current!);
					return 0;
				}
				return prev - 1;
			});
		}, 1000);
	};

	const stopTimer = () => {
		if (timerRef.current) clearInterval(timerRef.current);
	};

	const handleSelectQuiz = (quiz: Quiz) => {
		setSelectedQuiz(quiz);
		setCurrentQuestionIndex(0);
		setPhase('QUIZ_READY');
		refetchAnswerCounts();
	};

	// Refetch counts whenever returning to QUIZ_READY
	useEffect(() => {
		if (phase === 'QUIZ_READY') refetchAnswerCounts();
	}, [phase]);

	const updateQuestionState = (question: Question, state: Question['state']) => {
		setSelectedQuiz((prev) =>
			prev
				? { ...prev, questions: prev.questions.map((q) => (q.id === question.id ? { ...q, state } : q)) }
				: prev,
		);
	};

	const handleLaunchQuestion = async (question: Question, index: number) => {
		const prevPhase = phase;
		setCurrentQuestionIndex(index);
		setPhase('QUESTION_ACTIVE');
		startTimer(timerDuration);
		updateQuestionState(question, 'running');
		try {
			await launch({ action: 'START_QUESTION', quizId: selectedQuiz!.id, questionId: question.id, stateData: { question, duration: timerDuration } });
		} catch {
			stopTimer();
			setPhase(prevPhase);
		}
	};

	const handleRevealAnswer = async () => {
		const prevPhase = phase;
		stopTimer();
		const question = selectedQuiz!.questions[currentQuestionIndex];
		setPhase('ANSWER_REVEAL');
		updateQuestionState(question, 'finished');
		refetchAnswerCounts();
		try {
			await launch({ action: 'FINISH_QUESTION', questionId: question.id, stateData: { question } });
		} catch {
			setPhase(prevPhase);
		}
	};

	const handleShowLeaderboard = async () => {
		const prevPhase = phase;
		setPhase('LEADERBOARD');
		try {
			await broadcast({ stateName: 'LEADERBOARD', stateData: { questions: selectedQuiz!.questions } });
		} catch {
			setPhase(prevPhase);
		}
	};

	const handleChangeQuiz = async () => {
		const prevPhase = phase;
		stopTimer();
		setSelectedQuiz(null);
		setPhase('QUIZ_SELECT');
		try {
			await broadcast({ stateName: 'IDLE', stateData: {} });
		} catch {
			setPhase(prevPhase);
		}
	};

	const handleStopQuiz = async () => {
		const prevPhase = phase;
		const prevQuiz = selectedQuiz;
		stopTimer();
		setSelectedQuiz(null);
		setPhase('QUIZ_SELECT');
		try {
			await launch({ action: 'STOP_QUIZ', quizId: prevQuiz?.id, stateData: {} });
		} catch {
			setPhase(prevPhase);
			setSelectedQuiz(prevQuiz);
		}
	};

	const currentQuestion = selectedQuiz?.questions[currentQuestionIndex] ?? null;

	return (
		<div className="min-h-screen bg-background text-foreground p-4">
			{phase === 'QUIZ_SELECT' && (
				<QuizSelectScreen quizzes={quizzes} isLoading={isLoading} onSelect={handleSelectQuiz} />
			)}

			{phase === 'QUIZ_READY' && selectedQuiz && (
				<QuizReadyScreen
					quiz={selectedQuiz}
					onLaunchQuestion={handleLaunchQuestion}
					onShowLeaderboard={handleShowLeaderboard}
					onChangeQuiz={handleChangeQuiz}
					onStopQuiz={handleStopQuiz}
					timerDuration={timerDuration}
					onChangeTimer={setTimerDuration}
					answerCounts={answerCounts}
				/>
			)}

			{phase === 'QUESTION_ACTIVE' && selectedQuiz && currentQuestion && (
				<QuestionActiveScreen
					quiz={selectedQuiz}
					question={currentQuestion}
					questionIndex={currentQuestionIndex}
					timeLeft={timeLeft}
					timerDuration={timerDuration}
					onRevealAnswer={handleRevealAnswer}
					onChangeQuiz={handleChangeQuiz}
					onStopQuiz={handleStopQuiz}
				/>
			)}

			{phase === 'ANSWER_REVEAL' && selectedQuiz && currentQuestion && (
				<AnswerRevealScreen
					quiz={selectedQuiz}
					question={currentQuestion}
					questionIndex={currentQuestionIndex}
					onNextQuestion={handleLaunchQuestion}
					onShowLeaderboard={handleShowLeaderboard}
					onBackToQuiz={() => setPhase('QUIZ_READY')}
					onChangeQuiz={handleChangeQuiz}
					onStopQuiz={handleStopQuiz}
				/>
			)}

			{phase === 'LEADERBOARD' && selectedQuiz && (
				<LeaderboardScreen
					quiz={selectedQuiz}
					onBackToQuiz={() => setPhase('QUIZ_READY')}
					onChangeQuiz={handleChangeQuiz}
					onStopQuiz={handleStopQuiz}
				/>
			)}

			<Toaster position="bottom-center" richColors />
		</div>
	);
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

const queryClient = new QueryClient();

render(
	<QueryClientProvider client={queryClient}>
		<LiveConfig />
	</QueryClientProvider>,
);
