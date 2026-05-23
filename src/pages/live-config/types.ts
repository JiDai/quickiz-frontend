export type ScoringType = 'correct_count' | 'time_bonus' | 'weighted';

export type Question = {
	id: string;
	title: string;
	answer1: string;
	answer2: string;
	answer3: string | null;
	answer4: string | null;
	good_answer: number; // 0-indexed
	state: 'running' | 'finished' | 'idle';
	position: number;
	points: number;
	started_at: string | null;
	timer_duration: number | null;
};

export type QuizState = 'idle' | 'running' | 'question' | 'answer_reveal' | 'leaderboard';

export type Quiz = {
	id: string;
	title: string;
	description: string;
	state: QuizState;
	scoring_type: ScoringType;
	questions: Question[];
};

export const TIMER_OPTIONS = [15, 30, 60];

export function getAnswers(q: Question): string[] {
	return [q.answer1, q.answer2, q.answer3, q.answer4].filter(Boolean) as string[];
}
