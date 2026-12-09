import type { IEventIdByCategoryMap } from './eventIds';

export const TRACK_CATEGORY_MAP = {
	click: 'Click',
	error: 'Error',
	result: 'Result',
	select: 'Select',
	show: 'Show',
	unselect: 'Unselect',
} as const;

export type TTrackCategory =
	(typeof TRACK_CATEGORY_MAP)[keyof typeof TRACK_CATEGORY_MAP];

/**
 * @description Entity labels must use stable IDs. Status, source, route and
 * error labels use stable machine-readable tokens; never pass localized copy.
 */
export type TAnalyticsEventLabel =
	| number
	| string
	| ReadonlyArray<number | string>
	| ReadonlySet<number | string>
	| null;

export interface IAnalyticsTracker {
	ping(): void;
	resetUserId(): void;
	setCustomUrl(url: string): void;
	setDocumentTitle(title: string): void;
	setUserId(userId: string): void;
	trackEvent(category: TTrackCategory, action: string, name: string): void;
	trackPageView(): void;
}

export type TTrackEventFunction = <TCategory extends TTrackCategory>(
	category: TCategory,
	eventId: IEventIdByCategoryMap[TCategory],
	label?: TAnalyticsEventLabel
) => void;

export interface ITrackEvent extends TTrackEventFunction {
	category: typeof TRACK_CATEGORY_MAP;
	withoutInteractionCount: TTrackEventFunction;
}
