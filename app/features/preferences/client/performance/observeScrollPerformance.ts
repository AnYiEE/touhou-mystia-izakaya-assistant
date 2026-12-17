import { observeIdleFrameInterval } from './observeIdleFrameInterval';

const SAMPLE_DURATION_MS = 700;
const MIN_SAMPLE_DURATION_MS = 300;
const MAX_FRAME_AFTER_SCROLL_MS = 100;
const MAX_SAMPLE_WINDOWS = 2;
const MIN_SCROLL_EVENTS = 4;
const SCROLL_IDLE_MS = 250;
const NATIVE_REPORT_GRACE_MS = 350;
const SCROLL_INPUT_MAX_AGE_MS = 400;
const RECENT_SAMPLE_WINDOW_MS = 15_000;
const SLOW_FRAME_MS = 32;
const MIN_RELATIVE_SLOW_FRAME_MS = 24;
const MEDIAN_SLOWDOWN_RATIO = 1.45;
const MIN_IRREGULAR_FRAME_MS = 30;
const LONG_FRAME_MS = 50;
const MIN_NATIVE_DROP_RATE = 0.25;
const MAX_NATIVE_START_OFFSET_MS = 1000;

interface IScrollSample {
	frames: number[];
	scrollEvents: number;
	startedAt: number;
}

function isSlowSample(
	{ frames }: IScrollSample,
	idleFrameIntervalMs: number | undefined
) {
	if (frames.length < 4) {
		return false;
	}
	const sorted = [...frames].sort((a, b) => a - b);
	const median = sorted[Math.floor(sorted.length / 2)] ?? 0;
	const baseline =
		idleFrameIntervalMs ?? sorted[Math.floor(sorted.length / 5)] ?? 0;
	const irregularFrameMs = Math.min(
		LONG_FRAME_MS,
		Math.max(
			idleFrameIntervalMs === undefined
				? MIN_IRREGULAR_FRAME_MS
				: MIN_RELATIVE_SLOW_FRAME_MS,
			baseline * 2.5
		)
	);
	const slowFrames = frames.filter((frame) => frame >= irregularFrameMs);
	const minSlowFrames = idleFrameIntervalMs === undefined ? 2 : 3;
	const minSlowTimeRatio = idleFrameIntervalMs === undefined ? 0.25 : 0.15;
	return (
		median >= SLOW_FRAME_MS ||
		(idleFrameIntervalMs !== undefined &&
			median >= MIN_RELATIVE_SLOW_FRAME_MS &&
			median >= idleFrameIntervalMs * MEDIAN_SLOWDOWN_RATIO) ||
		(slowFrames.length >= minSlowFrames &&
			slowFrames.reduce((sum, frame) => sum + frame, 0) >=
				frames.reduce((sum, frame) => sum + frame, 0) *
					minSlowTimeRatio)
	);
}

function readScrollFrameDropRate(entry: PerformanceEntry) {
	const { duration, framesExpected, framesProduced } =
		entry as PerformanceEntry & {
			framesExpected?: unknown;
			framesProduced?: unknown;
		};
	if (
		duration < 300 ||
		typeof framesExpected !== 'number' ||
		!Number.isSafeInteger(framesExpected) ||
		framesExpected < 8 ||
		typeof framesProduced !== 'number' ||
		!Number.isSafeInteger(framesProduced) ||
		framesProduced < 0 ||
		framesProduced > framesExpected
	) {
		return null;
	}
	return 1 - framesProduced / framesExpected;
}

function observeEntries(
	type: string,
	onEntries: (entries: PerformanceEntry[]) => void
) {
	if (
		typeof PerformanceObserver === 'undefined' ||
		!Array.isArray(PerformanceObserver.supportedEntryTypes) ||
		!PerformanceObserver.supportedEntryTypes.includes(type)
	) {
		return null;
	}
	const observer = new PerformanceObserver((list) => {
		onEntries(list.getEntries());
	});
	try {
		observer.observe({ type });
		return observer;
	} catch {
		observer.disconnect();
		return null;
	}
}

function hasHeavyNonScrollInput(entry: PerformanceEntry) {
	const { scripts } = entry as PerformanceEntry & {
		scripts?: ReadonlyArray<{ duration?: number; invoker?: string }>;
	};
	return (
		scripts?.some(
			({ duration = 0, invoker = '' }) =>
				duration >= LONG_FRAME_MS &&
				/\.(?:on)?(?:click|input|change|submit)$/u.test(invoker)
		) ?? false
	);
}

export function observeScrollPerformance(
	onSlowScroll: () => void,
	onIdleFrameInterval: (intervalMs: number) => void
) {
	let lastInputAt = -Infinity;
	let lastScrollAt = -Infinity;
	let gestureStart = 0;
	let scrollSettleMs = SCROLL_IDLE_MS;
	let animationFrame: number | undefined;
	let finishTimer: ReturnType<typeof setTimeout> | undefined;
	let samples: IScrollSample[] = [];
	let sampleWindows = 0;
	let sample: IScrollSample | undefined;
	let previousFrameAt: number | undefined;
	let nativeDropRate: number | null = null;
	let isGestureBlockedByInput = false;
	let recentSlowSamples: number[] = [];
	const supportsFrameSampling =
		typeof requestAnimationFrame === 'function' &&
		typeof cancelAnimationFrame === 'function';
	let idleFrameIntervalMs: number | undefined;
	const stopIdleSampling = supportsFrameSampling
		? observeIdleFrameInterval((intervalMs) => {
				idleFrameIntervalMs = intervalMs;
				onIdleFrameInterval(intervalMs);
			})
		: undefined;

	const recordInput = (event: Event) => {
		if (event.isTrusted) {
			lastInputAt = performance.now();
		}
	};
	const recordKey = (event: KeyboardEvent) => {
		if (
			!event.altKey &&
			!event.ctrlKey &&
			!event.metaKey &&
			[
				' ',
				'ArrowDown',
				'ArrowUp',
				'End',
				'Home',
				'PageDown',
				'PageUp',
			].includes(event.key) &&
			!(
				event.target instanceof Element &&
				event.target.closest(
					'input, textarea, select, button, [contenteditable="true"]'
				)
			)
		) {
			recordInput(event);
		}
	};

	const stopSampling = () => {
		if (animationFrame !== undefined) {
			cancelAnimationFrame(animationFrame);
			animationFrame = undefined;
		}
		sample = undefined;
		previousFrameAt = undefined;
	};
	const resetGesture = () => {
		clearTimeout(finishTimer);
		finishTimer = undefined;
		stopSampling();
		samples = [];
		sampleWindows = 0;
		nativeDropRate = null;
		isGestureBlockedByInput = false;
	};
	const reset = () => {
		stopIdleSampling?.();
		resetGesture();
		recentSlowSamples = [];
		lastInputAt = -Infinity;
		lastScrollAt = -Infinity;
	};

	const completeSample = () => {
		if (
			sample !== undefined &&
			(previousFrameAt ?? sample.startedAt) - sample.startedAt >=
				MIN_SAMPLE_DURATION_MS &&
			sample.scrollEvents >= MIN_SCROLL_EVENTS
		) {
			samples.push(sample);
		}
		stopSampling();
	};

	const finishGesture = () => {
		completeSample();
		const slowCount = isGestureBlockedByInput
			? 0
			: nativeDropRate === null
				? samples.filter((entry) =>
						isSlowSample(entry, idleFrameIntervalMs)
					).length
				: Number(nativeDropRate >= MIN_NATIVE_DROP_RATE);
		resetGesture();
		if (slowCount === 0) {
			return;
		}
		const now = performance.now();
		recentSlowSamples = recentSlowSamples.filter(
			(time) => now - time <= RECENT_SAMPLE_WINDOW_MS
		);
		for (let index = 0; index < slowCount; index++) {
			recentSlowSamples.push(now);
		}
		if (recentSlowSamples.length >= 2) {
			recentSlowSamples = [];
			onSlowScroll();
		}
	};

	const finishAfterScrollSettles = () => {
		const remainingMs = scrollSettleMs - (performance.now() - lastScrollAt);
		if (remainingMs > 0) {
			finishTimer = setTimeout(finishAfterScrollSettles, remainingMs);
			return;
		}
		finishGesture();
	};

	const sampleFrame = (frameAt: number) => {
		animationFrame = undefined;
		if (
			sample === undefined ||
			performance.now() - lastScrollAt > SCROLL_IDLE_MS
		) {
			completeSample();
			return;
		}
		if (frameAt - lastScrollAt <= MAX_FRAME_AFTER_SCROLL_MS) {
			if (previousFrameAt !== undefined && frameAt > previousFrameAt) {
				sample.frames.push(frameAt - previousFrameAt);
			}
			previousFrameAt = frameAt;
		}
		if (frameAt - sample.startedAt >= SAMPLE_DURATION_MS) {
			completeSample();
			return;
		}
		animationFrame = requestAnimationFrame(sampleFrame);
	};

	const recordScroll = (event: Event) => {
		const now = performance.now();
		if (!event.isTrusted || document.visibilityState !== 'visible') {
			return;
		}
		if (finishTimer === undefined) {
			if (now - lastInputAt > SCROLL_INPUT_MAX_AGE_MS) {
				return;
			}
			stopIdleSampling?.();
			gestureStart = now;
			finishTimer = setTimeout(finishAfterScrollSettles, scrollSettleMs);
		}
		lastScrollAt = now;
		if (
			nativeDropRate === null &&
			supportsFrameSampling &&
			sample === undefined &&
			sampleWindows < MAX_SAMPLE_WINDOWS
		) {
			sampleWindows++;
			sample = { frames: [], scrollEvents: 0, startedAt: now };
			animationFrame = requestAnimationFrame(sampleFrame);
		}
		if (sample !== undefined) {
			sample.scrollEvents++;
		}
	};

	const scrollObserver = observeEntries('scroll', (entries) => {
		for (const entry of entries) {
			if (
				finishTimer === undefined ||
				entry.startTime < gestureStart - MAX_NATIVE_START_OFFSET_MS ||
				entry.startTime > lastScrollAt ||
				entry.startTime + entry.duration < gestureStart
			) {
				continue;
			}
			const dropRate = readScrollFrameDropRate(entry);
			if (dropRate !== null) {
				nativeDropRate = Math.max(nativeDropRate ?? 0, dropRate);
				stopSampling();
			}
		}
	});
	const longFrameObserver = observeEntries(
		'long-animation-frame',
		(entries) => {
			for (const entry of entries) {
				if (
					finishTimer !== undefined &&
					entry.startTime <= lastScrollAt &&
					entry.startTime + entry.duration >= gestureStart &&
					hasHeavyNonScrollInput(entry)
				) {
					isGestureBlockedByInput = true;
				}
			}
		}
	);
	if (scrollObserver !== null) {
		scrollSettleMs += NATIVE_REPORT_GRACE_MS;
	}

	const scrollOptions = { capture: true, passive: true };
	document.addEventListener('scroll', recordScroll, scrollOptions);
	document.addEventListener('wheel', recordInput, scrollOptions);
	document.addEventListener('touchmove', recordInput, scrollOptions);
	document.addEventListener('keydown', recordKey, true);
	document.addEventListener('visibilitychange', reset);
	window.addEventListener('blur', reset);

	return () => {
		reset();
		scrollObserver?.disconnect();
		longFrameObserver?.disconnect();
		document.removeEventListener('scroll', recordScroll, true);
		document.removeEventListener('wheel', recordInput, true);
		document.removeEventListener('touchmove', recordInput, true);
		document.removeEventListener('keydown', recordKey, true);
		document.removeEventListener('visibilitychange', reset);
		window.removeEventListener('blur', reset);
	};
}
