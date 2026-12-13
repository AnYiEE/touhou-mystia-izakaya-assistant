export const ANNOUNCEMENT_ACTION_ATTRIBUTE = 'data-announcement-action';
export const ANNOUNCEMENT_OPEN_DONATION_ACTION = 'open-donation';

export type TAnnouncementAction = typeof ANNOUNCEMENT_OPEN_DONATION_ACTION;

export function checkAnnouncementAction(
	value: unknown
): value is TAnnouncementAction {
	return value === ANNOUNCEMENT_OPEN_DONATION_ACTION;
}
