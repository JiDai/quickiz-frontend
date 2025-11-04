import { t } from 'i18next';
import { z } from 'zod';

const questionRawSchema = {
	id: z.string(),
	title: z.string().nonempty(t('Question title is required')),
	answers: z.array(
		z.object({
			title: z.string().nonempty(t('Answer title is required')),
		}),
	),
	goodAnswer: z.number().min(0),
	quizId: z.string(),
};
const questionSchema = z.object(questionRawSchema);
export type QuestionSchema = z.infer<typeof questionSchema>;

export const createQuestionRequestSchema = z.object({
	title: z.string().min(1),
	answers: z.array(
		z.object({
			title: z.string().nonempty(),
		}),
	),
	goodAnswer: z.number(),
	quizId: z.string(),
});
export type CreateQuestionRequestSchema = z.infer<typeof createQuestionRequestSchema>;

export const createQuestionResponseSchema = z.object({
	id: z.string(),
	title: z.string().min(1),
});
export type CreateQuestionResponseSchema = z.infer<typeof createQuestionResponseSchema>;

export const updateQuestionRequestSchema = z.object({
	title: z.string().nonempty(),
	answers: z.array(
		z.object({
			title: z.string().nonempty(),
		}),
	),
	goodAnswer: z.number(),
});
export type UpdateQuestionRequestSchema = z.infer<typeof updateQuestionRequestSchema>;
