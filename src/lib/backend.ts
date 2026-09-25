import axios, { InternalAxiosRequestConfig } from 'axios';

import { syncServerClock } from './serverClock';

const backend = axios.create({
	baseURL: import.meta.env.VITE_API_URL,
});

const sentAtByConfig = new WeakMap<InternalAxiosRequestConfig, number>();

backend.interceptors.request.use((config) => {
	sentAtByConfig.set(config, Date.now());
	return config;
});

// Any response carrying `serverNow` refreshes the server clock offset.
backend.interceptors.response.use((response) => {
	const sentAt = sentAtByConfig.get(response.config);
	if (sentAt !== undefined && typeof response.data?.serverNow === 'string') {
		syncServerClock(response.data.serverNow, sentAt);
	}
	return response;
});

export const setBackendToken = (token: string) => {
	backend.defaults.headers.common['Authorization'] = `Bearer ${token}`;
};

export default backend;
