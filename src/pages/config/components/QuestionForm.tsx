import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { useForm, useStore } from '@tanstack/react-form';
import { Plus, SendIcon, XIcon } from 'lucide-react';
import {
	CreateQuestionRequestSchema,
	UpdateQuestionRequestSchema,
	updateQuestionRequestSchema,
} from '~pages/config/schemas/question-schema';
import { QuizSchema, ScoringType } from '~pages/config/schemas/quiz-schema';

import { Alert, AlertTitle } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { RadioGroup, RadioGroupItem } from '~/components/ui/radio-group';
import { Spinner } from '~/components/ui/spinner';

type QuestionFormProps = {
	quiz: QuizSchema;
	scoringType?: ScoringType;
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	onSubmit: (props: { value: any; formApi: any }) => void | Promise<void>;
	defaultValues: CreateQuestionRequestSchema | UpdateQuestionRequestSchema;
	isPending: boolean;
};

export default function QuestionForm({
	quiz,
	scoringType,
	onSubmit,
	defaultValues,
	isPending,
}: QuestionFormProps) {
	const { t } = useTranslation();

	const form = useForm({
		defaultValues,
		validators: {
			onMount: updateQuestionRequestSchema,
			onChange: updateQuestionRequestSchema,
		},
		onSubmit,
	});
	const answers = useStore(form.store, (state) => state.values.answers);

	return (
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
						{t('on quiz')}{' '}
						<Link to={`/quiz/${quiz.id}`} className="underline">
							{quiz.title}
						</Link>
					</span>
				</p>
			</h1>

			<div className="space-y-4">
				<form.Field
					name="title"
					children={(field) => {
						return (
							<>
								<Label className="flex flex-col gap-2 items-start" htmlFor={field.name}>
									{t('Question title')}

									<Input
										id={field.name}
										name={field.name}
										value={field.state.value}
										onBlur={field.handleBlur}
										onChange={(e) => field.handleChange(e.target.value)}
									/>

									{!field.state.meta.isValid &&
										(field.state.meta.isTouched || form.state.isSubmitted) && (
											<Alert variant="destructive" layout="inline">
												<AlertTitle>
													{field.state.meta.errors
														.map((e: Error) => e.message)
														.join(', ')}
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
									<h2 className="text-lg mb-2">{t('Choose answers to this question')}</h2>

									{field.state.value.map((_, i) => {
										return (
											<form.Field key={`Field-${i}`} name={`answers[${i}].title`}>
												{(subField) => {
													return (
														<div className="flex items-end mb-6 gap-2">
															<Label className="grow flex flex-col justify-stretch gap-2 items-stretch">
																<div>{t('Answer no {{i}}', { i: i + 1 })}</div>

																<div className="flex grow items-center gap-4">
																	<Input
																		value={subField.state.value}
																		onChange={(e) =>
																			subField.handleChange(e.target.value)
																		}
																	/>
																	<Button
																		variant="destructive"
																		type="button"
																		disabled={field.state.value.length < 3}
																		className={
																			field.state.value.length < 3 &&
																			'cursor-not-allowed'
																		}
																		onClick={() => {
																			field.removeValue(i);
																		}}
																	>
																		<XIcon />
																		{t('Remove answer')}
																	</Button>
																</div>

																{!subField.state.meta.isValid &&
																	(subField.state.meta.isTouched ||
																		form.state.isSubmitted) && (
																		<Alert variant="destructive" layout="inline">
																			<AlertTitle>
																				{subField.state.meta.errors
																					.map((e: Error) => e.message)
																					.join(', ')}
																			</AlertTitle>
																		</Alert>
																	)}
															</Label>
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
										<Plus /> {t('Add new answer')}
									</Button>
								</div>
							</div>
						);
					}}
				</form.Field>

				{scoringType === 'weighted' && (
					<form.Field
						name="points"
						children={(field) => (
							<Label className="flex flex-col gap-2 items-start" htmlFor={field.name}>
								{t('Points for this question')}
								<Input
									id={field.name}
									name={field.name}
									type="number"
									min={1}
									value={field.state.value}
									onBlur={field.handleBlur}
									onChange={(e) => field.handleChange(Number(e.target.value))}
									className="w-28"
								/>
							</Label>
						)}
					/>
				)}

				<form.Field
					name="goodAnswer"
					children={(field) => (
						<>
							<Label className="flex flex-col gap-2 items-start" htmlFor={field.name}>
								{t('Correct answer')}

								<RadioGroup
									name={field.name}
									value={String(field.state.value)}
									onValueChange={(value: string) => field.handleChange(Number(value))}
								>
									{answers.map((answer, index) => {
										return (
											<div key={`Answer-${index}`} className="flex items-center gap-3">
												<RadioGroupItem value={String(index)} id={`answer-${index}`} />
												<Label htmlFor={`answer-${index}`}>
													{t('Answer no {{i}}:', { i: index + 1 })}{' '}
													{answer.title ? (
														<span className="font-bold">{answer.title}</span>
													) : (
														<span className="italic">{t('Not specified')} </span>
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
						return [state.canSubmit, state.isSubmitted, state.isSubmitting];
					}}
					children={([canSubmit, isSubmitted, isSubmitting]) => (
						<div className="flex justify-end-safe mt-8">
							<Button type="submit" disabled={(!canSubmit && isSubmitted) || isPending}>
								{isSubmitting || isPending ? <Spinner /> : <SendIcon />}{' '}
								{t('Save question')}
							</Button>
						</div>
					)}
				/>
			</div>
		</form>
	);
}
