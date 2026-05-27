import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useMutation } from '@tanstack/react-query';
import { EyeIcon, EyeOffIcon } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '~/components/ui/button';
import backend from '~/lib/backend';

/**
 * Persistent toggle that hides or shows the viewer overlay.
 * - Hide → broadcasts HIDDEN so every connected viewer's overlay card disappears.
 * - Show → broadcasts IDLE so viewers see the waiting screen; the streamer can
 *   then trigger the next state (question, leaderboard, …) as usual.
 *
 * The state is local to the page component, so navigating between live-config
 * pages resets it. The overlay will reflect whatever was last broadcast.
 */
export function HideOverlayButton() {
	const { t } = useTranslation();
	const [isHidden, setIsHidden] = useState(false);

	const { mutate: broadcast, isPending } = useMutation({
		mutationFn: (payload: { stateName: string; stateData: unknown }) =>
			backend.post('/api/quiz/broadcast', payload).then((res) => res.data),
		onError: () => toast.error(t('Broadcast failed')),
	});

	const toggle = () => {
		if (isHidden) {
			broadcast({ stateName: 'IDLE', stateData: {} });
			setIsHidden(false);
		} else {
			broadcast({ stateName: 'HIDDEN', stateData: {} });
			setIsHidden(true);
		}
	};

	return (
		<Button
			size="sm"
			variant={isHidden ? 'secondary' : 'ghost'}
			onClick={toggle}
			disabled={isPending}
			title={isHidden ? t('Show overlay') : t('Hide overlay')}
		>
			{isHidden ? <EyeOffIcon size={13} /> : <EyeIcon size={13} />}
			{isHidden ? t('Show overlay') : t('Hide overlay')}
		</Button>
	);
}
