import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { useForm } from '@tanstack/react-form';
import { useMutation } from '@tanstack/react-query';
import { SendIcon } from 'lucide-react';
import { toast } from 'sonner';
import {
	CreateQuizRequestSchema,
	QuizSchema,
	ScoringType,
	createQuizRequestSchema,
} from '~pages/config/schemas/quiz-schema';

import AppLayout from '~/components/AppLayout';
import { H1 } from '~/components/typography/H1';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Spinner } from '~/components/ui/spinner';
import { Textarea } from '~/components/ui/textarea';
import backend from '~/lib/backend';
import { useStreamer } from '~/hooks/useStreamer';
import { ScoringTypeSelector } from '~/pages/config/components/ScoringTypeSelector';

export function NewQuiz() {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const { is_premium } = useStreamer();
	const { mutate: createQuiz, isPending: createIsPending } = useMutation<
		unknown,
		Error,
		CreateQuizRequestSchema
	>({
		mutationFn: async (data) => {
			const { data: res } = await backend.post('/api/quiz', data);
			return res;
		},
		onSuccess: (data: QuizSchema) => {
			toast.success(t('Quiz has been created !'));
			navigate(`/quiz/${data.id}`);
		},
		onError: (error) => {
			console.error(error);
			toast.error(t('Unable to create quiz.'));
		},
	});

	const form = useForm({
		defaultValues: {
			title: '',
			description: '',
			scoring_type: 'correct_count' as ScoringType,
			timer_duration: 30,
		},
		validators: {
			onMount: createQuizRequestSchema,
		},
		onSubmit: async ({ value }) => {
			createQuiz(value);
		},
	});

	return (
		<AppLayout>
			<H1>{t('Create New Quiz')}</H1>

			<form
				onSubmit={(e) => {
					e.preventDefault();
					e.stopPropagation();
					form.handleSubmit();
				}}
				className="space-y-6"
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
								/>
							</>
						)}
					/>
				</div>

				<form.Subscribe
					selector={(state) => [state.canSubmit, state.isSubmitting, state.isFormValid]}
					children={([canSubmit, isSubmitting]) => (
						<Button type="submit" disabled={!canSubmit || createIsPending}>
							{isSubmitting || createIsPending ? <Spinner /> : <SendIcon />} {t('Submit')}
						</Button>
					)}
				/>
			</form>
		</AppLayout>
	);
}
