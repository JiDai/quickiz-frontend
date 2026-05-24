import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { StopQuizDialog } from './components/StopQuizDialog';
import { HomeIcon, RotateCcwIcon, SquareIcon } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '~/components/ui/button';
import { Spinner } from '~/components/ui/spinner';
import backend from '~/lib/backend';
import supabase from '~/supabase';

import type { Quiz } from './types';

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
	const questionIds = useMemo(() => quiz?.questions.map((q) => q.id) ?? [], [quiz]);

	const { data: answers = [] } = useQuery({
		queryKey: ['leaderboard-answers', quizId],
		queryFn: async () => {
			const { data } = await supabase
				.from('viewer_answer')
				.select('*')
				.in('question_id', questionIds);
			return data ?? [];
		},
		enabled: questionIds.length > 0,
		refetchInterval: 5000,
	});

	const scores = useMemo(() => {
		if (!quiz) {
			return [];
		}
		const scoringType = quiz.scoring_type ?? 'correct_count';
		const map: Record<string, { name: string; score: number }> = {};

		for (const row of answers) {
			const question = quiz.questions.find((q) => q.id === row.question_id);
			if (!question) {
				continue;
			}
			if (!map[row.viewer_id]) {
				map[row.viewer_id] = { name: row.viewer_name ?? row.viewer_id, score: 0 };
			}
			const isCorrect = Number(row.answer) === Number(question.good_answer);
			if (!isCorrect) {
				continue;
			}

			if (scoringType === 'correct_count') {
				map[row.viewer_id].score += 1;
			} else if (scoringType === 'time_bonus') {
				const duration = question.timer_duration ?? 30;
				const startedAt = question.started_at ? new Date(question.started_at).getTime() : null;
				const answeredAt = row.created_at ? new Date(row.created_at).getTime() : null;
				if (startedAt && answeredAt) {
					const elapsed = (answeredAt - startedAt) / 1000;
					map[row.viewer_id].score += Math.max(0, Math.floor(duration - elapsed));
				} else {
					map[row.viewer_id].score += 100;
				}
			} else if (scoringType === 'weighted') {
				map[row.viewer_id].score += question.points ?? 1;
			}
		}

		return Object.entries(map)
			.map(([viewerId, { name, score }]) => ({ viewerId, name, score }))
			.sort((a, b) => b.score - a.score);
	}, [answers, quiz]);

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
					<Button size="sm" variant="ghost" onClick={handleChangeQuiz} title={t('Home')}>
						<HomeIcon size={13} />
					</Button>
					<Button
						size="sm"
						variant="outline"
						onClick={handleBackToQuiz}
						title={t('Back to quiz')}
					>
						<RotateCcwIcon size={13} />
						<span className="hidden sm:inline">{t('Back to quiz')}</span>
					</Button>
					<StopQuizDialog onConfirm={handleStopQuiz}>
						<Button size="sm" variant="destructive" title={t('Stop quiz')}>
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
								{quiz.scoring_type === 'correct_count'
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
