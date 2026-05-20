window.Twitch = {
	ext: {
		onAuthorized: (cb) => {
			cb({
				token: 'dev-token',
				helixToken: '',
				clientId: 'mock-client-id',
				channelId: 'dev-channel',
				userId: 'mock-viewer-id',
			});
		},
		configuration: {
			onChanged: (cb) => cb(),
			global: { version: '1', content: '' },
			developer: { version: '1', content: '' },
			broadcaster: { version: '1', content: '' },
		},
		viewer: {
			isLinked: true,
			id: 'mock-viewer-id',
			onChanged: (cb) => cb(),
		},
		actions: {
			requestIdShare: () => {},
			onFollow: (cb) => cb(false),
		},
	},
};
