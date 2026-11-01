import '~/instrument';

import { useEffect } from 'react';

import render from '~app/render';

import '~/i18n/lang';
import '~/styles/globals.css';

import { ViewerApp } from './viewer/ViewerApp';
import type { ViewerCardProps } from './viewer/ViewerApp';
import { CARD_STYLE, ShimmerBar } from './viewer/components';

function OverlayCard({ shimmerColor, children }: ViewerCardProps) {
	return (
		<div className="fixed inset-0 pointer-events-none flex flex-col justify-end pb-12 px-3">
			<div className="w-full overflow-hidden pointer-events-auto" style={CARD_STYLE}>
				<ShimmerBar color={shimmerColor} />
				{children}
			</div>
		</div>
	);
}

const App = () => {
	useEffect(() => {
		document.body.style.background = 'transparent';
		document.documentElement.style.background = 'transparent';
		// Every overlay size is in rem: scaling the root font-size with the iframe
		// width keeps the card readable from a small player up to fullscreen.
		document.documentElement.style.fontSize = 'clamp(14px, 1.25vw, 30px)';
	}, []);

	return <ViewerApp Card={OverlayCard} layout="overlay" />;
};

render(<App />);
