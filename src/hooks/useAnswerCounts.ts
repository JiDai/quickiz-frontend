import { useEffect, useRef, useState } from 'react';

import supabase from '../supabase';

// viewer_answer is not published on Realtime (it holds viewer ids and names):
// the counts are polled instead.
const POLL_INTERVAL_MS = 2000;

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
		const timer = setInterval(() => fetchCounts(questionIds), POLL_INTERVAL_MS);

		return () => {
			clearInterval(timer);
		};
	}, [questionIdsKey]);

	return {
		counts,
		refetch: () => fetchCounts(questionIdsRef.current),
	};
}
