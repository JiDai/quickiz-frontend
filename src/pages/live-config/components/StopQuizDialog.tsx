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

export function StopQuizDialog({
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
					<AlertDialogTitle>{t('Stop the quiz?')}</AlertDialogTitle>
					<AlertDialogDescription>
						{t('All questions will be reset and viewers will see the waiting screen.')}
					</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel>{t('Cancel')}</AlertDialogCancel>
					<AlertDialogAction onClick={onConfirm}>{t('Stop')}</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
