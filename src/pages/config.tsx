import render from '~app/render';
import { urlJoin } from 'url-join-ts';
import { RealtimeChannel } from '@supabase/realtime-js';

import { Box, Button } from '@mui/material';

import { useFollowingStatus } from '~/hooks/twitch';
import { useQuizUpdate } from '~/hooks/useQuizUpdate';
import { useRef } from 'react';

import supabase from '../supabase';
import { useTwitch } from '~context/twitch';

const App = () => {
	const { followingStatus } = useFollowingStatus();
	const { setQuizState } = useQuizUpdate(`quickiz.${import.meta.env.CHANNEL}`);
	const ut = useTwitch();
	console.log(`ut: `, ut);

	const channelRef = useRef<RealtimeChannel>(
		supabase.channel(`quickiz.${import.meta.env.CHANNEL}`),
	);

	return (
		<Box alignItems={'center'} display={'flex'} height={'100%'} justifyContent={'center'}>
			Config {followingStatus}
			<Button
				onClick={() => {
					fetch(urlJoin('http://localhost:3000/api/quiz'), {
						method: 'POST',
						body: JSON.stringify({
							title: 'Tarba question',
							channel: import.meta.env.CHANNEL,
						}),
					}).then((response) => response.json());
				}}
			>
				Add quizz
			</Button>
		</Box>
	);
};

render(<App />);
