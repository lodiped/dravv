// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		// interface Error {}
		// interface Locals {}
		// interface PageData {}
		interface PageState {
			applicationIndex?: number | null;
			mockupIndex?: number | null;
		}
		// interface Platform {}
	}
}

import 'unplugin-icons/types/svelte';

export {};
