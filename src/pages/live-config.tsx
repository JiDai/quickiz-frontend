import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { QueryClient, QueryClientProvider, useMutation, useQuery } from '@tanstack/react-query';
import {
	CheckCircleIcon,
	ChevronRightIcon,
	EyeIcon,
	EyeOffIcon,
	PlayIcon,
	RotateCcwIcon,
	TrophyIcon,
} from 'lucide-react';
import { Toaster, toast } from 'sonner';

import render from '~app/render';
import { Button } from '~/components/ui/button';
import { Spinner } from '~/components/ui/spinner';
import backend from '~/lib/backend';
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
	good_answer: number; // 0-indexed
};

type Quiz = {
	id: string;
	title: string;
	description: string;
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
						className="w-full text-left rounded-lg border bg-card px-4 py-3 hover:bg-accent transition-colors flex items-center justify-between group"
					>
						<div>
							<p className="font-medium text-sm">{quiz.title}</p>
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
	timerDuration,
	onChangeTimer,
}: {
	quiz: Quiz;
	onLaunchQuestion: (q: Question, index: number) => void;
	onShowLeaderboard: () => void;
	onChangeQuiz: () => void;
	timerDuration: number;
	onChangeTimer: (d: number) => void;
}) {
	const { t } = useTranslation();

	return (
		<div className="space-y-4">
			<div className="flex items-center justify-between">
				<h1 className="text-base font-bold truncate">{quiz.title}</h1>
				<button
					onClick={onChangeQuiz}
					className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
				>
					<RotateCcwIcon size={12} /> {t('Change')}
				</button>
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

			<div className="space-y-2">
				<p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
					{t('Questions')}
				</p>
				{quiz.questions.length === 0 && (
					<p className="text-sm text-muted-foreground text-center py-4">
						{t('No questions in this quiz')}
					</p>
				)}
				{quiz.questions.map((question, index) => (
					<div
						key={question.id}
						className="rounded-lg border bg-card px-3 py-2 flex items-center gap-3"
					>
						<span className="text-xs text-muted-foreground font-mono w-5 shrink-0">
							{index + 1}
						</span>
						<p className="text-sm grow truncate">{question.title}</p>
						<Button size="sm" onClick={() => onLaunchQuestion(question, index)}>
							<PlayIcon size={12} /> {t('Launch')}
						</Button>
					</div>
				))}
			</div>

			<div className="flex gap-2 pt-2 border-t">
				<Button variant="outline" className="flex-1" onClick={onShowLeaderboard}>
					<TrophyIcon size={14} /> {t('Leaderboard')}
				</Button>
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
	onHideUI,
}: {
	quiz: Quiz;
	question: Question;
	questionIndex: number;
	timeLeft: number;
	timerDuration: number;
	onRevealAnswer: () => void;
	onHideUI: () => void;
}) {
	const { t } = useTranslation();

	return (
		<div className="space-y-4">
			<div className="flex items-center justify-between">
				<h1 className="text-base font-bold truncate">{quiz.title}</h1>
				<span className="text-xs text-muted-foreground">
					{questionIndex + 1}/{quiz.questions.length}
				</span>
			</div>

			<div className="flex items-center gap-4 rounded-lg border bg-card p-4">
				<TimerRing timeLeft={timeLeft} total={timerDuration} />
				<div className="grow">
					<p className="text-xs text-muted-foreground mb-1">{t('Question active')}</p>
					<p className="font-semibold text-sm">{question.title}</p>
				</div>
			</div>

			<QuestionCard question={question} index={questionIndex} />

			<div className="flex gap-2">
				<Button className="flex-1" onClick={onRevealAnswer}>
					<EyeIcon size={14} /> {t('Reveal answer')}
				</Button>
				<Button variant="outline" onClick={onHideUI}>
					<EyeOffIcon size={14} /> {t('Hide')}
				</Button>
			</div>
		</div>
	);
}

function AnswerRevealScreen({
	quiz,
	question,
	questionIndex,
	onNextQuestion,
	onShowLeaderboard,
	onHideUI,
}: {
	quiz: Quiz;
	question: Question;
	questionIndex: number;
	onNextQuestion: (q: Question, index: number) => void;
	onShowLeaderboard: () => void;
	onHideUI: () => void;
}) {
	const { t } = useTranslation();
	const nextQuestion = quiz.questions[questionIndex + 1];
	const isLast = !nextQuestion;

	return (
		<div className="space-y-4">
			<div className="flex items-center justify-between">
				<h1 className="text-base font-bold truncate">{quiz.title}</h1>
				<span className="text-xs text-muted-foreground">
					{questionIndex + 1}/{quiz.questions.length}
				</span>
			</div>

			<QuestionCard question={question} index={questionIndex} revealAnswer />

			<div className="flex gap-2 flex-wrap">
				{!isLast && (
					<Button
						className="flex-1"
						onClick={() => onNextQuestion(nextQuestion, questionIndex + 1)}
					>
						<PlayIcon size={14} /> {t('Next question')}
					</Button>
				)}
				<Button variant="outline" className="flex-1" onClick={onShowLeaderboard}>
					<TrophyIcon size={14} /> {t('Leaderboard')}
				</Button>
				<Button variant="ghost" size="sm" onClick={onHideUI}>
					<EyeOffIcon size={14} /> {t('Hide')}
				</Button>
			</div>
		</div>
	);
}

function LeaderboardScreen({
	quiz,
	onLaunchQuestion,
	onChangeQuiz,
	onHideUI,
	timerDuration,
	onChangeTimer,
}: {
	quiz: Quiz;
	onLaunchQuestion: (q: Question, index: number) => void;
	onChangeQuiz: () => void;
	onHideUI: () => void;
	timerDuration: number;
	onChangeTimer: (d: number) => void;
}) {
	const { t } = useTranslation();

	return (
		<div className="space-y-4">
			<div className="flex items-center justify-between">
				<h1 className="text-base font-bold truncate">{quiz.title}</h1>
				<button
					onClick={onChangeQuiz}
					className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
				>
					<RotateCcwIcon size={12} /> {t('Change')}
				</button>
			</div>

			<div className="rounded-lg border bg-card p-4 flex items-center gap-3">
				<TrophyIcon className="text-yellow-500" size={24} />
				<div>
					<p className="font-semibold text-sm">{t('Leaderboard displayed')}</p>
					<p className="text-xs text-muted-foreground">
						{t('Viewers can see the scores')}
					</p>
				</div>
			</div>

			<div className="space-y-2">
				<p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
					{t('Launch another question')}
				</p>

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

				{quiz.questions.map((question, index) => (
					<div
						key={question.id}
						className="rounded-lg border bg-card px-3 py-2 flex items-center gap-3"
					>
						<span className="text-xs text-muted-foreground font-mono w-5 shrink-0">
							{index + 1}
						</span>
						<p className="text-sm grow truncate">{question.title}</p>
						<Button size="sm" onClick={() => onLaunchQuestion(question, index)}>
							<PlayIcon size={12} /> {t('Launch')}
						</Button>
					</div>
				))}
			</div>

			<div className="flex gap-2 pt-2 border-t">
				<Button variant="outline" className="flex-1" onClick={onHideUI}>
					<EyeOffIcon size={14} /> {t('Hide')}
				</Button>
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

	const { data: quizzes, isLoading } = useQuery<Quiz[]>({
		queryKey: ['quizzes'],
		queryFn: () => backend.get('/api/quiz/').then((res) => res.data),
	});

	const { mutate: broadcast } = useMutation({
		mutationFn: (payload: { stateName: string; stateData: unknown }) =>
			backend.post('/api/quiz/launch', payload).then((res) => res.data),
		onError: () => toast.error('Broadcast failed'),
	});

	// Cleanup timer on unmount
	useEffect(() => {
		return () => {
			if (timerRef.current) clearInterval(timerRef.current);
		};
	}, []);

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
	};

	const handleLaunchQuestion = (question: Question, index: number) => {
		setCurrentQuestionIndex(index);
		broadcast({
			stateName: 'QUESTION',
			stateData: { question, duration: timerDuration },
		});
		setPhase('QUESTION_ACTIVE');
		startTimer(timerDuration);
	};

	const handleRevealAnswer = () => {
		stopTimer();
		const question = selectedQuiz!.questions[currentQuestionIndex];
		broadcast({
			stateName: 'ANSWER_REVEAL',
			stateData: { question },
		});
		setPhase('ANSWER_REVEAL');
	};

	const handleShowLeaderboard = () => {
		broadcast({ stateName: 'LEADERBOARD', stateData: {} });
		setPhase('LEADERBOARD');
	};

	const handleHideUI = () => {
		broadcast({ stateName: 'IDLE', stateData: {} });
		setPhase('QUIZ_READY');
	};

	const handleChangeQuiz = () => {
		stopTimer();
		broadcast({ stateName: 'IDLE', stateData: {} });
		setSelectedQuiz(null);
		setPhase('QUIZ_SELECT');
	};

	const currentQuestion = selectedQuiz?.questions[currentQuestionIndex] ?? null;

	return (
		<div className="min-h-screen bg-background text-foreground p-4">
			{phase === 'QUIZ_SELECT' && (
				<QuizSelectScreen
					quizzes={quizzes}
					isLoading={isLoading}
					onSelect={handleSelectQuiz}
				/>
			)}

			{phase === 'QUIZ_READY' && selectedQuiz && (
				<QuizReadyScreen
					quiz={selectedQuiz}
					onLaunchQuestion={handleLaunchQuestion}
					onShowLeaderboard={handleShowLeaderboard}
					onChangeQuiz={handleChangeQuiz}
					timerDuration={timerDuration}
					onChangeTimer={setTimerDuration}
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
					onHideUI={handleHideUI}
				/>
			)}

			{phase === 'ANSWER_REVEAL' && selectedQuiz && currentQuestion && (
				<AnswerRevealScreen
					quiz={selectedQuiz}
					question={currentQuestion}
					questionIndex={currentQuestionIndex}
					onNextQuestion={handleLaunchQuestion}
					onShowLeaderboard={handleShowLeaderboard}
					onHideUI={handleHideUI}
				/>
			)}

			{phase === 'LEADERBOARD' && selectedQuiz && (
				<LeaderboardScreen
					quiz={selectedQuiz}
					onLaunchQuestion={handleLaunchQuestion}
					onChangeQuiz={handleChangeQuiz}
					onHideUI={handleHideUI}
					timerDuration={timerDuration}
					onChangeTimer={setTimerDuration}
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
