import { useEffect, useState } from 'react';

import supabase from '../supabase';

enum SupabaseEventName {
	QUESTION_STARTED = 'QUESTION_STARTED',
}

type SupabaseEvent = {
	type: SupabaseEventName;
	event: string;
	payload: {
		stateName: string;
		[key: string]: unknown;
	};
};
export enum StateEventName {
	IDLE = 'IDLE',
	QUESTION = 'QUESTION',
	ANSWER_REVEAL = 'ANSWER_REVEAL',
	LEADERBOARD = 'LEADERBOARD',
}

type StateEvent = {
	name: StateEventName;
	event?: string;
	data?: Record<string, unknown>;
	timestamp: string; // ISO Date
};

export const useQuizUpdate = (channelName: string) => {
	const [quizState, setQuizState] = useState<StateEvent>({
		name: 'idle',
		timestamp: new Date().toISOString(),
	});

	useEffect(() => {
		// Create a new channel subscription
		const channel = supabase.channel(channelName);
		// Listen to all events: INSERT, UPDATE, DELETE, etc.
		const eventSubscription = channel
			.on('broadcast', { event: 'quiz-state' }, (event: SupabaseEvent) => {
				console.log(`event: `, event);
				console.log(`payload: `, event.payload);
				const { stateName, stateData } = event.payload;
				// Update state with event data
				setQuizState({
					name: stateName as StateEvent['name'],
					data: stateData,
					timestamp: new Date().toISOString(),
				});
			})
			.subscribe();

		// Cleanup the subscription when the component unmounts
		return () => {
			console.log('remove channel');
			channel.unsubscribe();
		};
	}, [channelName]);

	return { quizState, setQuizState };
};
