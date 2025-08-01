import render from '~app/render';
import { urlJoin } from 'url-join-ts';
import { RealtimeChannel } from '@supabase/realtime-js';

import { useFollowingStatus } from '~/hooks/twitch';
import { useQuizUpdate } from '~/hooks/useQuizUpdate';
import { ReactNode, useRef } from 'react';

import supabase from '../supabase';
import { useTwitch } from '~context/twitch';
import { Button } from '~/components/ui/button';
import '~/styles/globals.css';
import {
	Table,
	TableBody,
	TableCaption,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from '~/components/ui/table';
import AppLayout from '~/components/AppLayout';

const App = () => {
	const { followingStatus } = useFollowingStatus();
	const { setQuizState } = useQuizUpdate(`quickiz.${import.meta.env.CHANNEL}`);
	const ut = useTwitch();
	console.log(`ut: `, ut);

	const channelRef = useRef<RealtimeChannel>(
		supabase.channel(`quickiz.${import.meta.env.CHANNEL}`),
	);

	return (
		<AppLayout>
			<h1 className="scroll-m-20 text-2xl font-extrabold tracking-tight text-balance">
				Hello {followingStatus}
			</h1>

			<Table>
				<TableCaption>A list of your recent invoices.</TableCaption>
				<TableHeader>
					<TableRow>
						<TableHead className="w-[100px]">Invoice</TableHead>
						<TableHead>Status</TableHead>
						<TableHead>Method</TableHead>
						<TableHead className="text-right">Amount</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					<TableRow>
						<TableCell className="font-medium">INV001</TableCell>
						<TableCell>Paid</TableCell>
						<TableCell>Credit Card</TableCell>
						<TableCell className="text-right">$250.00</TableCell>
					</TableRow>
				</TableBody>
			</Table>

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
		</AppLayout>
	);
};

render(<App />);
