import '~/instrument';

import { HashRouter, Route, Routes } from 'react-router';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import render from '~app/render';

import '~/i18n/lang';
import '~/styles/globals.css';

import { AnswerReveal } from './answer-reveal';
import { Leaderboard } from './leaderboard';
import { QuestionActive } from './question-active';
import { QuizReady } from './quiz-ready';
import { QuizSelect } from './quiz-select';

const queryClient = new QueryClient();

render(
	<QueryClientProvider client={queryClient}>
		<HashRouter>
			<div className="min-h-screen bg-background text-foreground p-4">
				<Routes>
					<Route path="/" element={<QuizSelect />} />
					<Route path="/quiz/:quizId" element={<QuizReady />} />
					<Route path="/quiz/:quizId/question/:questionId" element={<QuestionActive />} />
					<Route path="/quiz/:quizId/question/:questionId/reveal" element={<AnswerReveal />} />
					<Route path="/quiz/:quizId/leaderboard" element={<Leaderboard />} />
				</Routes>
			</div>
		</HashRouter>
		<Toaster position="bottom-center" richColors />
	</QueryClientProvider>,
);
