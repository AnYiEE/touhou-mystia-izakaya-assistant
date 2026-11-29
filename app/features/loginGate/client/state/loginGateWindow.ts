import { v4 as createUuid } from 'uuid';

import { LOGIN_GATE_WINDOW_SECONDS_INFINITE } from '@/domain/loginGate/registry';

export type TLoginGateAccessMode = 'full' | 'preview';

export interface ILoginGateUsageEvent {
	id: string;
	timestamp: number;
}

export interface ILoginGateWindowEvaluation {
	didCountEvent: boolean;
	events: ILoginGateUsageEvent[];
	mode: TLoginGateAccessMode;
	nextRecoveryAt: null | number;
}

export function compareLoginGateUsageEvents(
	left: ILoginGateUsageEvent,
	right: ILoginGateUsageEvent
) {
	if (left.timestamp !== right.timestamp) {
		return left.timestamp - right.timestamp;
	}
	return left.id < right.id ? -1 : left.id > right.id ? 1 : 0;
}

function getNextRecoveryAt(
	events: ReadonlyArray<ILoginGateUsageEvent>,
	limitCount: number,
	windowSeconds: number,
	now: number
) {
	if (
		limitCount <= 0 ||
		windowSeconds === LOGIN_GATE_WINDOW_SECONDS_INFINITE ||
		events.length < limitCount
	) {
		return null;
	}
	const targetIndex = events.length - limitCount;
	const target = events[targetIndex];
	if (target === undefined) {
		return null;
	}
	return Math.max(now + 1, target.timestamp + windowSeconds * 1000);
}

export function evaluateLoginGateWindow({
	events,
	limitCount,
	now,
	shouldCount,
	windowSeconds,
}: {
	events: ReadonlyArray<ILoginGateUsageEvent>;
	limitCount: number;
	now: number;
	shouldCount: boolean;
	windowSeconds: number;
}): ILoginGateWindowEvaluation {
	const activeEvents =
		windowSeconds === LOGIN_GATE_WINDOW_SECONDS_INFINITE
			? [...events].sort(compareLoginGateUsageEvents)
			: events
					.filter(
						({ timestamp }) =>
							timestamp > now - windowSeconds * 1000
					)
					.sort(compareLoginGateUsageEvents);
	const isAllowed = activeEvents.length < limitCount;
	const didCountEvent = shouldCount && isAllowed;
	if (didCountEvent) {
		activeEvents.push({ id: createUuid(), timestamp: now });
		activeEvents.sort(compareLoginGateUsageEvents);
	}

	return {
		didCountEvent,
		events: activeEvents,
		mode: isAllowed ? 'full' : 'preview',
		nextRecoveryAt: getNextRecoveryAt(
			activeEvents,
			limitCount,
			windowSeconds,
			now
		),
	};
}
