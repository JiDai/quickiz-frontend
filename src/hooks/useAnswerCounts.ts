import { useEffect, useRef, useState } from 'react';

import supabase from '../supabase';

type Result = {
	counts: Record<string, number>;
	refetch: () => void;
};

export function useAnswerCounts(questionIds: string[]): Result {
	const [counts, setCounts] = useState<Record<string, number>>({});
	const questionIdsKey = questionIds.join(',');

	const fetchCounts = async (ids: string[]) => {
		if (!ids.length) {
			return;
		}
		const { data } = await supabase
			.from('viewer_answer')
			.select('question_id')
			.in('question_id', ids);
		if (!data) {
			return;
		}
		const result: Record<string, number> = {};
		for (const row of data) {
			result[row.question_id] = (result[row.question_id] ?? 0) + 1;
		}
		setCounts(result);
	};

	const questionIdsRef = useRef(questionIds);
	questionIdsRef.current = questionIds;

	useEffect(() => {
		if (!questionIds.length) {
			return;
		}

		setCounts({});
		fetchCounts(questionIds);

		const channel = supabase
			.channel(`answer-counts-${questionIds[0]}`)
			.on(
				'postgres_changes',
				{ event: 'INSERT', schema: 'public', table: 'viewer_answer' },
				(payload) => {
					const qId = payload.new.question_id;
					if (questionIds.includes(qId)) {
						setCounts((prev) => ({ ...prev, [qId]: (prev[qId] ?? 0) + 1 }));
					}
				},
			)
			.subscribe();

		return () => {
			channel.unsubscribe();
		};
	}, [questionIdsKey]);

	return {
		counts,
		refetch: () => fetchCounts(questionIdsRef.current),
	};
}
