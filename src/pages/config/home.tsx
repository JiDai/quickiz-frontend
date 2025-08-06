import { useRef } from 'react';
import { RealtimeChannel } from '@supabase/realtime-js';
import { urlJoin } from 'url-join-ts';

import { useFollowingStatus } from '~/hooks/twitch';
import { useQuizUpdate } from '~/hooks/useQuizUpdate';
import { useTwitch } from '~/context/twitch';
import AppLayout from '~/components/AppLayout';
import {
	Table,
	TableBody,
	TableCaption,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from '~/components/ui/table';
import { Button } from '~/components/ui/button';
import supabase from '../../supabase';
import { useNavigate } from 'react-router';

export const Home = () => {
	const { followingStatus } = useFollowingStatus();
	const { setQuizState } = useQuizUpdate(`quickiz.${import.meta.env.CHANNEL}`);
	const ut = useTwitch();
	const navigate = useNavigate();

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
					navigate('/new-quiz');
				}}
			>
				Add quizz
			</Button>
		</AppLayout>
	);
};
