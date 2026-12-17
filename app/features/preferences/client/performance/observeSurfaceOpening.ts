import { MOTION_DURATION_MS } from '@/design/ui/motion';

const SAMPLE_DURATION_MS = MOTION_DURATION_MS.slow + 250;
const SLOW_FRAME_MS = 45;
const MIN_RELATIVE_SLOW_FRAME_MS = 24;
const FRAME_SLOWDOWN_RATIO = 1.45;
const MIN_SLOW_FRAME_COUNT = 2;
const MIN_SLOW_FRAME_TIME_MS = 140;
const SLOW_OPENING_WINDOW_MS = 15_000;
const OPEN_SURFACE_SELECTOR =
	'[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [data-slot="popover"][data-open="true"]';
const ACTIVATOR_SELECTOR =
	'button, a[href], [role="button"], [role="menuitem"], [aria-haspopup], [aria-expanded]';

function readOpenSurfaces() {
	return [...document.querySelectorAll(OPEN_SURFACE_SELECTOR)].filter(
		(surface) =>
			!surface.closest(
				'[hidden], [aria-hidden="true"], [data-open="false"]'
			)
	);
}

export function hasOpenTransientSurface() {
	return readOpenSurfaces().length > 0;
}

export function observeSurfaceOpening(
	readIdleFrameInterval: () => number | undefined,
	onSlowOpening: () => void
) {
	if (
		typeof requestAnimationFrame !== 'function' ||
		typeof cancelAnimationFrame !== 'function'
	) {
		return;
	}

	let frameId: number | undefined;
	let lastSlowOpeningAt: number | undefined;
	const cancelSample = () => {
		if (frameId !== undefined) {
			cancelAnimationFrame(frameId);
			frameId = undefined;
		}
	};

	const recordActivation = (event: Event) => {
		const activator =
			event.target instanceof Element
				? event.target.closest(ACTIVATOR_SELECTOR)
				: null;
		if (
			!event.isTrusted ||
			frameId !== undefined ||
			document.visibilityState !== 'visible' ||
			activator === null
		) {
			return;
		}
		const trigger = activator.closest('[aria-expanded]');
		const wasExpanded = trigger?.getAttribute('aria-expanded') === 'true';
		const originalSurfaces = new Set(readOpenSurfaces());
		const idleFrameIntervalMs = readIdleFrameInterval();
		const slowFrameThresholdMs =
			idleFrameIntervalMs === undefined
				? SLOW_FRAME_MS
				: Math.min(
						SLOW_FRAME_MS,
						Math.max(
							MIN_RELATIVE_SLOW_FRAME_MS,
							idleFrameIntervalMs * FRAME_SLOWDOWN_RATIO
						)
					);
		const startedAt = performance.now();
		let previousFrameAt = startedAt;
		let slowFrameCount = 0;
		let slowFrameTimeMs = 0;

		const sampleFrame = (frameAt: number) => {
			frameId = undefined;
			if (
				document.visibilityState !== 'visible' ||
				!document.hasFocus()
			) {
				return;
			}
			const intervalMs = frameAt - previousFrameAt;
			if (intervalMs >= slowFrameThresholdMs) {
				slowFrameCount++;
				slowFrameTimeMs += intervalMs;
			}
			previousFrameAt = Math.max(previousFrameAt, frameAt);
			if (frameAt - startedAt < SAMPLE_DURATION_MS) {
				frameId = requestAnimationFrame(sampleFrame);
				return;
			}
			if (
				slowFrameCount >= MIN_SLOW_FRAME_COUNT &&
				slowFrameTimeMs >= MIN_SLOW_FRAME_TIME_MS &&
				((!wasExpanded &&
					trigger?.getAttribute('aria-expanded') === 'true') ||
					readOpenSurfaces().some(
						(surface) => !originalSurfaces.has(surface)
					))
			) {
				if (
					lastSlowOpeningAt !== undefined &&
					frameAt - lastSlowOpeningAt <= SLOW_OPENING_WINDOW_MS
				) {
					lastSlowOpeningAt = undefined;
					onSlowOpening();
				} else {
					lastSlowOpeningAt = frameAt;
				}
			}
		};
		frameId = requestAnimationFrame(sampleFrame);
	};

	const recordKey = (event: KeyboardEvent) => {
		if (!event.repeat && ['Enter', ' ', 'ArrowDown'].includes(event.key)) {
			recordActivation(event);
		}
	};

	document.addEventListener('click', recordActivation, true);
	document.addEventListener('pointerdown', recordActivation, true);
	document.addEventListener('keydown', recordKey, true);
	document.addEventListener('visibilitychange', cancelSample);
	window.addEventListener('blur', cancelSample);

	return () => {
		cancelSample();
		document.removeEventListener('click', recordActivation, true);
		document.removeEventListener('pointerdown', recordActivation, true);
		document.removeEventListener('keydown', recordKey, true);
		document.removeEventListener('visibilitychange', cancelSample);
		window.removeEventListener('blur', cancelSample);
	};
}
