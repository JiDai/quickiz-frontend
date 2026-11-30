import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';

import { useForm } from '@tanstack/react-form';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircleIcon, LockIcon, PencilIcon, Plus, SendIcon, TrashIcon } from 'lucide-react';
import { toast } from 'sonner';
import { DeleteSchema } from '~pages/config/schemas/common-schema';

import AppLayout from '~/components/AppLayout';
import { H1 } from '~/components/typography/H1';
import { H2 } from '~/components/typography/H2';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Spinner } from '~/components/ui/spinner';
import { Textarea } from '~/components/ui/textarea';
import backend from '~/lib/backend';
import { useStreamer } from '~/hooks/useStreamer';
import { ScoringTypeSelector } from '~/pages/config/components/ScoringTypeSelector';
import {
	QuizSchema,
	ScoringType,
	UpdateQuizRequestSchema,
	updateQuizRequestSchema,
} from '~/pages/config/schemas/quiz-schema';

export function Quiz() {
	const { t } = useTranslation();
	const { quizId } = useParams();
	const queryClient = useQueryClient();
	const navigate = useNavigate();
	const { is_premium } = useStreamer();

	const {
		data: quiz,
		error,
		isFetching,
	} = useQuery<QuizSchema>({
		queryKey: [`/api/quiz/`, quizId],
		queryFn: () => backend.get(`/api/quiz/${quizId}`).then((res) => res.data),
	});

	const { mutate: updateQuiz, isPending: isUpdatePending } = useMutation<
		unknown,
		Error,
		UpdateQuizRequestSchema
	>({
		mutationFn: async (data) =>
			await backend.patch(`/api/quiz/${quizId}`, data).then((res) => res.data),
		onSuccess: async () => {
			toast.success(t('Quiz has been updated !'));
			await queryClient.invalidateQueries({ queryKey: [`/api/quiz/`, quizId] });
		},
		onError: (error) => {
			toast.error(t('Unable to update quiz !'));
			console.error(error);
		},
	});

	const { mutate: deleteQuestion } = useMutation<unknown, Error, DeleteSchema>({
		mutationFn: async (data) =>
			await backend.delete(`/api/quiz/${quizId}/question/${data.id}`).then((res) => res.data),
		onSuccess: async () => {
			toast.success(t('Question has been deleted !'));
			await queryClient.invalidateQueries({ queryKey: [`/api/quiz/`, quizId] });
		},
		onError: (error) => {
			toast.error(t('Unable to update quiz !'));
			console.error(error);
		},
	});

	const form = useForm({
		defaultValues: {
			title: quiz?.title ?? '',
			description: quiz?.description ?? '',
			scoring_type: (quiz?.scoring_type ?? 'correct_count') as ScoringType,
			timer_duration: quiz?.timer_duration ?? 30,
		},
		validators: {
			onMount: updateQuizRequestSchema,
		},
		onSubmit: async ({ value }) => {
			updateQuiz(value);
		},
	});

	const isActive = quiz?.state !== 'idle';

	return (
		<AppLayout fetching={isFetching} error={error?.message}>
			{quiz && (
				<>
					<H1 className="flex justify-between">
						{quiz.title}

						<Button
							onClick={() => {
								navigate(`/quiz/${quizId}/new-question`);
							}}
							disabled={isActive}
						>
							<Plus /> {t('Add questions')}
						</Button>
					</H1>

					{isActive && (
						<div className="flex items-center gap-2 text-sm text-amber-600 bg-amber-50 border border-amber-200 rounded-md px-3 py-2 mb-4">
							<LockIcon size={14} />
							{t('This quiz is currently active and cannot be edited.')}
						</div>
					)}

					<form
						onSubmit={(e) => {
							e.preventDefault();
							e.stopPropagation();
							form.handleSubmit();
						}}
						className="block space-y-6 mb-8"
					>
						<div>
							<form.Field
								name="title"
								children={(field) => (
									<>
										<label htmlFor={field.name}>{t('Title')}</label>
										<Input
											id={field.name}
											name={field.name}
											value={field.state.value}
											onBlur={field.handleBlur}
											onChange={(e) => field.handleChange(e.target.value)}
											disabled={isActive}
										/>
									</>
								)}
							/>
						</div>
						<div>
							<form.Field
								name="description"
								children={(field) => (
									<>
										<label htmlFor={field.name}>{t('Description and notes')}</label>
										<Textarea
											id={field.name}
											name={field.name}
											value={field.state.value}
											onBlur={field.handleBlur}
											onChange={(e) => field.handleChange(e.target.value)}
											rows={3}
											disabled={isActive}
										/>
									</>
								)}
							/>
						</div>

						<form.Field
							name="scoring_type"
							children={(field) => (
								<ScoringTypeSelector
									value={field.state.value}
									onChange={field.handleChange}
									isPremium={is_premium}
									disabled={isActive}
								/>
							)}
						/>

						<div>
							<form.Field
								name="timer_duration"
								children={(field) => (
									<>
										<label htmlFor={field.name}>{t('Timer (seconds)')}</label>
										<Input
											id={field.name}
											name={field.name}
											type="number"
											min={1}
											value={field.state.value}
											onBlur={field.handleBlur}
											onChange={(e) => field.handleChange(Number(e.target.value))}
											disabled={isActive}
										/>
									</>
								)}
							/>
						</div>

						<form.Subscribe
							selector={(state) => [state.canSubmit, state.isSubmitting]}
							children={([canSubmit, isSubmitting]) => (
								<Button
									size="lg"
									type="submit"
									disabled={isActive || !canSubmit || isUpdatePending}
								>
									{isSubmitting || isUpdatePending ? <Spinner /> : <SendIcon />}{' '}
									{t('Submit')}
								</Button>
							)}
						/>
					</form>

					<H2>{t('Questions list')}</H2>

					{!quiz?.questions?.length && (
						<p className="text-center text-gray-500">
							{t('No questions yet')}

							<div>
								<Button
									onClick={() => {
										navigate(`/quiz/${quizId}/new-question`);
									}}
									disabled={isActive}
								>
									<Plus /> {t('Add questions')}
								</Button>
							</div>
						</p>
					)}

					<ol>
						{quiz.questions.map((question, index) => {
							const num = index + 1;
							return (
								<li className="mb-6" key={`Question-${question.id}`}>
									<div className="flex gap-3 justify-between">
										<p>
											<span className="font-extrabold">{num}/</span>{' '}
											<span className="font-semibold">{question.title}</span>
										</p>
										<p className="flex gap-3 items-center">
											<Button
												onClick={() => {
													navigate(`/quiz/${quiz.id}/question/` + question.id);
												}}
												size="sm"
												disabled={isActive}
											>
												<PencilIcon /> {t('Edit')}
											</Button>
											<Button
												onClick={() => deleteQuestion(question)}
												variant="destructive"
												size="sm"
												disabled={isActive}
											>
												<TrashIcon /> {t('Delete')}
											</Button>
										</p>
									</div>

									<div className="pl-8 grid grid-cols-2 gap-2">
										<Answer
											answer={question.answer1}
											index={1}
											goodAnswer={question.good_answer}
										/>
										<Answer
											answer={question.answer2}
											index={2}
											goodAnswer={question.good_answer}
										/>
										<Answer
											answer={question.answer3}
											index={3}
											goodAnswer={question.good_answer}
										/>
										<Answer
											answer={question.answer4}
											index={4}
											goodAnswer={question.good_answer}
										/>
									</div>
								</li>
							);
						})}
					</ol>
				</>
			)}
		</AppLayout>
	);
}

type AnswerProps = {
	index: number;
	answer: string;
	goodAnswer: number;
};

function Answer({ index, answer, goodAnswer }: AnswerProps) {
	const { t } = useTranslation();

	return (
		<div className="flex items-center gap-2">
			<span className="font-medium">{index}.</span>{' '}
			{answer || <span className="text-muted">{t('Not specified')}</span>}{' '}
			{goodAnswer === index - 1 && <CheckCircleIcon size={16} className="text-green-400" />}
		</div>
	);
}
