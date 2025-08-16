import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import AppLayout from '~/components/AppLayout';
import { Alert, AlertTitle } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from '~/components/ui/table';
import backend from '~/lib/backend';

export const Home = () => {
	const { t } = useTranslation();
	const navigate = useNavigate();
	// const { followingStatus } = useFollowingStatus();
	// const { setQuizState } = useQuizUpdate(`quickiz.${import.meta.env.CHANNEL}`);
	// const ut = useTwitch();
	//
	// const channelRef = useRef<RealtimeChannel>(
	// 	supabase.channel(`quickiz.${import.meta.env.CHANNEL}`),
	// );

	const {
		data: quizzes,
		error,
		isFetching,
	} = useQuery<Array<any>, any>({
		queryKey: ['quiz'],
		queryFn: () => backend.get(`/api/quiz/`).then((res) => res.data),
	});

	return (
		<AppLayout>
			<h1 className="scroll-m-20 text-2xl font-extrabold tracking-tight text-balance">
				{t('List of quizzes')}
			</h1>

			{error && (
				<div className="m-8">
					<Alert variant="destructive">
						<AlertTitle>{t('Unable to retrieve quizzes')}</AlertTitle>
					</Alert>
				</div>
			)}

			<div className="flex flex-col">
				<Button
					onClick={() => {
						navigate('/new-quiz');
					}}
					className="self-end"
				>
					{t('Add quiz')}
				</Button>

				{!isFetching && quizzes?.length > 0 && (
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead className="w-[100px]">Title</TableHead>
								<TableHead>Active</TableHead>
								<TableHead>Created</TableHead>
								<TableHead></TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{quizzes.map((quiz) => {
								return (
									<TableRow>
										<TableCell className="font-medium">{quiz.title}</TableCell>
										<TableCell>{quiz.active}</TableCell>
										<TableCell>{format(quiz.created_at, 'Pp')}</TableCell>
										<TableCell className="text-right">
											<Button
												onClick={() => {
													navigate('/new-quiz-question?quizId=' + quiz.id);
												}}
												className="self-end"
											>
												{t('Add question')}
											</Button>
										</TableCell>
									</TableRow>
								);
							})}
						</TableBody>
					</Table>
				)}
			</div>
		</AppLayout>
	);
};
