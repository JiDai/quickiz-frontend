import { useEffect, useState } from 'react';

// Difference (ms) between the backend clock and this device's clock.
// Viewers' and streamer's machines rarely agree on the time; without this
// correction a timer computed from question.started_at drifts by the skew.
let offsetMs = 0;

/**
 * Called with the `serverNow` returned by the backend. `sentAt` is the local
 * time the request was sent: we assume the server stamped it at mid round-trip.
 */
export const syncServerClock = (serverNow: string, sentAt: number) => {
	const receivedAt = Date.now();
	offsetMs = new Date(serverNow).getTime() - (sentAt + receivedAt) / 2;
};

export const serverNow = () => Date.now() + offsetMs;

const remainingSeconds = (endsAt: number) => Math.max(0, Math.ceil((endsAt - serverNow()) / 1000));

/**
 * Seconds left on a question timer, derived from its server start time rather
 * than decremented locally — so every client shows the same value and it
 * self-corrects after a throttled background tab or a late resync.
 */
export const useCountdown = (startedAt: string | null | undefined, duration: number) => {
	const [fallbackStart] = useState(() => serverNow());
	const start = startedAt ? new Date(startedAt).getTime() : fallbackStart;
	const endsAt = start + duration * 1000;

	const [timeLeft, setTimeLeft] = useState(() => remainingSeconds(endsAt));

	useEffect(() => {
		setTimeLeft(remainingSeconds(endsAt));
		const interval = setInterval(() => {
			const left = remainingSeconds(endsAt);
			setTimeLeft(left);
			if (left === 0) {
				clearInterval(interval);
			}
		}, 250);
		return () => clearInterval(interval);
	}, [endsAt]);

	return timeLeft;
};
