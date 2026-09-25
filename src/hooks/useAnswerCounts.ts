import { useEffect, useRef, useState } from 'react';

import supabase from '../supabase';

const REALTIME_IN_FILTER_MAX = 100;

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

		// Filtered server-side so only this quiz's answers reach the client.
		// Realtime `in` filters accept at most 100 values: one listener per chunk.
		const channel = supabase.channel(`answer-counts-${questionIds[0]}`);
		for (let i = 0; i < questionIds.length; i += REALTIME_IN_FILTER_MAX) {
			const chunk = questionIds.slice(i, i + REALTIME_IN_FILTER_MAX);
			channel.on(
				'postgres_changes',
				{
					event: 'INSERT',
					schema: 'public',
					table: 'viewer_answer',
					filter: `question_id=in.(${chunk.join(',')})`,
				},
				(payload) => {
					const qId = payload.new.question_id;
					setCounts((prev) => ({ ...prev, [qId]: (prev[qId] ?? 0) + 1 }));
				},
			);
		}
		channel.subscribe();

		return () => {
			channel.unsubscribe();
		};
	}, [questionIdsKey]);

	return {
		counts,
		refetch: () => fetchCounts(questionIdsRef.current),
	};
}
