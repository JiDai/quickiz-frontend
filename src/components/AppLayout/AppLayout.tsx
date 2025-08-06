import {
	NavigationMenu,
	NavigationMenuItem,
	NavigationMenuLink,
	NavigationMenuList,
} from '~/components/ui/navigation-menu';
import { PropsWithChildren } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';

type AppLayoutProps = {};

export default function AppLayout({ children }: PropsWithChildren<AppLayoutProps>) {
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

			<div className="overflow-auto grow p-4">{children}</div>
		</div>
	);
}
