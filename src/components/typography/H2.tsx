import { PropsWithChildren, ReactNode } from 'react';

import { ClassValue } from 'clsx';

import { cn } from '~/lib/utils';

type H2Props = PropsWithChildren<{
	className?: ClassValue;
	children: ReactNode;
}>;

function H2({ className = '', children }: H2Props) {
	return (
		<h2
			className={cn(
				'scroll-m-20 text-xl font-bold tracking-tight text-balance flex items-center gap-2 justify-between mb-3',
				className,
			)}
		>
			{children}
		</h2>
	);
}

export { H2 };
