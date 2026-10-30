import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import translationEN from '~/i18n/locales/en/translation.json';
import translationFR from '~/i18n/locales/fr/translation.json';

const resources = {
	en: {
		translation: translationEN,
	},
	fr: {
		translation: translationFR,
	},
};

const fallbackLng = 'en';

// Twitch passes the viewer's Twitch UI language to the extension iframe as ?language=fr&locale=fr-FR.
// Fall back to the browser language (local dev, direct access), then to English.
const detectLanguage = () => {
	const params = new URLSearchParams(window.location.search);
	const candidates = [
		params.get('language'),
		params.get('locale'),
		...(navigator.languages ?? []),
		navigator.language,
	];

	for (const candidate of candidates) {
		const lng = candidate?.toLowerCase().split(/[-_]/)[0];
		if (lng && lng in resources) {
			return lng;
		}
	}

	return fallbackLng;
};

const lng = detectLanguage();
document.documentElement.lang = lng;

i18n
	.use(initReactI18next) // passes i18n down to react-i18next
	.init({
		resources,
		lng,
		fallbackLng,

		interpolation: {
			escapeValue: false, // react already safes from xss
		},
	});

export default i18n;
