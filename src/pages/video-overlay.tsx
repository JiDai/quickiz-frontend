import '~/instrument';

import * as Sentry from '@sentry/react';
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

	// DEBUG: the card sometimes overflows the visible video. Compare the iframe
	// size with the player/video sizes reported by Twitch to find out why.
	// Every measurement is a breadcrumb; a Sentry event is sent (once per size,
	// debounced) only when the iframe does not look like the 16:9 video.
	useEffect(() => {
		let display: string | undefined;
		let video: string | undefined;
		let timer: ReturnType<typeof setTimeout> | undefined;
		const reported = new Set<string>();

		const measure = (reason: string) => {
			const { innerWidth: w, innerHeight: h } = window;
			const ratio = w / h;
			const [displayW, displayH] = (display ?? '').split('x').map(Number);
			const size = {
				reason,
				iframe: `${w}x${h}`,
				ratio: Number(ratio.toFixed(3)),
				displayResolution: display,
				videoResolution: video,
				box16x9: `${Math.round(Math.min(w, (h * 16) / 9))}x${Math.round(Math.min(h, (w * 9) / 16))}`,
				devicePixelRatio: window.devicePixelRatio,
			};
			Sentry.addBreadcrumb({ category: 'overlay.size', level: 'info', data: size });

			const notVideoRatio = Math.abs(ratio - 16 / 9) > 0.04;
			const biggerThanPlayer = displayW > 0 && (w > displayW + 2 || h > displayH + 2);
			const key = `${size.iframe}|${display}`;
			if ((notVideoRatio || biggerThanPlayer) && !reported.has(key)) {
				reported.add(key);
				Sentry.captureMessage('Overlay iframe size mismatch', {
					level: 'warning',
					tags: {
						'overlay.not_16x9': notVideoRatio,
						'overlay.bigger_than_player': biggerThanPlayer,
					},
					contexts: { overlaySize: size },
				});
			}
		};
		// Resizes come in bursts (theater mode, fullscreen): only keep the final size.
		const schedule = (reason: string) => {
			clearTimeout(timer);
			timer = setTimeout(() => measure(reason), 1000);
		};

		Twitch.ext.onContext((context, changed) => {
			display = context.displayResolution;
			video = context.videoResolution;
			if (changed.includes('displayResolution') || changed.includes('videoResolution')) {
				schedule('context');
			}
		});
		const onResize = () => schedule('resize');
		window.addEventListener('resize', onResize);
		schedule('mount');
		return () => {
			clearTimeout(timer);
			window.removeEventListener('resize', onResize);
		};
	}, []);

	return <ViewerApp Card={OverlayCard} layout="overlay" />;
};

render(<App />);
