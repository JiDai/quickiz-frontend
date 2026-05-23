import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';

import { useMutation, useQueries } from '@tanstack/react-query';
import { toast } from 'sonner';
import QuestionForm from '~pages/config/components/QuestionForm';
import { CreateQuestionRequestSchema } from '~pages/config/schemas/question-schema';

import AppLayout from '~/components/AppLayout';
import backend from '~/lib/backend';

export function QuizQuestion() {
	const { t } = useTranslation();
	const { quizId, questionId } = useParams();

	const queries = useQueries({
		queries: [
			{
				queryKey: [`/api/quiz/`, quizId],
				queryFn: () => backend.get(`/api/quiz/${quizId}`).then((res) => res.data),
			},
			{
				queryKey: [`/api/quiz/${quizId}/question/${questionId}`],
				queryFn: () =>
					backend.get(`/api/quiz/${quizId}/question/${questionId}`).then((res) => res.data),
			},
		],
		combine: (results) => {
			return {
				data: {
					quiz: results[0].data,
					question: results[1].data,
				},
				pending: results.some((result) => result.isPending),
				error: results.some((result) => result.error),
			};
		},
	});
	const question = queries.data.question;
	const quiz = queries.data.quiz;

	const { mutateAsync: updateQuestion, isPending } = useMutation<
		unknown,
		Error,
		CreateQuestionRequestSchema
	>({
		mutationFn: (data) =>
			backend
				.patch(`/api/quiz/${quizId}/question/${questionId}`, {
					title: data.title,
					answer1: data.answers?.[0]?.title,
					answer2: data.answers?.[1]?.title,
					answer3: data.answers?.[2]?.title,
					answer4: data.answers?.[3]?.title,
					goodAnswer: data.goodAnswer,
					points: data.points ?? 1,
				})
				.then((res) => res.data),
		onSuccess: () => {
			toast.success('Question has been updated.');
		},
		onError: (error) => {
			console.log(error);
			toast.error('Unable to update question, please try again later.');
		},
	});

	const onSubmit = async ({ value }) => {
		console.log(`value: `, value);
		await updateQuestion(value);
	};
	console.log(`question.goodAnswer: `, question?.goodAnswer);

	return (
		<AppLayout
			error={queries.error ? t('Unable to retrieve question') : null}
			fetching={queries.pending}
		>
			{quiz && question && (
				<QuestionForm
					quiz={quiz}
					scoringType={quiz.scoring_type}
					onSubmit={onSubmit}
					isPending={isPending}
					defaultValues={{
						title: question.title,
						answers: [
							...(question.answer1 ? [{ title: question.answer1 }] : []),
							...(question.answer2 ? [{ title: question.answer2 }] : []),
							...(question.answer3 ? [{ title: question.answer3 }] : []),
							...(question.answer4 ? [{ title: question.answer4 }] : []),
						],
						goodAnswer: question.goodAnswer || 0,
						points: question.points ?? 1,
					}}
				/>
			)}
		</AppLayout>
	);
}
