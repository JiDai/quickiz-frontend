import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { PencilIcon, Plus, PlusIcon, TrashIcon } from 'lucide-react';
import { toast } from 'sonner';
import { useTwitch } from '~context/twitch';
import { DeleteSchema } from '~pages/config/schemas/common-schema';

import AppLayout from '~/components/AppLayout';
import { H1 } from '~/components/typography/H1';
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
import { QuizState } from '~pages/live-config/types';
import { t } from 'i18next';

function formatState(state: QuizState) {
	switch (state) {
		case 'idle':
			return t('Idle');
		case 'question':
			return t('Question is asked');
		case 'running':
			return t('Running');
		case 'answer_reveal':
			return t('Answer revealed');
		case 'leaderboard':
			return t('Leaderboard');
		default:
			return '';
	}
}

export const Home = () => {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const queryClient = useQueryClient();

	const ut = useTwitch();
	console.log(`ut: `, ut);

	const {
		data: quizzes,
		error,
		isLoading,
	} = useQuery<Array<any>, any>({
		queryKey: ['quiz'],
		queryFn: () => backend.get(`/api/quiz`).then((res) => res.data),
	});

	const { mutate: deleteQuiz } = useMutation<unknown, Error, DeleteSchema>({
		mutationFn: async (data) =>
			await backend.delete(`/api/quiz/${data.id}`).then((res) => res.data),
		onSuccess: async () => {
			toast.success(t('Quiz has been deleted !'));
			await queryClient.invalidateQueries({ queryKey: ['quiz'] });
		},
		onError: (error) => {
			console.log(error);
		},
	});

	return (
		<AppLayout error={error ? t('Unable to retrieve quizzes') : null} fetching={isLoading}>
			<H1>
				{t('List of quizzes')}

				<Button
					onClick={() => {
						navigate('/new-quiz');
					}}
					className="self-end"
				>
					<Plus /> {t('Add quiz')}
				</Button>
			</H1>

			<div className="flex flex-col">
				{quizzes?.length > 0 && (
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead className="w-[100px]">{t('Title')}</TableHead>
								<TableHead>{t('State')}</TableHead>
								<TableHead>{t('Created')}</TableHead>
								<TableHead>{t('Questions')}</TableHead>
								<TableHead></TableHead>
							</TableRow>
						</TableHeader>

						<TableBody>
							{quizzes.map((quiz) => (
								<TableRow key={quiz.id}>
									<TableCell className="font-medium">{quiz.title}</TableCell>
									<TableCell>{formatState(quiz.state)}</TableCell>
									<TableCell>{format(quiz.created_at, 'Pp')}</TableCell>
									<TableCell>{quiz.questions.length}</TableCell>
									<TableCell className="text-right">
										<div className="flex gap-2 justify-end items-center">
											<Button
												onClick={() => {
													navigate('/quiz/' + quiz.id);
												}}
												className="self-end"
											>
												<PencilIcon /> {t('Edit')}
											</Button>
											<Button
												onClick={() => {
													navigate(`/quiz/${quiz.id}/new-question`);
												}}
												className="self-end"
											>
												<PlusIcon /> {t('Add question')}
											</Button>
											<Button
												variant="destructive"
												onClick={() => {
													deleteQuiz({ id: quiz.id });
												}}
												className="self-end"
											>
												<TrashIcon /> {t('Delete quiz')}
											</Button>
										</div>
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
				)}
			</div>
		</AppLayout>
	);
};
