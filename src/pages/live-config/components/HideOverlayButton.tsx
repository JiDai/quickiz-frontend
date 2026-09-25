import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { EyeIcon, EyeOffIcon } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '~/components/ui/button';
import backend from '~/lib/backend';

import type { Quiz } from '../types';

/**
 * Persistent toggle that hides or shows the viewer overlay.
 * - Hide → HIDDEN: every connected viewer's overlay card disappears.
 * - Show → SHOWN: the backend re-broadcasts the current state from the DB, so
 *   viewers get back to whatever is live (e.g. the running question).
 *
 * The state is persisted in quiz.hidden: it survives navigation between
 * live-config pages and every quiz transition, until shown again or the quiz is stopped.
 */
export function HideOverlayButton() {
	const { t } = useTranslation();
	const { quizId } = useParams<{ quizId: string }>();
	const queryClient = useQueryClient();

	const { data: quizzes } = useQuery<Quiz[]>({
		queryKey: ['quizzes'],
		queryFn: () => backend.get('/api/quiz').then((res) => res.data),
	});
	const isHidden = quizzes?.find((q) => q.id === quizId)?.hidden ?? false;

	const { mutate: broadcast, isPending } = useMutation({
		mutationFn: (payload: { stateName: string; quizId?: string }) =>
			backend.post('/api/quiz/broadcast', payload).then((res) => res.data),
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ['quizzes'] }),
		onError: () => toast.error(t('Broadcast failed')),
	});

	const toggle = () => {
		broadcast({ stateName: isHidden ? 'SHOWN' : 'HIDDEN', quizId });
	};

	return (
		<Button
			size="sm"
			variant={isHidden ? 'secondary' : 'ghost'}
			onClick={toggle}
			disabled={isPending || !quizId}
			title={isHidden ? t('Show overlay') : t('Hide overlay')}
		>
			{isHidden ? <EyeOffIcon size={13} /> : <EyeIcon size={13} />}
			{isHidden ? t('Show overlay') : t('Hide overlay')}
		</Button>
	);
}
