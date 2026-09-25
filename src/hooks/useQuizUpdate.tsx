import { useCallback, useEffect, useRef, useState } from 'react';

import backend from '../lib/backend';
import supabase from '../supabase';

type SupabaseEvent = {
	event: string;
	payload: {
		stateName: string;
		stateData: unknown;
	};
};

type StatePayload = {
	stateName: string;
	stateData: Record<string, unknown>;
};

export enum StateEventName {
	IDLE = 'IDLE',
	QUESTION = 'QUESTION',
	ANSWER_REVEAL = 'ANSWER_REVEAL',
	LEADERBOARD = 'LEADERBOARD',
	HIDDEN = 'HIDDEN',
}

type StateEvent = {
	name: StateEventName;
	data?: Record<string, unknown>;
	timestamp: string;
};

export const useQuizUpdate = (channelName: string) => {
	const [quizState, setQuizState] = useState<StateEvent>({
		name: StateEventName.IDLE,
		timestamp: new Date().toISOString(),
	});
	// Bumped on every applied state. A resync response is dropped if the
	// revision moved while it was in flight: a newer state (broadcast or a
	// later resync) already landed and must not be overwritten by stale data.
	const revisionRef = useRef(0);

	const applyState = useCallback(({ stateName, stateData }: StatePayload) => {
		revisionRef.current += 1;
		setQuizState({
			name: stateName as StateEventName,
			data: stateData,
			timestamp: new Date().toISOString(),
		});
	}, []);

	/** Fetches the authoritative state over HTTP. Returns the raw payload even when it was too stale to apply. */
	const resync = useCallback(
		async (signal?: AbortSignal) => {
			const revision = revisionRef.current;
			const { data } = await backend.get<StatePayload>('/api/quiz/state', { signal });
			if (revisionRef.current === revision) {
				applyState(data);
			}
			return data;
		},
		[applyState],
	);

	useEffect(() => {
		const channel = supabase.channel(channelName);
		channel
			.on('broadcast', { event: 'quiz-state' }, (event: SupabaseEvent) => {
				applyState({
					stateName: event.payload.stateName,
					stateData: event.payload.stateData as Record<string, unknown>,
				});
			})
			.subscribe();

		return () => {
			channel.unsubscribe();
		};
	}, [channelName, applyState]);

	return { quizState, resync };
};
