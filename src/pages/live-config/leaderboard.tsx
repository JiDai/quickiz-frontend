import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { StopQuizDialog } from './components/StopQuizDialog';
import { HomeIcon, RotateCcwIcon, SquareIcon } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '~/components/ui/button';
import { Spinner } from '~/components/ui/spinner';
import backend from '~/lib/backend';

import { HideOverlayButton } from './components/HideOverlayButton';
import type { Quiz } from './types';

type LeaderboardEntry = { viewerId: string; name: string; score: number };
type LeaderboardResponse = { scores: LeaderboardEntry[]; scoringType: string };

const MEDALS = ['🥇', '🥈', '🥉'];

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

	// Scores come from the backend — not computed client-side from raw Supabase data.
	// This prevents viewers from reading/manipulating viewer_answer directly via the anon key.
	const { data: leaderboard } = useQuery<LeaderboardResponse>({
		queryKey: ['leaderboard', quizId],
		queryFn: () => backend.get('/api/quiz/leaderboard').then((res) => res.data),
		enabled: !!quiz,
		refetchInterval: 5000,
	});

	const scores = leaderboard?.scores ?? [];
	const scoringType = leaderboard?.scoringType ?? quiz?.scoring_type ?? 'correct_count';

	const { mutateAsync: launch, isPending: launchPending } = useMutation({
		mutationFn: (payload: { action: string; quizId?: string; stateData: unknown }) =>
			backend.post('/api/quiz/session', payload).then((res) => res.data),
		onError: () => toast.error(t('Action failed')),
	});

	const { mutateAsync: broadcast, isPending: broadcastPending } = useMutation({
		mutationFn: (payload: { stateName: string; stateData: unknown }) =>
			backend.post('/api/quiz/broadcast', payload).then((res) => res.data),
		onError: () => toast.error(t('Broadcast failed')),
	});

	const isActionPending = launchPending || broadcastPending;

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

	if (!quiz) {
		return null;
	}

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
						variant="outline"
						onClick={handleBackToQuiz}
						disabled={isActionPending}
						title={t('Back to quiz')}
					>
						<RotateCcwIcon size={13} />
						<span className="hidden sm:inline">{t('Back to quiz')}</span>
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

			<div className="space-y-2">
				<h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
					🏆 {t('Leaderboard')}
				</h2>

				{scores.length === 0 && (
					<p className="text-sm text-muted-foreground text-center py-4">
						{t('No answers yet')}
					</p>
				)}

				<ol className="space-y-2">
					{scores.map((s, i) => (
						<li
							key={s.viewerId}
							className="flex items-center gap-3 rounded-lg border bg-card px-3 py-2"
						>
							<span className="w-6 text-center text-sm">{MEDALS[i] ?? i + 1}</span>
							<span className="grow text-sm truncate">{s.name}</span>
							<span className="text-sm font-bold text-green-600">
								{scoringType === 'correct_count'
									? `${s.score}/${quiz.questions.length}`
									: `${s.score} pts`}
							</span>
						</li>
					))}
				</ol>
			</div>
		</div>
	);
}
