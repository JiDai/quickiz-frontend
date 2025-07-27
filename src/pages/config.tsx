import render from '~app/render';
import { RealtimeChannel } from '@supabase/realtime-js';

import { Box, Button } from '@mui/material';

import { useFollowingStatus } from '~/hooks/twitch';
import { useQuizUpdate } from '~/hooks/useQuizUpdate';
import { useRef } from 'react';

import supabase from '../supabase';

const App = () => {
	const { followingStatus } = useFollowingStatus();
	const { setQuizState } = useQuizUpdate(`quizin.${import.meta.env.CHANNEL}`);

	const channelRef = useRef<RealtimeChannel>(
		supabase.channel(`quizin.${import.meta.env.CHANNEL}`),
	);

	return (
		<Box alignItems={'center'} display={'flex'} height={'100%'} justifyContent={'center'}>
			Config {followingStatus}
			<Button
				onClick={() =>
					channelRef.current.send({
						type: 'broadcast',
						event: 'quiz-state',
						payload: {
							stateName: 'question',
							stateData: {
								label: 'Question',
							},
							timestamp: new Date().toISOString(),
						},
					})
				}
			>
				Launch quizz
			</Button>
		</Box>
	);
};

render(<App />);
