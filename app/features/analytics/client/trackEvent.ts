import {
	type ITrackEvent,
	type TAnalyticsEventLabel,
	TRACK_CATEGORY_MAP,
	type TTrackCategory,
} from '@/features/analytics/contracts';
import type { IEventIdByCategoryMap } from '@/features/analytics/eventIds';

import { incrementTrackedInteractionCount } from './interactionCount';
import { pushWithAnalyticsUserId } from './matomoQueue';
import { createTrackedPageUrl } from './trackedPageUrl';

function isMultipleLabel(
	label: TAnalyticsEventLabel | undefined
): label is ReadonlyArray<number | string> | ReadonlySet<number | string> {
	return Array.isArray(label) || label instanceof Set;
}

function queueTrackEvent<TCategory extends TTrackCategory>(
	category: TCategory,
	eventId: IEventIdByCategoryMap[TCategory],
	label?: TAnalyticsEventLabel
) {
	const separatorIndex = eventId.lastIndexOf('.');
	if (separatorIndex <= 0 || separatorIndex === eventId.length - 1) {
		console.warn('Ignored invalid analytics event ID.', { eventId });
		return false;
	}
	const action = eventId.slice(0, separatorIndex);
	const eventName = eventId.slice(separatorIndex + 1);
	let labelText: string | null;
	if (label === undefined || label === null) {
		labelText = null;
	} else if (isMultipleLabel(label)) {
		const values = [...label];
		labelText =
			values.length === 0 ? 'none' : values.map(String).sort().join(',');
	} else if (label === '') {
		labelText = null;
	} else {
		labelText = String(label);
	}
	const name = labelText === null ? eventName : `${eventName}:${labelText}`;
	pushWithAnalyticsUserId((tracker) => {
		tracker.setCustomUrl(createTrackedPageUrl(location.href));
		tracker.setDocumentTitle(document.title);
		tracker.trackEvent(category, action, name);
	});
	return true;
}

function trackEventFunction<TCategory extends TTrackCategory>(
	category: TCategory,
	eventId: IEventIdByCategoryMap[TCategory],
	label?: TAnalyticsEventLabel
) {
	if (queueTrackEvent(category, eventId, label)) {
		incrementTrackedInteractionCount();
	}
}

function trackEventWithoutInteractionCount<TCategory extends TTrackCategory>(
	category: TCategory,
	eventId: IEventIdByCategoryMap[TCategory],
	label?: TAnalyticsEventLabel
) {
	queueTrackEvent(category, eventId, label);
}

export const trackEvent: ITrackEvent = Object.assign(trackEventFunction, {
	category: TRACK_CATEGORY_MAP,
	withoutInteractionCount: trackEventWithoutInteractionCount,
});
