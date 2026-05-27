import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams, useSearchParams } from 'react-router';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { StopQuizDialog } from './components/StopQuizDialog';
import { EyeIcon, HomeIcon, SquareIcon } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '~/components/ui/button';
import { Spinner } from '~/components/ui/spinner';
import backend from '~/lib/backend';

import { HideOverlayButton } from './components/HideOverlayButton';
import { QuestionCard } from './components/QuestionCard';
import { TimerRing } from './components/TimerRing';
import type { Quiz } from './types';

export function QuestionActive() {
	const { t } = useTranslation();
	const { quizId, questionId } = useParams<{ quizId: string; questionId: string }>();
	const [searchParams] = useSearchParams();
	const navigate = useNavigate();
	const queryClient = useQueryClient();

	// Query first so timerDuration can be derived from quiz.timer_duration
	const { data: quizzes, isLoading } = useQuery<Quiz[]>({
		queryKey: ['quizzes'],
		queryFn: () => backend.get('/api/quiz').then((res) => res.data),
	});

	const quiz = quizzes?.find((q) => q.id === quizId);
	const question = quiz?.questions.find((q) => q.id === questionId);
	const questionIndex = quiz?.questions.findIndex((q) => q.id === questionId) ?? 0;

	// quiz.timer_duration is the authoritative source; fall back to URL param (legacy) then 30
	const timerDuration = quiz?.timer_duration ?? Number(searchParams.get('duration') ?? 30);
	const [timeLeft, setTimeLeft] = useState(timerDuration);
	const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

	const { mutateAsync: launch, isPending: launchPending } = useMutation({
		mutationFn: (payload: {
			action: string;
			questionId?: string;
			quizId?: string;
			stateData: unknown;
		}) => backend.post('/api/quiz/session', payload).then((res) => res.data),
		onError: () => toast.error('Action failed'),
	});

	const { mutateAsync: broadcast, isPending: broadcastPending } = useMutation({
		mutationFn: (payload: { stateName: string; stateData: unknown }) =>
			backend.post('/api/quiz/broadcast', payload).then((res) => res.data),
		onError: () => toast.error('Broadcast failed'),
	});

	const isActionPending = launchPending || broadcastPending;

	const handleRevealAnswer = async () => {
		if (timerRef.current) {
			clearInterval(timerRef.current);
		}
		await launch({ action: 'FINISH_QUESTION', questionId, stateData: { question, scoringType: quiz?.scoring_type } });
		await queryClient.invalidateQueries({ queryKey: ['quizzes'] });
		navigate(`/quiz/${quizId}/question/${questionId}/reveal`);
	};

	const handleChangeQuiz = async () => {
		if (timerRef.current) {
			clearInterval(timerRef.current);
		}
		await broadcast({ stateName: 'IDLE', stateData: {} });
		navigate('/');
	};

	const handleStopQuiz = async () => {
		if (timerRef.current) {
			clearInterval(timerRef.current);
		}
		await launch({ action: 'STOP_QUIZ', quizId, stateData: {} });
		await queryClient.invalidateQueries({ queryKey: ['quizzes'] });
		navigate('/');
	};

	useEffect(() => {
		setTimeLeft(timerDuration);
		timerRef.current = setInterval(() => {
			setTimeLeft((prev) => {
				if (prev <= 1) {
					clearInterval(timerRef.current!);
					return 0;
				}
				return prev - 1;
			});
		}, 1000);
		return () => {
			if (timerRef.current) {
				clearInterval(timerRef.current);
			}
		};
	}, [timerDuration]);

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
					<Button size="sm" variant="ghost" onClick={handleChangeQuiz} disabled={isActionPending} title={t('Home')}>
						<HomeIcon size={13} />
					</Button>
					<HideOverlayButton />
					<Button
						size="sm"
						onClick={handleRevealAnswer}
						disabled={isActionPending}
						title={t('Reveal answer')}
						variant={timeLeft === 0 ? 'default' : 'outline'}
						className={timeLeft === 0 && !isActionPending ? 'animate-pulse' : ''}
					>
						<EyeIcon size={13} />
						<span className="hidden sm:inline">{t('Reveal')}</span>
					</Button>
					<StopQuizDialog onConfirm={handleStopQuiz}>
						<Button size="sm" variant="destructive" disabled={isActionPending} title={t('Stop quiz')}>
							<SquareIcon size={13} />
							<span className="hidden sm:inline">{t('Stop')}</span>
						</Button>
					</StopQuizDialog>
				</div>
			</div>

			<div className="flex items-center gap-4 rounded-lg border bg-card p-4">
				<TimerRing timeLeft={timeLeft} total={timerDuration} />
				<div className="grow">
					{timeLeft === 0 ? (
						<>
							<p className="text-xs font-semibold text-amber-600 mb-1">
								⏱ {t('Timer ended — click Reveal when ready')}
							</p>
							<p className="font-semibold text-sm">{question.title}</p>
						</>
					) : (
						<>
							<p className="text-xs text-muted-foreground mb-1">{t('Question active')}</p>
							<p className="font-semibold text-sm">{question.title}</p>
						</>
					)}
				</div>
			</div>

			<QuestionCard question={question} index={questionIndex} />
		</div>
	);
}
