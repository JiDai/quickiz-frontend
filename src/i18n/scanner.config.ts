const fs = require('fs');
const path = require('path');

require('dotenv').config();

const _ = require('lodash');
const eol = require('eol');
const VirtualFile = require('vinyl');
const flattenObjectKeys = require('i18next-scanner/lib/flatten-object-keys').default;
const omitEmptyObject = require('i18next-scanner/lib/omit-empty-object').default;

function getFileJSON(resPath) {
	try {
		console.log(fs.realpathSync(path.join('src', 'i18n/locales', resPath)));
		return JSON.parse(
			fs
				.readFileSync(fs.realpathSync(path.join('src', 'i18n/locales', resPath)))
				.toString('utf-8'),
		);
	} catch (e) {
		console.error(e);
		return {};
	}
}

async function flush(done) {
	const { parser } = this;
	const { options } = parser;

	const resStore = parser.get({ sort: options.sort });
	const { jsonIndent } = options.resource;
	const lineEnding = String(options.resource.lineEnding).toLowerCase();

	for (const lng of Object.keys(resStore)) {
		const namespaces = resStore[lng];

		for (const ns of Object.keys(namespaces)) {
			let obj = namespaces[ns];

			const resPath = parser.formatResourceSavePath(lng, ns);

			let resContent = getFileJSON(resPath);

			if (options.removeUnusedKeys) {
				const namespaceKeys = flattenObjectKeys(obj);
				const resContentKeys = flattenObjectKeys(resContent);
				const unusedKeys = _.differenceWith(resContentKeys, namespaceKeys, _.isEqual);
				// oxlint-disable-next-line max-depth
				for (const key of unusedKeys) {
					_.unset(resContent, key);
				}
				resContent = omitEmptyObject(resContent);
			}

			obj = { ...obj, ...resContent };

			// Si langue différente de la langue par défaut (ex: 'en')
			if (lng !== options.defaultLng) {
				const allKeys = flattenObjectKeys(obj);
				// Pour chaque clé, si la traduction est absente ou placeholder, appelle la traduction
				for (const key of allKeys) {
					if (!_.has(resContent, key) || resContent[key] === '__STRING_NOT_TRANSLATED__') {
						const translatedValue = await translateText(options.defaultLng, lng, key);
						obj = _.set(obj, key, translatedValue);
					}
				}
			}

			// Sérialisation JSON avec indentation
			let text = `${JSON.stringify(obj, null, jsonIndent)}\n`;

			// Gestion des fins de ligne
			if (lineEnding === 'auto') {
				text = eol.auto(text);
			} else if (lineEnding === '\r\n' || lineEnding === 'crlf') {
				text = eol.crlf(text);
			} else if (lineEnding === '\n' || lineEnding === 'lf') {
				text = eol.lf(text);
			} else if (lineEnding === '\r' || lineEnding === 'cr') {
				text = eol.cr(text);
			} else {
				text = eol.lf(text);
			}

			// Push dans le flux de fichiers générés
			this.push(
				new VirtualFile({
					path: resPath,
					contents: Buffer.from(text),
				}),
			);
		}
	}

	done();
}

module.exports = {
	input: ['src/**/*.{js,jsx,ts,tsx}'],
	output: './src/i18n/locales',
	options: {
		debug: false,
		sort: true,
		plural: true,
		removeUnusedKeys: true,
		func: {
			list: ['t'],
			extensions: ['.js', '.jsx', '.ts', '.tsx'],
		},
		lngs: ['en', 'fr'],
		ns: ['translation'],
		defaultLng: 'en',
		defaultNs: 'translation',
		defaultValue: function (lng, ns, key) {
			if (lng === 'en') {
				// Return key as the default value for English language
				return key;
			}
			return '__STRING_NOT_TRANSLATED__';
		},
		fallbackLng: false,
		resource: {
			savePath: '{{lng}}/{{ns}}.json',
			jsonIndent: 2,
			lineEnding: '\n',
		},
		nsSeparator: false, // namespace separator
		keySeparator: '|',
		interpolation: {
			prefix: '{{',
			suffix: '}}',
		},
	},
	transform: function customTransform(file, enc, done) {
		const { parser } = this;
		const content = fs.readFileSync(file.path, enc);
		let count = 0;

		parser.parseFuncFromString(content, { list: ['i18next._', 'i18next.__'] }, (key, options) => {
			parser.set(
				key,
				Object.assign({}, options, {
					nsSeparator: false,
					keySeparator: false,
				}),
			);
			++count;
		});

		if (count > 0) {
			console.log(`i18next-scanner: count=${count}, file=${JSON.stringify(file.relative)}`);
		}

		done();
	},
	flush,
};

async function translateText(_inputLang: string, _outputLang: string, _text: string) {
	return '__STRING_NOT_TRANSLATED__';
}
