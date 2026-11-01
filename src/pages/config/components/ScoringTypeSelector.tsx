import { useTranslation } from 'react-i18next';

import { LockIcon } from 'lucide-react';

import { Label } from '~/components/ui/label';
import { RadioGroup, RadioGroupItem } from '~/components/ui/radio-group';
import type { ScoringType } from '~/pages/config/schemas/quiz-schema';

type Option = {
	value: ScoringType;
	labelKey: string;
	descriptionKey: string;
	premium: boolean;
};

const OPTIONS: Option[] = [
	{
		value: 'correct_count',
		labelKey: 'scoring.correct_count.label',
		descriptionKey: 'scoring.correct_count.description',
		premium: false,
	},
	{
		value: 'time_bonus',
		labelKey: 'scoring.time_bonus.label',
		descriptionKey: 'scoring.time_bonus.description',
		premium: true,
	},
	{
		value: 'weighted',
		labelKey: 'scoring.weighted.label',
		descriptionKey: 'scoring.weighted.description',
		premium: true,
	},
];

type Props = {
	value: ScoringType;
	onChange: (v: ScoringType) => void;
	isPremium: boolean;
	disabled?: boolean;
};

export function ScoringTypeSelector({ value, onChange, isPremium, disabled }: Props) {
	const { t } = useTranslation();

	return (
		<div>
			<Label className="block mb-2">{t('Scoring type')}</Label>
			<RadioGroup
				value={value}
				onValueChange={(v) => onChange(v as ScoringType)}
				disabled={disabled}
				className="space-y-2"
			>
				{OPTIONS.map((opt) => {
					const locked = opt.premium && !isPremium;
					return (
						<div
							key={opt.value}
							className={`flex items-start gap-3 rounded-lg border px-3 py-2 ${locked ? 'opacity-50' : ''}`}
						>
							<RadioGroupItem
								value={opt.value}
								id={`scoring-${opt.value}`}
								disabled={locked || disabled}
								className="mt-0.5"
							/>
							<Label
								htmlFor={`scoring-${opt.value}`}
								className={`flex flex-col gap-0.5 items-start ${locked ? 'cursor-not-allowed' : 'cursor-pointer'}`}
							>
								<span className="flex items-center gap-1.5 font-medium">
									{t(opt.labelKey)}
									{locked && <LockIcon size={12} className="text-muted-foreground" />}
									{opt.premium && (
										<span className="text-xs font-normal text-amber-600 border border-amber-400 rounded px-1">
											Premium
										</span>
									)}
								</span>
								<span className="text-xs text-muted-foreground font-normal">
									{t(opt.descriptionKey)}
								</span>
							</Label>
						</div>
					);
				})}
			</RadioGroup>
			{/* Premium is granted by hand for now (no payment in the extension) */}
			{!isPremium && (
				<p className="mt-2 text-xs text-muted-foreground">{t('scoring.premium_hint')}</p>
			)}
		</div>
	);
}
