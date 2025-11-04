import { PropsWithChildren } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { TerminalIcon } from 'lucide-react';

import { Alert, AlertTitle } from '~/components/ui/alert';
import {
	NavigationMenu,
	NavigationMenuItem,
	NavigationMenuLink,
	NavigationMenuList,
} from '~/components/ui/navigation-menu';
import { Toaster } from '~/components/ui/sonner';
import { Spinner } from '~/components/ui/spinner';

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

	return (
		<div className="flex flex-col h-full">
			<div className="mb-4 shrink grow-0 bg-sidebar-accent p-2">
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
