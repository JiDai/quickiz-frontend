import { PropsWithChildren } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { TerminalIcon } from 'lucide-react';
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
					<svg
						xmlns="http://www.w3.org/2000/svg"
						viewBox="0 0 24 24"
						fill="currentColor"
						className="size-4 text-[#9146FF]"
					>
						<path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714z" />
					</svg>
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
