import { browser } from '$app/environment';
export const lang: { value: 'pt' | 'en' | null } = $state({ value: null });

const userLanguage =
	(navigator.languages && navigator.languages[0]) || // Best modern approach
	navigator.language; // Standard fallback

let langLocalStorage = $state();
if (browser) {
	const getLsLang = localStorage.getItem('lang');
	if (getLsLang) {
		langLocalStorage = getLsLang;
	}
}

export function checkLang() {
	if (langLocalStorage === 'pt' || langLocalStorage === 'en') {
		lang.value = langLocalStorage;
	} else if (userLanguage === 'pt' || userLanguage === 'pt-BR' || userLanguage === 'pt-PT') {
		lang.value = 'pt';
		saveLang(lang.value);
	} else {
		lang.value = 'en';
		saveLang(lang.value);
	}
}

export function saveLang(_lang: 'pt' | 'en') {
	lang.value = _lang;
	localStorage.setItem('lang', _lang);
	langLocalStorage = localStorage.getItem('lang');
	checkLang();
}
