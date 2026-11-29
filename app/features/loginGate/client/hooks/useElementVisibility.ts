'use client';

import { type RefObject, useCallback, useEffect, useState } from 'react';

const CHECK_SCROLL_OVERFLOW_PATTERN = /(?:auto|hidden|overlay|scroll)/u;
const VISIBILITY_INTERSECTION_THRESHOLDS: number[] = [0, 0.25, 0.5, 0.75, 1];

export function checkElementVisibleByThreshold({
	availableHeight,
	elementHeight,
	visibleHeight,
}: {
	availableHeight: number;
	elementHeight: number;
	visibleHeight: number;
}) {
	return (
		availableHeight > 0 &&
		elementHeight > 0 &&
		visibleHeight > 0 &&
		visibleHeight >= Math.min(elementHeight, availableHeight) * 0.25
	);
}

function getVisibleHeight(element: HTMLElement) {
	const rect = element.getBoundingClientRect();
	let containerBottom = globalThis.innerHeight;
	let containerTop = 0;

	for (
		let ancestor = element.parentElement;
		ancestor !== null;
		ancestor = ancestor.parentElement
	) {
		const style = getComputedStyle(ancestor);
		if (
			!CHECK_SCROLL_OVERFLOW_PATTERN.test(style.overflowY) &&
			!CHECK_SCROLL_OVERFLOW_PATTERN.test(style.overflowX)
		) {
			continue;
		}
		const ancestorRect = ancestor.getBoundingClientRect();
		const ancestorTop = ancestorRect.top + ancestor.clientTop;
		containerTop = Math.max(containerTop, ancestorTop);
		containerBottom = Math.min(
			containerBottom,
			ancestorTop + ancestor.clientHeight
		);
	}
	const visibleTop = Math.max(rect.top, containerTop);
	const visibleBottom = Math.min(rect.bottom, containerBottom);

	return {
		availableHeight: Math.max(0, containerBottom - containerTop),
		visibleHeight: Math.max(0, visibleBottom - visibleTop),
	};
}

export function checkElementVisible(element: HTMLElement) {
	const rect = element.getBoundingClientRect();
	const { availableHeight, visibleHeight } = getVisibleHeight(element);
	return checkElementVisibleByThreshold({
		availableHeight,
		elementHeight: rect.height,
		visibleHeight,
	});
}

export function useElementVisibility(
	elementRef: RefObject<HTMLElement | null>,
	isEnabled: boolean
) {
	const [element, setElement] = useState<HTMLElement | null>(
		() => elementRef.current
	);
	const [isVisible, setIsVisible] = useState(false);
	const setElementRef = useCallback(
		(nextElement: HTMLElement | null) => {
			elementRef.current = nextElement;
			setElement(nextElement);
		},
		[elementRef]
	);

	useEffect(() => {
		if (element === null || !isEnabled) {
			setIsVisible(false);
			return;
		}

		const checkVisibility = () => {
			setIsVisible(checkElementVisible(element));
		};

		checkVisibility();
		const resizeObserver =
			typeof ResizeObserver === 'undefined'
				? null
				: // eslint-disable-next-line compat/compat -- Progressive enhancement; the delayed and scroll checks still handle animated height changes without ResizeObserver.
					new ResizeObserver(checkVisibility);
		resizeObserver?.observe(element);
		const intersectionObserver =
			typeof IntersectionObserver === 'undefined'
				? null
				: // eslint-disable-next-line compat/compat -- Progressive enhancement; resize, scroll, and delayed checks remain available without IntersectionObserver.
					new IntersectionObserver(checkVisibility, {
						threshold: VISIBILITY_INTERSECTION_THRESHOLDS,
					});
		intersectionObserver?.observe(element);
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
			intersectionObserver?.disconnect();
			resizeObserver?.disconnect();
			globalThis.removeEventListener('resize', checkVisibility);
			globalThis.removeEventListener('scroll', checkVisibility, {
				capture: true,
			});
		};
	}, [element, isEnabled]);

	return [setElementRef, isVisible] as const;
}
