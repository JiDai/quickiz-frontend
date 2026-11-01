import '~/instrument';

import { useEffect } from 'react';

import render from '~app/render';

import '~/i18n/lang';
import '~/styles/globals.css';

import { ViewerApp } from './viewer/ViewerApp';
import type { ViewerCardProps } from './viewer/ViewerApp';
import { CARD_STYLE, ShimmerBar } from './viewer/components';

// The mobile view is a panel under the video in the Twitch app: the card sits at
// the top of the page and the page scrolls when it is taller than the panel.
function MobileCard({ shimmerColor, children }: ViewerCardProps) {
	return (
		<div className="min-h-full p-3">
			<div className="w-full overflow-hidden" style={CARD_STYLE}>
				<ShimmerBar color={shimmerColor} />
				{children}
			</div>
		</div>
	);
}

const App = () => {
	useEffect(() => {
		// Twitch app dark background, so the card looks the same as over the video
		document.body.style.background = '#0e0e10';
		document.documentElement.style.background = '#0e0e10';
		// Card sizes are in rem: a smaller root keeps the 4 answers visible in the
		// short panel under the video
		document.documentElement.style.fontSize = '13px';
	}, []);

	return <ViewerApp Card={MobileCard} layout="mobile" />;
};

render(<App />);
