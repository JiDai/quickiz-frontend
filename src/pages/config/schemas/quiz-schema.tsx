import { z } from 'zod';

export const quizSchema = z.object({
	id: z.string(),
	title: z.string().min(1),
	description: z.string(),
	active: z.boolean().nullable(),
	questions: z.array(
		z.object({
			id: z.string(),
			title: z.string().min(1),
			answer1: z.string(),
			answer2: z.string(),
			answer3: z.string(),
			answer4: z.string(),
			good_answer: z.number(),
		}),
	),
});
export type QuizSchema = z.infer<typeof quizSchema>;

export const createQuizRequestSchema = z.object({
	title: z.string().min(1),
	description: z.string(),
});
export type CreateQuizRequestSchema = z.infer<typeof createQuizRequestSchema>;

export const updateQuizRequestSchema = z.object({
	title: z.string().min(1),
	description: z.string(),
});
export type UpdateQuizRequestSchema = z.infer<typeof updateQuizRequestSchema>;
