import { useEffect, useRef, useState } from 'react';

const COUNTDOWN_DURATION_MS = 10_000;
const COUNTDOWN_INTERVAL_MS = 250;
const INITIAL_SECONDS = COUNTDOWN_DURATION_MS / 1000;

export function useBottomNudgeCountdown({
	isActive,
	isPaused,
	onExpire,
}: {
	isActive: boolean;
	isPaused: boolean;
	onExpire: () => void;
}) {
	const [seconds, setSeconds] = useState(INITIAL_SECONDS);
	const remainingMsRef = useRef(COUNTDOWN_DURATION_MS);

	useEffect(() => {
		if (!isActive) {
			remainingMsRef.current = COUNTDOWN_DURATION_MS;
			setSeconds(INITIAL_SECONDS);
		}
	}, [isActive]);

	useEffect(() => {
		if (!isActive || isPaused) {
			return;
		}

		const startedAt = Date.now();
		const startingRemainingMs = remainingMsRef.current;
		let didExpire = false;

		const updateCountdown = () => {
			const nextRemainingMs =
				startingRemainingMs - (Date.now() - startedAt);
			remainingMsRef.current = Math.max(0, nextRemainingMs);
			if (nextRemainingMs <= 0) {
				if (!didExpire) {
					didExpire = true;
					onExpire();
				}
				return;
			}
			setSeconds(Math.ceil(nextRemainingMs / 1000));
		};

		updateCountdown();
		const interval = setInterval(updateCountdown, COUNTDOWN_INTERVAL_MS);

		return () => {
			clearInterval(interval);
			remainingMsRef.current = Math.max(
				0,
				startingRemainingMs - (Date.now() - startedAt)
			);
		};
	}, [isActive, isPaused, onExpire]);

	return seconds;
}
