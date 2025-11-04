import { PropsWithChildren, ReactNode } from 'react';

import { ClassValue } from 'clsx';

import { cn } from '~/lib/utils';

type H1Props = PropsWithChildren<{
	className?: ClassValue;
	children: ReactNode;
}>;

function H1({ className = '', children }: H1Props) {
	return (
		<h1
			className={cn(
				'scroll-m-20 text-2xl font-extrabold tracking-tight text-balance flex items-center gap-2 justify-between mb-4',
				className,
			)}
		>
			{children}
		</h1>
	);
}

export { H1 };
