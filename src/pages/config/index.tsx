import { HashRouter, Route, Routes } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import render from '~app/render';
import { Home } from '~pages/config/home';
import { NewQuiz } from '~pages/config/new-quiz';
import { NewQuizQuestion } from '~pages/config/new-quiz-question';
import '~/i18n/lang';

import '~/styles/globals.css';

const queryClient = new QueryClient();

render(
	<QueryClientProvider client={queryClient}>
		<HashRouter>
			<Routes>
				<Route path="/" element={<Home />} />
				<Route path="/new-quiz" element={<NewQuiz />} />
				<Route path="/new-quiz-question" element={<NewQuizQuestion />} />
			</Routes>
		</HashRouter>
	</QueryClientProvider>,
);
