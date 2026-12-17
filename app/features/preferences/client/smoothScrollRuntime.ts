import 'client-only';

import { PUBLIC_RUNTIME_CONFIG } from '@/infrastructure/environment/publicRuntimeConfig';

interface ISmoothScroll {
	destroy?: () => void;
	enable?: () => void;
}

export const SMOOTH_SCROLL_SCRIPT_URL = `${PUBLIC_RUNTIME_CONFIG.cdnUrl}/SmoothScroll.min.js`;

// The inline appearance bootstrap serializes this function without browser transpilation.
export function setSmoothScrollEnabled(isEnabled: boolean, scriptUrl: string) {
	const browser = globalThis as typeof globalThis & {
		SmoothScroll?: ISmoothScroll;
	};
	const existingScript = document.querySelector<HTMLScriptElement>(
		'script[data-smooth-scroll-managed]'
	);
	if (existingScript !== null) {
		existingScript.dataset['smoothScrollManaged'] = String(isEnabled);
	}

	const apply = (shouldEnable: boolean) => {
		const smoothScroll = browser.SmoothScroll;
		if (!smoothScroll) {
			return false;
		}
		const { destroy, enable } = smoothScroll;
		if (shouldEnable && typeof enable === 'function') {
			enable.call(smoothScroll);
		} else if (typeof destroy === 'function') {
			destroy.call(smoothScroll);
		}
		return typeof enable === 'function';
	};

	if (apply(isEnabled) || !isEnabled || existingScript !== null) {
		return;
	}

	const script = document.createElement('script');
	script.async = true;
	script.dataset['smoothScrollManaged'] = 'true';
	script.src = scriptUrl;
	script.addEventListener(
		'load',
		() => {
			if (!apply(script.dataset['smoothScrollManaged'] === 'true')) {
				script.remove();
			}
		},
		{ once: true }
	);
	script.addEventListener(
		'error',
		() => {
			script.remove();
		},
		{ once: true }
	);
	document.head.append(script);
}
