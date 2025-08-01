import {
	NavigationMenu,
	NavigationMenuContent,
	NavigationMenuIndicator,
	NavigationMenuItem,
	NavigationMenuLink,
	NavigationMenuList,
	NavigationMenuTrigger,
	NavigationMenuViewport,
} from '~/components/ui/navigation-menu';
import { useFollowingStatus } from '~/hooks/twitch';
import { PropsWithChildren } from 'react';

type AppLayoutProps = {};

export default function AppLayout({ children }: PropsWithChildren<AppLayoutProps>) {
	return (
		<div>
			<NavigationMenu>
				<NavigationMenuList>
					<NavigationMenuItem>
						<NavigationMenuTrigger>Item One</NavigationMenuTrigger>
						<NavigationMenuContent>
							<NavigationMenuLink>Link</NavigationMenuLink>
						</NavigationMenuContent>
					</NavigationMenuItem>
				</NavigationMenuList>
			</NavigationMenu>

			<div>{children}</div>
		</div>
	);
}
