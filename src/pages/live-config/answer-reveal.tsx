import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { StopQuizDialog } from './components/StopQuizDialog';
import { HomeIcon, PlayIcon, RotateCcwIcon, SquareIcon, TrophyIcon } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '~/components/ui/button';
import { Spinner } from '~/components/ui/spinner';
import { useAnswerDistribution } from '~/hooks/useAnswerDistribution';
import backend from '~/lib/backend';

import { HideOverlayButton } from './components/HideOverlayButton';
import { QuestionCard } from './components/QuestionCard';
import { getAnswers } from './types';
import type { Quiz } from './types';

export function AnswerReveal() {
	const { t } = useTranslation();
	const { quizId, questionId } = useParams<{ quizId: string; questionId: string }>();
	const navigate = useNavigate();
	const queryClient = useQueryClient();

	const { data: quizzes, isLoading } = useQuery<Quiz[]>({
		queryKey: ['quizzes'],
		queryFn: () => backend.get('/api/quiz').then((res) => res.data),
	});

	const quiz = quizzes?.find((q) => q.id === quizId);
	const questionIndex = quiz?.questions.findIndex((q) => q.id === questionId) ?? 0;
	const question = quiz?.questions[questionIndex];
	const nextQuestion = quiz?.questions[questionIndex + 1];

	const { data: answerCounts } = useAnswerDistribution(
		question?.id,
		question ? getAnswers(question).length : 0,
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

	const handleNextQuestion = async () => {
		if (!nextQuestion || !quiz) {
			return;
		}
		const duration = quiz.timer_duration ?? 30;
		await launch({
			action: 'START_QUESTION',
			quizId,
			questionId: nextQuestion.id,
			stateData: { question: nextQuestion, duration, scoringType: quiz.scoring_type },
		});
		await queryClient.invalidateQueries({ queryKey: ['quizzes'] });
		navigate(`/quiz/${quizId}/question/${nextQuestion.id}?duration=${duration}`);
	};

	const handleShowLeaderboard = async () => {
		await broadcast({
			stateName: 'LEADERBOARD',
			stateData: { totalQuestions: quiz?.questions.length },
		});
		navigate(`/quiz/${quizId}/leaderboard`);
	};

	const handleBackToQuiz = async () => {
		await broadcast({ stateName: 'IDLE', stateData: {} });
		navigate(`/quiz/${quizId}`);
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

	if (isLoading) {
		return (
			<div className="flex justify-center py-8">
				<Spinner className="size-6" />
			</div>
		);
	}

	if (!quiz || !question) {
		return null;
	}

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
					{nextQuestion && (
						<Button
							size="sm"
							onClick={handleNextQuestion}
							disabled={isActionPending}
							title={t('Next question')}
						>
							<PlayIcon size={13} />
							<span className="hidden sm:inline">{t('Next')}</span>
						</Button>
					)}
					<Button
						size="sm"
						variant="outline"
						onClick={handleBackToQuiz}
						disabled={isActionPending}
						title={t('Back to quiz')}
					>
						<RotateCcwIcon size={13} />
						<span className="hidden sm:inline">{t('Back')}</span>
					</Button>
					<Button
						size="sm"
						variant="outline"
						onClick={handleShowLeaderboard}
						disabled={isActionPending}
						title={t('Leaderboard')}
					>
						<TrophyIcon size={13} />
						<span className="hidden sm:inline">{t('Leaderboard')}</span>
					</Button>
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
				</div>
			</div>

			<QuestionCard
				question={question}
				index={questionIndex}
				revealAnswer
				answerCounts={answerCounts}
			/>
		</div>
	);
}
