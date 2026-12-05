import { useCallback, useEffect, useRef } from 'react';

import { trackEvent } from '@/features/analytics/client/trackEvent';
import type { TClickEventId } from '@/features/analytics/eventIds';

export const TRACKED_SEARCH_DEBOUNCE_MS = 300;

export function useTrackedSearchChange(
	eventId: TClickEventId,
	onValueChange: (value: string) => void,
	value: string
) {
	const hasUserEditedRef = useRef(false);
	const onValueChangeRef = useRef(onValueChange);
	const trackedValueRef = useRef(value);
	const handleValueChange = useCallback((nextValue: string) => {
		hasUserEditedRef.current = true;
		onValueChangeRef.current(nextValue);
	}, []);

	useEffect(() => {
		onValueChangeRef.current = onValueChange;
	}, [onValueChange]);

	useEffect(() => {
		if (!hasUserEditedRef.current || value === trackedValueRef.current) {
			return;
		}

		const timeoutId = setTimeout(() => {
			hasUserEditedRef.current = false;
			trackedValueRef.current = value;
			const query = value.trim();
			trackEvent(
				trackEvent.category.click,
				eventId,
				`${globalThis.location.pathname}:${query === '' ? 'clear' : query}`
			);
		}, TRACKED_SEARCH_DEBOUNCE_MS);

		return () => {
			clearTimeout(timeoutId);
		};
	}, [eventId, value]);

	return handleValueChange;
}
