import { defineConfig, loadEnv } from 'vite';

import mkcert from 'vite-plugin-mkcert';
import tsconfigPaths from 'vite-tsconfig-paths';
import zipPack from 'vite-plugin-zip-pack';
import tailwindcss from '@tailwindcss/vite';
import { sentryVitePlugin } from '@sentry/vite-plugin';
import path from 'node:path';
import { readFileSync } from 'node:fs';

const cwd = process.cwd();
// Read at config time so it reflects the bump done by scripts/build.js
const { version } = JSON.parse(readFileSync(path.join(cwd, 'package.json'), 'utf8'));

export default defineConfig(({ mode }) => {
	const env = loadEnv(mode, cwd, '');

	const twitchMockPlugin =
		env.TWITCH_MOCK === 'true'
			? {
					name: 'twitch-mock-dev',
					// Dev server only: the mock is inlined so it never lands in the extension zip
					apply: /** @type {'serve'} */ ('serve'),
					transformIndexHtml: {
						order: /** @type {'pre'} */ ('pre'),
						handler(html) {
							return html.replace(
								'<script src="https://extension-files.twitch.tv/helper/v1/twitch-ext.min.js"></script>',
								`<script>${readFileSync(path.join(cwd, 'dev/twitch-ext-mock.js'), 'utf8')}</script>`,
							);
						},
					},
				}
			: null;

	return {
		// Twitch serves extension files from a sub-path, so assets must use relative URLs
		base: './',
		// Twitch refuses unused files in the zip (guideline 2.8): nothing is copied as-is
		publicDir: false,
		build: {
			// Twitch requires human-readable JavaScript (guideline 2.5)
			minify: false,
			// Maps are uploaded to Sentry, then deleted so they never ship in the extension zip
			sourcemap: 'hidden',
			rollupOptions: {
				input: {
					config: path.join(cwd, 'config.html'),
					'live-config': path.join(cwd, 'live-config.html'),
					mobile: path.join(cwd, 'mobile.html'),
					'video-overlay': path.join(cwd, 'video-overlay.html'),
				},
			},
		},
		server: {
			port: 8080,
			strictPort: true,
			// Relays the backend through this https origin: Safari blocks calls from the
			// https extension iframes to http://localhost (mixed content), unlike Chrome/Firefox.
			// Use it with VITE_API_URL=https://localhost:8080.
			proxy: {
				'/api': 'http://localhost:3000',
			},
		},
		plugins: [
			mkcert(),
			twitchMockPlugin,
			tailwindcss(),
			tsconfigPaths({
				root: cwd,
			}),
			// Upload is skipped when SENTRY_AUTH_TOKEN is unset (e.g. in dev)
			sentryVitePlugin({
				org: 'quickiz',
				project: 'quickiz-frontend',
				url: 'https://de.sentry.io',
				authToken: env.SENTRY_AUTH_TOKEN,
				release: { name: `quickiz-frontend@${version}` },
				sourcemaps: {
					filesToDeleteAfterUpload: ['./dist/**/*.map'],
				},
			}),
			zipPack({
				inDir: path.join(cwd, 'dist'),
				outDir: path.join(cwd, 'dist'),
				outFileName: `quickiz-${version}.zip`,
			}),
		],
	};
});
