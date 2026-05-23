import { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
	AlertDialogTrigger,
} from '~/components/ui/alert-dialog';

export function ResetScoresDialog({
	onConfirm,
	children,
}: {
	onConfirm: () => void;
	children: ReactNode;
}) {
	const { t } = useTranslation();

	return (
		<AlertDialog>
			<AlertDialogTrigger asChild>{children}</AlertDialogTrigger>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>{t('Reset scores?')}</AlertDialogTitle>
					<AlertDialogDescription>
						{t(
							'This will permanently delete all viewer answers for this quiz. This action cannot be undone.',
						)}
					</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel>{t('Cancel')}</AlertDialogCancel>
					<AlertDialogAction onClick={onConfirm}>{t('Reset')}</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
