import { CheckCircleIcon } from 'lucide-react';

import { getAnswers } from '../types';
import type { Question } from '../types';

export function QuestionCard({
	question,
	index,
	revealAnswer = false,
}: {
	question: Question;
	index: number;
	revealAnswer?: boolean;
}) {
	const answers = getAnswers(question);

	return (
		<div className="rounded-lg border bg-card p-4 space-y-3">
			<p className="font-semibold text-sm">
				<span className="text-muted-foreground mr-2">Q{index + 1}.</span>
				{question.title}
			</p>
			<div className="grid grid-cols-2 gap-2">
				{answers.map((answer, i) => {
					const isGood = revealAnswer && i === question.good_answer;
					return (
						<div
							key={i}
							className={`flex items-center gap-2 rounded px-3 py-2 text-sm border ${
								isGood
									? 'border-green-500 bg-green-500/10 text-green-600 font-semibold'
									: 'border-border bg-muted/30'
							}`}
						>
							{isGood && <CheckCircleIcon size={14} className="shrink-0" />}
							<span>{answer}</span>
						</div>
					);
				})}
			</div>
		</div>
	);
}
