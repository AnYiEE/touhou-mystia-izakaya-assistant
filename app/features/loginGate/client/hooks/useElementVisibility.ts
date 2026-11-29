'use client';

import { type RefObject, useEffect, useState } from 'react';

export function useElementVisibility(
	elementRef: RefObject<HTMLElement | null>,
	isEnabled: boolean
) {
	const [isVisible, setIsVisible] = useState(false);

	useEffect(() => {
		const element = elementRef.current;
		if (element === null || !isEnabled) {
			setIsVisible(false);
			return;
		}

		const checkVisibility = () => {
			const rect = element.getBoundingClientRect();
			const visibleHeight = Math.max(
				0,
				Math.min(rect.bottom, globalThis.innerHeight) -
					Math.max(rect.top, 0)
			);
			setIsVisible(
				rect.height > 0 &&
					visibleHeight >=
						Math.min(rect.height, globalThis.innerHeight) * 0.25
			);
		};

		checkVisibility();
		const resizeObserver =
			typeof ResizeObserver === 'undefined'
				? null
				: // eslint-disable-next-line compat/compat -- Progressive enhancement; the delayed and scroll checks still handle animated height changes without ResizeObserver.
					new ResizeObserver(checkVisibility);
		resizeObserver?.observe(element);
		// Expansion animations can start from a zero-height box; recheck after
		// the standard motion duration to support older browsers as well.
		const initialRecheckTimeoutId = setTimeout(checkVisibility, 350);
		globalThis.addEventListener('resize', checkVisibility);
		globalThis.addEventListener('scroll', checkVisibility, {
			capture: true,
			passive: true,
		});
		return () => {
			clearTimeout(initialRecheckTimeoutId);
			resizeObserver?.disconnect();
			globalThis.removeEventListener('resize', checkVisibility);
			globalThis.removeEventListener('scroll', checkVisibility, {
				capture: true,
			});
		};
	}, [elementRef, isEnabled]);

	return isVisible;
}
