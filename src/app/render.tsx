import React from 'react';
import ReactDOM from 'react-dom/client';
import { Provider } from 'react-supabase';
import { createClient } from '@supabase/supabase-js';

import TwitchProvider from '~context/twitch';

import MuiProvider from './styles/mui';
import supabase from '../supabase';

const render = (node: React.ReactNode) => {
	const app = document.getElementById('app');

	return ReactDOM.createRoot(app).render(
		<React.StrictMode>
			<MuiProvider>
				<Provider value={supabase}>
					<TwitchProvider>{node}</TwitchProvider>
				</Provider>
			</MuiProvider>
		</React.StrictMode>,
	);
};

export default render;
