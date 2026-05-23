import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { useQuery } from '@tanstack/react-query';
import { ChevronRightIcon } from 'lucide-react';

import { Spinner } from '~/components/ui/spinner';
import backend from '~/lib/backend';

import type { Quiz } from './types';

export function QuizSelect() {
	const { t } = useTranslation();
	const navigate = useNavigate();

	const { data: quizzes, isLoading } = useQuery<Quiz[]>({
		queryKey: ['quizzes'],
		queryFn: () => backend.get('/api/quiz').then((res) => res.data),
	});

	return (
		<div className="space-y-3">
			<h1 className="text-lg font-bold">🎮 {t('Live Control')}</h1>
			<p className="text-sm text-muted-foreground">{t('Select a quiz to start')}</p>

			{isLoading && (
				<div className="flex justify-center py-8">
					<Spinner className="size-6" />
				</div>
			)}

			{quizzes?.length === 0 && (
				<p className="text-sm text-muted-foreground text-center py-8">
					{t('No quiz available')}
				</p>
			)}

			<div className="space-y-2">
				{quizzes?.map((quiz) => (
					<button
						key={quiz.id}
						onClick={() => navigate(`/quiz/${quiz.id}`)}
						className={`w-full text-left rounded-lg border px-4 py-3 hover:bg-accent transition-colors flex items-center justify-between group ${
							quiz.state !== 'idle' ? 'border-green-500 bg-green-500/5' : 'bg-card'
						}`}
					>
						<div>
							<div className="flex items-center gap-2">
								<p className="font-medium text-sm">{quiz.title}</p>
								{quiz.state !== 'idle' && (
									<span className="inline-flex items-center gap-1 text-xs font-medium text-green-600 bg-green-500/10 border border-green-500/30 rounded-full px-2 py-0.5">
										<span className="size-1.5 rounded-full bg-green-500 animate-pulse" />
										{t('Live')}
									</span>
								)}
							</div>
							<p className="text-xs text-muted-foreground">
								{quiz.questions.length} {t('questions')}
							</p>
						</div>
						<ChevronRightIcon
							size={16}
							className="text-muted-foreground group-hover:text-foreground transition-colors"
						/>
					</button>
				))}
			</div>
		</div>
	);
}
