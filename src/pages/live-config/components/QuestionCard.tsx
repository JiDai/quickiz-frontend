import { useTranslation } from 'react-i18next';

import { CheckCircleIcon } from 'lucide-react';

import { getAnswerShares } from '~/lib/answerStats';

import { getAnswers } from '../types';
import type { Question } from '../types';

export function QuestionCard({
	question,
	index,
	revealAnswer = false,
	answerCounts,
}: {
	question: Question;
	index: number;
	revealAnswer?: boolean;
	// Viewers per answer: when set, each answer shows its count and percentage.
	answerCounts?: number[];
}) {
	const { t } = useTranslation();
	const answers = getAnswers(question);
	const shares = answerCounts ? getAnswerShares(answerCounts) : null;
	const total = answerCounts?.reduce((sum, c) => sum + c, 0) ?? 0;

	return (
		<div className="rounded-lg border bg-card p-4 space-y-3">
			<p className="font-semibold text-sm">
				<span className="text-muted-foreground mr-2">Q{index + 1}.</span>
				{question.title}
			</p>
			<div className="grid grid-cols-2 gap-2">
				{answers.map((answer, i) => {
					const isGood = revealAnswer && i === question.good_answer;
					const share = shares?.[i];
					return (
						<div
							key={i}
							className={`relative overflow-hidden flex items-center gap-2 rounded px-3 py-2 text-sm border ${
								isGood
									? 'border-green-500 bg-green-500/10 text-green-600 font-semibold'
									: 'border-border bg-muted/30'
							}`}
						>
							{share && (
								<div
									className={`absolute inset-y-0 left-0 transition-[width] duration-500 ${
										isGood ? 'bg-green-500/15' : 'bg-foreground/5'
									}`}
									style={{ width: `${share.percent}%` }}
								/>
							)}
							{isGood && <CheckCircleIcon size={14} className="relative shrink-0" />}
							<span className="relative grow">{answer}</span>
							{share && (
								<span className="relative shrink-0 text-xs tabular-nums">
									<span className="font-semibold">{share.percent}%</span>
									<span className="text-muted-foreground"> · {share.count}</span>
								</span>
							)}
						</div>
					);
				})}
			</div>
			{answerCounts && (
				<p className="text-xs text-muted-foreground">{t('answersCount', { count: total })}</p>
			)}
		</div>
	);
}
