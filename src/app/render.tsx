import * as Sentry from '@sentry/react';
import { ReactNode, StrictMode } from 'react';
import ReactDOM from 'react-dom/client';
import { Provider } from 'react-supabase';

import TwitchProvider from '~context/twitch';

import supabase from '../supabase';

const render = (node: ReactNode) => {
	const app = document.getElementById('app');

	return ReactDOM.createRoot(app).render(
		<StrictMode>
			<Sentry.ErrorBoundary>
				<Provider value={supabase}>
					<TwitchProvider>{node}</TwitchProvider>
				</Provider>
			</Sentry.ErrorBoundary>
		</StrictMode>,
	);
};

export default render;
