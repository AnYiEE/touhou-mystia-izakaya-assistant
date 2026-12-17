const IDLE_SAMPLE_FRAME_COUNT = 12;
const IDLE_SAMPLE_TIMEOUT_MS = 350;
const MAX_IDLE_INTERVAL_SPREAD = 1.4;

export function observeIdleFrameInterval(
	onSample: (intervalMs: number) => void
) {
	let frameId: number;
	let previousFrameAt: number | undefined;
	const startedAt = performance.now();
	const intervals: number[] = [];

	const sampleFrame = (frameAt: number) => {
		if (
			document.visibilityState !== 'visible' ||
			frameAt - startedAt > IDLE_SAMPLE_TIMEOUT_MS
		) {
			return;
		}
		if (previousFrameAt !== undefined && frameAt > previousFrameAt) {
			intervals.push(frameAt - previousFrameAt);
		}
		previousFrameAt = frameAt;
		if (intervals.length < IDLE_SAMPLE_FRAME_COUNT) {
			frameId = requestAnimationFrame(sampleFrame);
			return;
		}
		intervals.sort((a, b) => a - b);
		const lowerQuartile = intervals[Math.floor(intervals.length / 4)];
		const upperQuartile = intervals[Math.floor((intervals.length * 3) / 4)];
		if (
			lowerQuartile !== undefined &&
			upperQuartile !== undefined &&
			upperQuartile <= lowerQuartile * MAX_IDLE_INTERVAL_SPREAD
		) {
			onSample(lowerQuartile);
		}
	};

	frameId = requestAnimationFrame(sampleFrame);
	return () => {
		cancelAnimationFrame(frameId);
	};
}
