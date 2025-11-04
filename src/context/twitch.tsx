import { PropsWithChildren, createContext, useContext, useEffect, useState } from 'react';

import { setAuthorization } from '~api/twitch';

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
}

const twitchContext = createContext<TwitchContext>(null as any);

const TwitchProvider = (props: PropsWithChildren) => {
	const [authorized, setAuthorized] = useState<Twitch.ext.Authorized | null>(null);

	const [configuration, setConfiguration] = useState<Configuration | null>(null);

	useEffect(() => {
		Twitch.ext.onAuthorized((_authorized) => {
			setAuthorization(_authorized.helixToken, _authorized.clientId);
			setAuthorized(_authorized);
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
