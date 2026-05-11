import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { HomeIcon, RotateCcwIcon, SquareIcon, TrophyIcon } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '~/components/ui/button';
import { Spinner } from '~/components/ui/spinner';
import backend from '~/lib/backend';

import type { Quiz } from './types';

export function Leaderboard() {
	const { t } = useTranslation();
	const { quizId } = useParams<{ quizId: string }>();
	const navigate = useNavigate();
	const queryClient = useQueryClient();

	const { data: quizzes, isLoading } = useQuery<Quiz[]>({
		queryKey: ['quizzes'],
		queryFn: () => backend.get('/api/quiz').then((res) => res.data),
	});

	const quiz = quizzes?.find((q) => q.id === quizId);

	const { mutateAsync: launch } = useMutation({
		mutationFn: (payload: { action: string; quizId?: string; stateData: unknown }) =>
			backend.post('/api/quiz/session', payload).then((res) => res.data),
		onError: () => toast.error('Action failed'),
	});

	const { mutateAsync: broadcast } = useMutation({
		mutationFn: (payload: { stateName: string; stateData: unknown }) =>
			backend.post('/api/quiz/broadcast', payload).then((res) => res.data),
		onError: () => toast.error('Broadcast failed'),
	});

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

	if (!quiz) return null;

	return (
		<div className="space-y-4">
			<div className="flex items-start justify-between gap-2">
				<div className="min-w-0">
					<h1 className="text-base font-bold truncate">{quiz.title}</h1>
				</div>
				<div className="flex items-center gap-1 shrink-0">
					<Button size="sm" variant="ghost" onClick={handleChangeQuiz} title={t('Home')}>
						<HomeIcon size={13} />
					</Button>
					<Button size="sm" variant="outline" onClick={() => navigate(`/quiz/${quizId}`)} title={t('Back to quiz')}>
						<RotateCcwIcon size={13} />
						<span className="hidden sm:inline">{t('Back to quiz')}</span>
					</Button>
					<Button size="sm" variant="destructive" onClick={handleStopQuiz} title={t('Stop quiz')}>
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
