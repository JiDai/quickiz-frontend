import { PropsWithChildren } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { TerminalIcon, TvIcon } from 'lucide-react';
import { useTwitch } from '~context/twitch';

import { Alert, AlertTitle } from '~/components/ui/alert';
import {
	NavigationMenu,
	NavigationMenuItem,
	NavigationMenuLink,
	NavigationMenuList,
} from '~/components/ui/navigation-menu';
import { Toaster } from '~/components/ui/sonner';
import { Spinner } from '~/components/ui/spinner';
import { useStreamer } from '~/hooks/useStreamer';

type AppLayoutProps = {
	fetching?: boolean;
	error?: string;
};

export default function AppLayout({
	fetching,
	error,
	children,
}: PropsWithChildren<AppLayoutProps>) {
	const { t } = useTranslation();
	const ut = useTwitch();
	const { is_premium } = useStreamer();

	return (
		<div className="flex flex-col h-full">
			<div className="mb-4 shrink grow-0 bg-sidebar-accent p-2 flex items-center justify-between">
				<NavigationMenu>
					<NavigationMenuList>
						<NavigationMenuItem>
							<NavigationMenuLink asChild>
								<Link to="/">{t('Home')}</Link>
							</NavigationMenuLink>
						</NavigationMenuItem>
						<NavigationMenuItem>
							<NavigationMenuLink asChild>
								<Link to="/new-quiz">{t('New quiz')}</Link>
							</NavigationMenuLink>
						</NavigationMenuItem>
					</NavigationMenuList>
				</NavigationMenu>

				<div className="flex items-center gap-1.5">
					{is_premium && (
						<span
							className="text-[10px] font-bold px-1.5 py-0.5 rounded"
							style={{
								background: 'linear-gradient(135deg, #f59e0b, #d97706)',
								color: '#fff',
								letterSpacing: '0.04em',
							}}
						>
							★ Premium
						</span>
					)}
					<TvIcon className="size-4" />
					{ut.channelName}
				</div>
			</div>

			<div className="overflow-auto grow p-4">
				{error && (
					<Alert variant="destructive">
						<TerminalIcon />
						<AlertTitle>{error}</AlertTitle>
					</Alert>
				)}

				{fetching && (
					<div className="flex flex-col justify-center items-center h-44">
						<Spinner className="size-8" />
						<div>{t('Waiting for data...')}</div>
					</div>
				)}
				{!error && !fetching && children}
			</div>
			<Toaster position="bottom-center" richColors />
		</div>
	);
}
