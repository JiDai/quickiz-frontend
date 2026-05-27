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
	timer_duration: number;
	questions: Question[];
};

export function getAnswers(q: Question): string[] {
	return [q.answer1, q.answer2, q.answer3, q.answer4].filter(Boolean) as string[];
}

/**
 * Given a quiz that is in an active (non-idle) state, return the live-config
 * route the streamer should be on. Used for crash recovery.
 *
 * Returns null when the state maps to the quiz-ready page itself ('/quiz/:id').
 */
export function getActiveRoute(quiz: Quiz): string | null {
	switch (quiz.state) {
		case 'question': {
			const running = quiz.questions.find((q) => q.state === 'running');
			return running ? `/quiz/${quiz.id}/question/${running.id}` : null;
		}
		case 'answer_reveal': {
			const lastFinished = [...quiz.questions].filter((q) => q.state === 'finished').at(-1);
			return lastFinished ? `/quiz/${quiz.id}/question/${lastFinished.id}/reveal` : null;
		}
		case 'leaderboard':
			return `/quiz/${quiz.id}/leaderboard`;
		default:
			return null;
	}
}
