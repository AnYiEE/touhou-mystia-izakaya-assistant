import { LOGIN_GATE_WINDOW_SECONDS_INFINITE } from '@/domain/loginGate/registry';

export type TLoginGateAccessMode = 'full' | 'preview';

export interface ILoginGateWindowEvaluation {
	didCountEvent: boolean;
	eventTimestamps: number[];
	mode: TLoginGateAccessMode;
	nextRecoveryAt: null | number;
}

function getNextRecoveryAt(
	eventTimestamps: ReadonlyArray<number>,
	limitCount: number,
	windowSeconds: number,
	now: number
) {
	if (
		limitCount <= 0 ||
		windowSeconds === LOGIN_GATE_WINDOW_SECONDS_INFINITE ||
		eventTimestamps.length < limitCount
	) {
		return null;
	}
	const targetIndex = eventTimestamps.length - limitCount;
	const targetTimestamp = eventTimestamps[targetIndex];
	if (targetTimestamp === undefined) {
		return null;
	}
	return Math.max(now + 1, targetTimestamp + windowSeconds * 1000);
}

export function evaluateLoginGateWindow({
	eventTimestamps,
	limitCount,
	now,
	shouldCount,
	windowSeconds,
}: {
	eventTimestamps: ReadonlyArray<number>;
	limitCount: number;
	now: number;
	shouldCount: boolean;
	windowSeconds: number;
}): ILoginGateWindowEvaluation {
	const activeTimestamps =
		windowSeconds === LOGIN_GATE_WINDOW_SECONDS_INFINITE
			? [...eventTimestamps].sort((left, right) => left - right)
			: eventTimestamps
					.filter(
						(timestamp) => timestamp > now - windowSeconds * 1000
					)
					.sort((left, right) => left - right);
	const isAllowed = activeTimestamps.length < limitCount;
	const didCountEvent = shouldCount && isAllowed;
	if (didCountEvent) {
		activeTimestamps.push(now);
		activeTimestamps.sort((left, right) => left - right);
	}

	return {
		didCountEvent,
		eventTimestamps: activeTimestamps,
		mode: isAllowed ? 'full' : 'preview',
		nextRecoveryAt: getNextRecoveryAt(
			activeTimestamps,
			limitCount,
			windowSeconds,
			now
		),
	};
}
