import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';

import { useForm } from '@tanstack/react-form';
import { useMutation, useQuery } from '@tanstack/react-query';
import { InfoIcon, TerminalIcon } from 'lucide-react';
import { z } from 'zod';
import AppLayout from '~/components/AppLayout';
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Textarea } from '~/components/ui/textarea';
import backend from '~/lib/backend';

const quizSchema = z.object({
	title: z.string().min(1),
	description: z.string(),
});
type QuizSchema = z.infer<typeof quizSchema>;

export function NewQuiz() {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const [confirmAlert, setConfirmAlert] = useState(null);
	const [createdId, setCreatedId] = useState(null);

	const { mutate: createQuiz, isPending } = useMutation<unknown, Error, QuizSchema>({
		mutationFn: async (data) => {
			const { data: res } = await backend.post('/api/quiz', data);
			return res;
		},
		onSuccess: (data) => {
			setConfirmAlert(true);
			setCreatedId(data.id);
			console.log(`data: `, data);
		},
		onError: (error) => {
			console.log(error);
		},
	});

	const form = useForm({
		defaultValues: {
			title: '',
			description: '',
		},
		validators: {
			onChange: quizSchema,
		},
		onSubmit: async ({ value }) => {
			// Do something with form data
			createQuiz(value);
		},
	});

	return (
		<AppLayout>
			{confirmAlert && (
				<Alert variant="info" className="mb-8">
					<InfoIcon />
					<AlertTitle>
						{t('Quiz has been created !')}
						<Link
							to={`/new-quiz-question?quizId=${createdId}`}
							className="underline ml-4"
							onClick={() => setConfirmAlert(false)}
						>
							{t('Ready to create questions ?')}
						</Link>
					</AlertTitle>
				</Alert>
			)}

			<h1 className="text-2xl font-bold mb-6">{t('Create New Quiz')}</h1>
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

				<form.Subscribe
					selector={(state) => [state.canSubmit, state.isSubmitting]}
					children={([canSubmit, isSubmitting]) => (
						<>
							<Button type="submit" disabled={!canSubmit || isPending}>
								{isSubmitting || isPending ? t('Submitting...') : t('Submit')}
							</Button>
						</>
					)}
				/>
			</form>
		</AppLayout>
	);
}
