export type AnswerShare = { count: number; percent: number };

/** Turns per-answer counts into { count, percent } (rounded, 0 when nobody answered). */
export function getAnswerShares(counts: number[]): AnswerShare[] {
	const total = counts.reduce((sum, c) => sum + c, 0);
	return counts.map((count) => ({
		count,
		percent: total ? Math.round((count / total) * 100) : 0,
	}));
}
