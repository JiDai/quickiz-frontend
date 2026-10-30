import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
	CheckCircleIcon,
	ChevronsRightIcon,
	HomeIcon,
	PlayIcon,
	RotateCcwIcon,
	SquareIcon,
	TrophyIcon,
} from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '~/components/ui/button';
import { Spinner } from '~/components/ui/spinner';
import { useAnswerCounts } from '~/hooks/useAnswerCounts';
import backend from '~/lib/backend';

import { HideOverlayButton } from './components/HideOverlayButton';
import { ResetScoresDialog } from './components/ResetScoresDialog';
import { StopQuizDialog } from './components/StopQuizDialog';
import { getActiveRoute } from './types';
import type { Question, Quiz } from './types';

export function QuizReady() {
	const { t } = useTranslation();
	const { quizId } = useParams<{ quizId: string }>();
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const { data: quizzes, isLoading } = useQuery<Quiz[]>({
		queryKey: ['quizzes'],
		queryFn: () => backend.get('/api/quiz').then((res) => res.data),
	});

	const quiz = quizzes?.find((q) => q.id === quizId);

	// Crash recovery: if the streamer reloads while a question is live or the
	// answer is being revealed, redirect them straight back to the right page.
	useEffect(() => {
		if (!quiz) return;
		if (quiz.state !== 'question' && quiz.state !== 'answer_reveal') return;
		const route = getActiveRoute(quiz);
		if (route) navigate(route, { replace: true });
	}, [quiz]);

	const { counts: answerCounts, refetch: refetchAnswerCounts } = useAnswerCounts(
		quiz?.questions.map((q) => q.id) ?? [],
	);

	const { mutateAsync: launch, isPending: launchPending } = useMutation({
		mutationFn: (payload: {
			action: string;
			quizId?: string;
			questionId?: string;
			stateData: unknown;
		}) => backend.post('/api/quiz/session', payload).then((res) => res.data),
		onError: () => toast.error(t('Action failed')),
	});

	const { mutateAsync: broadcast, isPending: broadcastPending } = useMutation({
		mutationFn: (payload: { stateName: string; stateData: unknown }) =>
			backend.post('/api/quiz/broadcast', payload).then((res) => res.data),
		onError: () => toast.error(t('Broadcast failed')),
	});

	const isActionPending = launchPending || broadcastPending;

	const handleLaunchQuestion = async (question: Question) => {
		const duration = quiz.timer_duration ?? 30;
		await launch({
			action: 'START_QUESTION',
			quizId,
			questionId: question.id,
			stateData: { question, duration, scoringType: quiz.scoring_type },
		});
		await queryClient.invalidateQueries({ queryKey: ['quizzes'] });
		navigate(`/quiz/${quizId}/question/${question.id}?duration=${duration}`);
	};

	const handleShowLeaderboard = async () => {
		await broadcast({
			stateName: 'LEADERBOARD',
			stateData: { totalQuestions: quiz?.questions.length },
		});
		navigate(`/quiz/${quizId}/leaderboard`);
	};

	const handleChangeQuiz = async () => {
		await broadcast({ stateName: 'IDLE', stateData: {} });
		navigate('/');
	};

	const handleStopQuiz = async () => {
		await launch({ action: 'STOP_QUIZ', quizId, stateData: {} });
		await queryClient.invalidateQueries({ queryKey: ['quizzes'] });
		navigate('/');
	};

	const { mutate: resetScores } = useMutation({
		mutationFn: () => backend.delete(`/api/quiz/${quizId}/scores`).then((res) => res.data),
		onSuccess: () => {
			refetchAnswerCounts();
			toast.success(t('Scores have been reset!'));
		},
		onError: () => toast.error(t('Unable to reset scores!')),
	});

	if (isLoading) {
		return (
			<div className="flex justify-center py-8">
				<Spinner className="size-6" />
			</div>
		);
	}

	if (!quiz) {
		return null;
	}

	const nextQuestion = quiz.questions.find((q) => q.state !== 'finished');
	const hasStarted = quiz.questions.some((q) => q.state !== 'idle');
	const isRunning = hasStarted || quiz.state !== 'idle';

	return (
		<div className="space-y-4">
			<div className="flex items-start justify-between gap-2">
				<div className="min-w-0">
					<h1 className="text-base font-bold truncate">{quiz.title}</h1>
				</div>
				<div className="flex items-center gap-1 shrink-0">
					<Button
						size="sm"
						variant="ghost"
						onClick={handleChangeQuiz}
						disabled={isActionPending}
						title={t('Home')}
					>
						<HomeIcon size={13} />
					</Button>
					<HideOverlayButton />
					<Button
						size="sm"
						disabled={!nextQuestion || isActionPending}
						onClick={() => nextQuestion && handleLaunchQuestion(nextQuestion)}
						title={hasStarted ? t('Continue quiz') : t('Start quiz')}
					>
						<ChevronsRightIcon size={13} />
						<span className="hidden sm:inline">
							{hasStarted ? t('Continue') : t('Start')}
						</span>
					</Button>
					<Button
						size="sm"
						variant="outline"
						onClick={handleShowLeaderboard}
						disabled={isActionPending}
						title={t('Show leaderboard')}
					>
						<TrophyIcon size={13} />
						<span className="hidden sm:inline">{t('Leaderboard')}</span>
					</Button>
					<ResetScoresDialog onConfirm={() => resetScores()}>
						<Button
							size="sm"
							variant="outline"
							disabled={isActionPending}
							title={t('Reset scores')}
						>
							<RotateCcwIcon size={13} />
							<span className="hidden sm:inline">{t('Reset scores')}</span>
						</Button>
					</ResetScoresDialog>
					{isRunning && (
						<StopQuizDialog onConfirm={handleStopQuiz}>
							<Button
								size="sm"
								variant="destructive"
								disabled={isActionPending}
								title={t('Stop quiz')}
							>
								<SquareIcon size={13} />
								<span className="hidden sm:inline">{t('Stop')}</span>
							</Button>
						</StopQuizDialog>
					)}
				</div>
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
								disabled={question.state === 'finished' || isActionPending}
								onClick={() => handleLaunchQuestion(question)}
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
