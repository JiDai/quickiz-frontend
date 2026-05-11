export function TimerRing({ timeLeft, total }: { timeLeft: number; total: number }) {
	const radius = 28;
	const circumference = 2 * Math.PI * radius;
	const progress = total > 0 ? timeLeft / total : 0;
	const strokeDashoffset = circumference * (1 - progress);
	const isUrgent = timeLeft <= 5;

	return (
		<div className="relative flex items-center justify-center w-20 h-20">
			<svg className="absolute -rotate-90" width="80" height="80">
				<circle cx="40" cy="40" r={radius} fill="none" stroke="#e5e7eb" strokeWidth="6" />
				<circle
					cx="40"
					cy="40"
					r={radius}
					fill="none"
					stroke={isUrgent ? '#ef4444' : '#6366f1'}
					strokeWidth="6"
					strokeDasharray={circumference}
					strokeDashoffset={strokeDashoffset}
					strokeLinecap="round"
					style={{ transition: 'stroke-dashoffset 0.9s linear' }}
				/>
			</svg>
			<span
				className={`text-2xl font-bold tabular-nums ${isUrgent ? 'text-red-500' : 'text-foreground'}`}
			>
				{timeLeft}
			</span>
		</div>
	);
}
