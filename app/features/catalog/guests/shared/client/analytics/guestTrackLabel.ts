export type TGuestTrackKind = 'normal' | 'special';

interface IGuestMealTrackLabel {
	beverageId: number | null;
	extraIngredientIds: ReadonlyArray<number>;
	foodId: number;
	guestId: number;
}

function getGuestPrefix(kind: TGuestTrackKind) {
	return kind === 'normal' ? 'normalGuest' : 'specialGuest';
}

export function createGuestTrackLabel(
	kind: TGuestTrackKind,
	guestId: number,
	detail?: string
) {
	const prefix = `${getGuestPrefix(kind)}:${guestId}`;
	return detail === undefined ? prefix : `${prefix}:${detail}`;
}

export function createGuestEntityTrackLabel(
	kind: TGuestTrackKind,
	guestId: number,
	entity: string,
	entityId: number
) {
	return createGuestTrackLabel(kind, guestId, `${entity}:${entityId}`);
}

export function createGuestMealTrackLabel(
	kind: TGuestTrackKind,
	{ beverageId, extraIngredientIds, foodId, guestId }: IGuestMealTrackLabel
) {
	const extraIngredients = [...new Set(extraIngredientIds)].sort(
		(left, right) => left - right
	);
	return createGuestTrackLabel(
		kind,
		guestId,
		`meal:${foodId}:beverage:${beverageId ?? 'none'}:ingredients:${
			extraIngredients.join(',') || 'none'
		}`
	);
}
