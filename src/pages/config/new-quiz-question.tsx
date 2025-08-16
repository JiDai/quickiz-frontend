import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';

import { IconPlus } from '@tabler/icons-react';
import { useForm, useStore } from '@tanstack/react-form';
import { useMutation, useQuery } from '@tanstack/react-query';
import { pullAt } from 'lodash';
import { CrossIcon, TerminalIcon, XIcon } from 'lucide-react';
import { z } from 'zod';
import AppLayout from '~/components/AppLayout';
import { Alert, AlertTitle } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { RadioGroup, RadioGroupItem } from '~/components/ui/radio-group';
import backend from '~/lib/backend';

export function NewQuizQuestion() {
	const { t } = useTranslation();
	const [searchParams] = useSearchParams();
	const [confirmAlert, setConfirmAlert] = useState(null);
	const quizId = searchParams.get('quizId');

	const questionSchema = z.object({
		title: z.string().nonempty(t('Question title is required')),
		answers: z.array(
			z.object({
				title: z.string().nonempty(t('Answer title is required')),
			}),
		),
		correctAnswer: z.number().min(0),
		quizId: z.string(),
	});

	const {
		data: quiz,
		error: quizError,
		isFetching: quizIsFetching,
	} = useQuery({
		queryKey: [`/api/quiz/`, quizId],
		queryFn: () => backend.get(`/api/quiz/${quizId}`).then((res) => res.data),
	});
	console.log(`quiz: `, quiz);
	const { mutate: createQuestion, isPending } = useMutation<
		unknown,
		Error,
		z.infer<typeof questionSchema>
	>({
		mutationFn: (data) => backend.post('/api/quiz/question', data).then((res) => res.data),
		onSuccess: (data) => {
			console.log(`data: `, data);
			setConfirmAlert(true);
		},
		onError: (error) => {
			console.log(error);
		},
	});

	const form = useForm({
		defaultValues: {
			title: '',
			answers: [{ title: '' }, { title: '' }],
			correctAnswer: 0,
			quizId,
		},
		validators: {
			onChange: questionSchema,
		},
		onSubmit: async ({ value }) => {
			createQuestion(value);
		},
	});
	const answers = useStore(form.store, (state) => state.values.answers);

	return (
		<AppLayout>
			{confirmAlert && (
				<Alert variant="destructive">
					<TerminalIcon />
					<AlertTitle>
						{t('Question has been created !')}
						<Link to="/" onClick={() => setConfirmAlert(false)}>
							{t('Create new one ?')}
						</Link>
					</AlertTitle>
				</Alert>
			)}

			{quizError && (
				<Alert variant="destructive">
					<AlertTitle>{t('Unable to retrieve quiz')}</AlertTitle>
				</Alert>
			)}

			{!quizIsFetching && quiz && (
				<form
					onSubmit={(e) => {
						e.preventDefault();
						e.stopPropagation();
						form.handleSubmit();
					}}
				>
					<h1 className="text-2xl font-bold mb-6">
						{t('Create new question')}
						<p className="text-base">
							<span className="font-normal">
								{t('on quiz')} <span className="underline">{quiz.title}</span>
							</span>
						</p>
					</h1>

					<div className="space-y-4">
						<form.Field
							name="title"
							children={(field) => {
								return (
									<>
										<Label
											className="flex flex-col gap-2 items-start"
											htmlFor={field.name}
										>
											{t('Question title')}

											<Input
												id={field.name}
												name={field.name}
												value={field.state.value}
												onBlur={field.handleBlur}
												onChange={(e) => field.handleChange(e.target.value)}
											/>

											{!field.state.meta.isValid && (
												<Alert variant="destructive">
													<AlertTitle>
														{field.state.meta.errors.map((e) => e.message).join(', ')}
													</AlertTitle>
												</Alert>
											)}
										</Label>
									</>
								);
							}}
						/>

						<form.Field name="answers" mode="array">
							{(field) => {
								return (
									<div>
										<div className="mb-4">
											<h2 className="text-lg mb-2">
												{t('Choose answers to this question')}
											</h2>

											{field.state.value.map((_, i) => {
												return (
													<form.Field key={i} name={`answers[${i}].title`}>
														{(subField) => {
															return (
																<div className="flex items-end mb-3 gap-2">
																	<Label className="grow flex flex-col gap-2 items-start">
																		<div>
																			{t('Answer no {{i}}', { i: i + 1 })}
																		</div>
																		<Input
																			value={subField.state.value}
																			onChange={(e) =>
																				subField.handleChange(e.target.value)
																			}
																		/>
																	</Label>

																	<div>
																		<Button
																			variant="destructive"
																			disabled={field.state.value.length < 3}
																			className={
																				field.state.value.length < 3 &&
																				'cursor-not-allowed'
																			}
																			onClick={() => {
																				pullAt(field.state.value, [i]);
																			}}
																		>
																			<XIcon />
																			{t('Remove answer')}
																		</Button>
																	</div>
																</div>
															);
														}}
													</form.Field>
												);
											})}
										</div>

										<div className="flex justify-end">
											<Button
												onClick={() => field.pushValue({ title: '' })}
												type="button"
												variant="outline"
												disabled={field.state.value.length > 3}
											>
												<IconPlus /> {t('Add new answer')}
											</Button>
										</div>
									</div>
								);
							}}
						</form.Field>

						<form.Field
							name="correctAnswer"
							children={(field) => (
								<>
									<Label className="flex flex-col gap-2 items-start" htmlFor={field.name}>
										{t('Correct answer')}

										<RadioGroup defaultValue="0">
											{answers.map((answer, index) => {
												return (
													<div className="flex items-center gap-3">
														<RadioGroupItem
															value={String(index)}
															id={`answer-${index}`}
														/>
														<Label htmlFor={`answer-${index}`}>
															{t('Answer no {{i}}:', { i: index + 1 })}{' '}
															{answer.title ? (
																<span className="font-bold">{answer.title}</span>
															) : (
																<span className="italic">
																	{t('Not specified')}{' '}
																</span>
															)}
														</Label>
													</div>
												);
											})}
										</RadioGroup>
									</Label>
								</>
							)}
						/>

						<form.Subscribe
							selector={(state) => {
								console.log(`state: `, state);
								return [state.canSubmit, state.isSubmitting];
							}}
							children={([canSubmit, isSubmitting]) => (
								<div className="flex justify-end mt-8">
									<Button type="submit" disabled={!canSubmit || isPending}>
										{isSubmitting || isPending ? t('Saving...') : t('Save question')}
									</Button>
								</div>
							)}
						/>
					</div>
				</form>
			)}
		</AppLayout>
	);
}
