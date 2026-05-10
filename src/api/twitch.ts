import axios, { AxiosRequestConfig } from 'axios';

const client = axios.create({
	baseURL: 'https://api.twitch.tv/helix',
});

const setAuthorization = (helixToken: string, clientId: string) => {
	client.defaults.headers.common['Authorization'] = `Extension ${helixToken}`;
	client.defaults.headers.common['client-id'] = clientId;
};

interface UsersFollowsRequest {
	toId: string;
	fromId: string;
	options?: AxiosRequestConfig;
}

const getUsersFollows = async (request: UsersFollowsRequest) => {
	const { data } = await client.get('users/follows', {
		...request.options,
		params: {
			to_id: request.toId,
			from_id: request.fromId,
		},
	});

	return data;
};

interface TwitchUser {
	id: string;
	login: string;
	display_name: string;
}

const getUser = async (id: string): Promise<TwitchUser> => {
	const { data } = await client.get('users', { params: { id } });
	return data.data[0];
};

export { setAuthorization, getUsersFollows, getUser };
