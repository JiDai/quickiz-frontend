import { z } from 'zod';

export const scoringTypeSchema = z.enum(['correct_count', 'time_bonus', 'weighted']);
export type ScoringType = z.infer<typeof scoringTypeSchema>;

export const quizSchema = z.object({
	id: z.string(),
	title: z.string().min(1),
	description: z.string(),
	state: z.string().nullable(),
	scoring_type: scoringTypeSchema.default('correct_count'),
	timer_duration: z.number().int().min(1).default(30),
	questions: z.array(
		z.object({
			id: z.string(),
			title: z.string().min(1),
			answer1: z.string(),
			answer2: z.string(),
			answer3: z.string(),
			answer4: z.string(),
			good_answer: z.number(),
			points: z.number().default(1),
		}),
	),
});
export type QuizSchema = z.infer<typeof quizSchema>;

export const createQuizRequestSchema = z.object({
	title: z.string().min(1),
	description: z.string(),
	scoring_type: scoringTypeSchema,
	timer_duration: z.number().int().min(1),
});
export type CreateQuizRequestSchema = z.infer<typeof createQuizRequestSchema>;

export const updateQuizRequestSchema = z.object({
	title: z.string().min(1),
	description: z.string(),
	scoring_type: scoringTypeSchema,
	timer_duration: z.number().int().min(1),
});
export type UpdateQuizRequestSchema = z.infer<typeof updateQuizRequestSchema>;
