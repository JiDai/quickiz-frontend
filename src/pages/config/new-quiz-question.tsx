import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';

import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import QuestionForm from '~pages/config/components/QuestionForm';
import { CreateQuestionRequestSchema } from '~pages/config/schemas/question-schema';

import AppLayout from '~/components/AppLayout';
import backend from '~/lib/backend';

export function NewQuizQuestion() {
	const { t } = useTranslation();
	const { quizId } = useParams();

	const {
		data: quiz,
		error: quizError,
		isFetching: quizIsFetching,
	} = useQuery({
		queryKey: [`/api/quiz/`, quizId],
		queryFn: () => backend.get(`/api/quiz/${quizId}`).then((res) => res.data),
	});

	const { mutateAsync: createQuestion, isPending } = useMutation<
		unknown,
		Error,
		CreateQuestionRequestSchema
	>({
		mutationFn: (data) => {
			return backend
				.post(`/api/quiz/${quizId}/question`, {
					quizId: quizId,
					title: data.title,
					answer1: data.answers?.[0]?.title,
					answer2: data.answers?.[1]?.title,
					answer3: data.answers?.[2]?.title,
					answer4: data.answers?.[3]?.title,
					goodAnswer: data.goodAnswer,
					points: data.points ?? 1,
				})
				.then((res) => res.data);
		},
		onSuccess: () => {
			toast.success('Question has been created.');
		},
		onError: (error) => {
			toast.error('Unable to create question, please try again later.');
			console.log(error);
		},
	});

	const onSubmit = async ({ formApi, value }) => {
		await createQuestion(value);
		formApi.reset({
			title: '',
			answers: [{ title: '' }, { title: '' }],
			goodAnswer: 0,
			quizId,
			points: 1,
		});
	};

	return (
		<AppLayout error={quizError ? t('Unable to retrieve quiz') : null} fetching={quizIsFetching}>
			{quiz && (
				<QuestionForm
					quiz={quiz}
					scoringType={quiz.scoring_type}
					isPending={isPending}
					onSubmit={onSubmit}
					defaultValues={{
						title: '',
						answers: [{ title: '' }, { title: '' }],
						goodAnswer: 0,
						quizId,
						points: 1,
					}}
				/>
			)}
		</AppLayout>
	);
}
