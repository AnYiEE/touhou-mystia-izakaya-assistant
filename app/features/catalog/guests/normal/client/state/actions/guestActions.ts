import type { TNormalGuestId } from '@/domain/data/guests/normal/types';
import type { TBeverageTagId, TFoodTagId } from '@/domain/data/tags/types';

import { type TNormalGuestComputedStore } from '@/features/catalog/guests/normal/client/state/createComputedState';
import type { TTab } from '@/features/catalog/guests/shared/contracts';
import { keepLastTag } from '@/features/catalog/guests/shared/state/keepLastTag';
import { reverseVisibilityState } from '@/features/catalog/guests/shared/state/tabVisibility';

export function createNormalGuestGuestActions(
	currentStore: TNormalGuestComputedStore
) {
	return {
		onGuestFilterBeverageTag(beverageTag: TBeverageTagId) {
			currentStore.shared.tab.set('beverage');
			currentStore.shared.beverage.table.page.set(1);
			currentStore.shared.guest.filterVisibility.set(false);
			currentStore.shared.ingredient.filterVisibility.set(false);
			currentStore.shared.guest.select.beverageTag.set((prev) => {
				keepLastTag(prev, beverageTag);
			});
		},
		onGuestFilterFoodTag(foodTag: TFoodTagId) {
			currentStore.shared.tab.set('food');
			currentStore.shared.recipe.table.page.set(1);
			currentStore.shared.guest.filterVisibility.set(false);
			currentStore.shared.ingredient.filterVisibility.set(false);
			currentStore.shared.guest.select.foodTag.set((prev) => {
				keepLastTag(prev, foodTag);
			});
		},
		onGuestSelectedChange(normalGuest: TNormalGuestId | null) {
			currentStore.shared.guest.id.set(normalGuest);
		},
		onTabSelectionChange(tab: TTab) {
			currentStore.shared.tab.set(tab);
			currentStore.shared.guest.filterVisibility.set(tab === 'guest');
			currentStore.shared.ingredient.filterVisibility.set(
				tab === 'ingredient'
			);
		},
		refreshGuest(normalGuest: TNormalGuestId | null) {
			currentStore.shared.guest.id.set(normalGuest);
			currentStore.shared.tab.set('guest');
			currentStore.shared.guest.filterVisibility.set(true);
			currentStore.shared.recipe.searchValue.set('');
			currentStore.shared.beverage.searchValue.set('');
			currentStore.shared.ingredient.filterVisibility.set(false);
		},
		toggleGuestTabVisibilityState() {
			currentStore.persistence.guest.tabVisibility.set(
				reverseVisibilityState
			);
		},
		toggleIngredientTabVisibilityState() {
			currentStore.persistence.ingredient.tabVisibility.set(
				reverseVisibilityState
			);
		},
	};
}
