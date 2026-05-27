import { useEffect, useState } from 'react';

import supabase from '../supabase';

type SupabaseEvent = {
	event: string;
	payload: {
		stateName: string;
		stateData: unknown;
	};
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

	useEffect(() => {
		const channel = supabase.channel(channelName);
		channel
			.on('broadcast', { event: 'quiz-state' }, (event: SupabaseEvent) => {
				const { stateName, stateData } = event.payload;
				setQuizState({
					name: stateName as StateEventName,
					data: stateData as Record<string, unknown>,
					timestamp: new Date().toISOString(),
				});
			})
			.subscribe();

		return () => {
			channel.unsubscribe();
		};
	}, [channelName]);

	return { quizState, setQuizState };
};
