import { defineConfig, loadEnv } from 'vite';

import mkcert from 'vite-plugin-mkcert';
import react from '@vitejs/plugin-react';
import tsconfigPaths from 'vite-tsconfig-paths';
import zipPack from 'vite-plugin-zip-pack';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

const cwd = process.cwd();

export default defineConfig(({ mode }) => {
	const env = loadEnv(mode, cwd, '');

	const twitchMockPlugin =
		env.TWITCH_MOCK === 'true'
			? {
					name: 'twitch-mock-dev',
					transformIndexHtml: {
						order: /** @type {'pre'} */ ('pre'),
						handler(html) {
							return html.replace(
								'<script src="https://extension-files.twitch.tv/helper/v1/twitch-ext.min.js"></script>',
								'<script src="/twitch-ext-mock.js"></script>',
							);
						},
					},
				}
			: null;

	return {
		publicDir: path.join(cwd, 'public'),
		server: {
			port: 8080,
			strictPort: true,
		},
		plugins: [
			mkcert(),
			twitchMockPlugin,
			tailwindcss(),
			tsconfigPaths({
				root: cwd,
			}),
			zipPack({
				inDir: path.join(cwd, 'dist'),
				outDir: path.join(cwd, 'dist'),
			}),
		],
	};
});
