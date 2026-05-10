import { PropsWithChildren, createContext, useContext, useEffect, useState } from 'react';

import { getUser, setAuthorization } from '~/api/twitch';
import { setBackendToken } from '~/lib/backend';

interface Configuration {
	global: {
		version: string;
		content: string;
	};
	developer: {
		version: string;
		content: string;
	};
	broadcaster: {
		version: string;
		content: string;
	};
}

interface TwitchContext {
	authorized: Twitch.ext.Authorized | null;
	configuration: Configuration | null;
	channelName: string | null;
	channelLogin: string | null;
}

const twitchContext = createContext<TwitchContext>(null as any);

const TwitchProvider = (props: PropsWithChildren) => {
	const [authorized, setAuthorized] = useState<Twitch.ext.Authorized | null>(null);
	const [channelName, setChannelName] = useState<string | null>(null);
	const [channelLogin, setChannelLogin] = useState<string | null>(null);
	const [configuration, setConfiguration] = useState<Configuration | null>(null);

	useEffect(() => {
		Twitch.ext.onAuthorized((_authorized) => {
			setAuthorization(_authorized.helixToken, _authorized.clientId);
			setBackendToken(_authorized.token);
			setAuthorized(_authorized);
			getUser(_authorized.channelId).then((user) => {
				setChannelName(user.display_name);
				setChannelLogin(user.login);
			});
		});

		Twitch.ext.configuration.onChanged(() => {
			setConfiguration({
				global: Twitch.ext.configuration.global,
				developer: Twitch.ext.configuration.developer,
				broadcaster: Twitch.ext.configuration.broadcaster,
			});
		});
	}, []);

	const context: TwitchContext = {
		authorized,
		configuration,
		channelName,
		channelLogin,
	};

	if (!authorized) {
		return <div>Loading</div>;
	}

	return <twitchContext.Provider value={context}>{props.children}</twitchContext.Provider>;
};

const useTwitch = () => {
	const context = useContext(twitchContext);

	if (!context) {
		throw new Error('useTwitch must be used within a TwitchProvider');
	}

	return context;
};

export type { TwitchContext };

export { useTwitch };

export default TwitchProvider;
