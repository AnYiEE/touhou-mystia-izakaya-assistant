import type { TGlobalPreferencesSnapshot } from '@/features/account/sync/shapes/globalPreferencesTypes';

import { globalStore } from './globalPersistenceStore';

export interface IGlobalPreferencesPersistenceSource {
	donationModal: unknown;
	famousShop: unknown;
	guestCardTagsTooltip: unknown;
	hiddenItems: unknown;
	highAppearance: unknown;
	isAnimationEnabled: unknown;
	locale: unknown;
	popularTrend: unknown;
	suggestMeals: unknown;
	table: unknown;
	tachie: unknown;
	vibrate: unknown;
}

export function readGlobalPreferencesPersistenceSource(): IGlobalPreferencesPersistenceSource {
	const persistence = globalStore.persistence.get();

	return {
		donationModal: persistence.donationModal,
		famousShop: persistence.famousShop,
		guestCardTagsTooltip: persistence.guestCardTagsTooltip,
		hiddenItems: persistence.hiddenItems,
		highAppearance: persistence.highAppearance,
		isAnimationEnabled: persistence.isAnimationEnabled,
		locale: persistence.locale,
		popularTrend: persistence.popularTrend,
		suggestMeals: persistence.suggestMeals,
		table: persistence.table,
		tachie: persistence.tachie,
		vibrate: persistence.vibrate,
	};
}

export function replaceGlobalPreferencesPersistenceSnapshot(
	snapshot: TGlobalPreferencesSnapshot
): void {
	globalStore.persistence.assign({
		donationModal: snapshot.donationModal,
		famousShop: snapshot.famousShop,
		guestCardTagsTooltip: snapshot.guestCardTagsTooltip,
		hiddenItems: snapshot.hiddenItems,
		highAppearance: snapshot.highAppearance,
		isAnimationEnabled: snapshot.isAnimationEnabled,
		locale: snapshot.locale,
		popularTrend: snapshot.popularTrend,
		suggestMeals: snapshot.suggestMeals,
		table: snapshot.table,
		tachie: snapshot.tachie,
		vibrate: snapshot.vibrate,
	});
}
