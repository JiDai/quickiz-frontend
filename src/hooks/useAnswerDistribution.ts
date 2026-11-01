import { useQuery } from '@tanstack/react-query';

import supabase from '../supabase';

/**
 * Number of viewers per answer (index = answer index) for a finished question.
 * Head-only count queries: no row is transferred, no 1000-row limit.
 */
export function useAnswerDistribution(questionId: string | undefined, nbAnswers: number) {
	return useQuery<number[]>({
		queryKey: ['answer-distribution', questionId, nbAnswers],
		enabled: !!questionId && nbAnswers > 0,
		queryFn: () =>
			Promise.all(
				Array.from({ length: nbAnswers }, async (_, answer) => {
					const { count, error } = await supabase
						.from('viewer_answer')
						.select('question_id', { count: 'exact', head: true })
						.eq('question_id', questionId)
						.eq('answer', answer);
					if (error) {
						throw error;
					}
					return count ?? 0;
				}),
			),
	});
}
