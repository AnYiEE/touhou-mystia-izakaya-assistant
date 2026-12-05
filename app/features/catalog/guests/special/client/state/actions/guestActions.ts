import type { TSpecialGuestId } from '@/domain/data/guests/special/types';
import type { TBeverageTagId, TFoodTagId } from '@/domain/data/tags/types';

import type { TTab } from '@/features/catalog/guests/shared/contracts';
import { keepLastTag } from '@/features/catalog/guests/shared/state/keepLastTag';
import { reverseVisibilityState } from '@/features/catalog/guests/shared/state/tabVisibility';
import type { TSpecialGuestStoreActionContext } from '@/features/catalog/guests/special/client/state/actionContext';
import { markSuggestedMealUserRequest } from '@/features/recommendations/client/state/suggestedMealsUiStore';

export function createSpecialGuestGuestActions(
	currentStore: TSpecialGuestStoreActionContext
) {
	return {
		onGuestFilterBeverageTag(
			tag: TBeverageTagId,
			hasMystiaCooker: boolean,
			shouldActivateTab = true
		) {
			if (shouldActivateTab) {
				currentStore.shared.tab.set('beverage');
				currentStore.shared.beverage.table.page.set(1);
				currentStore.shared.guest.filterVisibility.set(false);
				currentStore.shared.ingredient.filterVisibility.set(false);
			}
			currentStore.shared.guest.select.beverageTag.set((prev) => {
				keepLastTag(prev, tag, {
					hasMystiaCooker,
					orderTag: currentStore.shared.guest.order.beverageTag.get(),
				});
			});
		},
		onGuestFilterFoodTag(
			tag: TFoodTagId,
			hasMystiaCooker: boolean,
			shouldActivateTab = true
		) {
			if (shouldActivateTab) {
				currentStore.shared.tab.set('food');
				currentStore.shared.recipe.table.page.set(1);
				currentStore.shared.guest.filterVisibility.set(false);
				currentStore.shared.ingredient.filterVisibility.set(false);
			}
			currentStore.shared.guest.select.foodTag.set((prev) => {
				keepLastTag(prev, tag, {
					hasMystiaCooker,
					orderTag: currentStore.shared.guest.order.foodTag.get(),
				});
			});
		},
		onGuestOrderBeverageTag(tag: TBeverageTagId) {
			markSuggestedMealUserRequest();
			currentStore.shared.guest.order.beverageTag.set((prev) =>
				prev === tag ? null : tag
			);
		},
		onGuestOrderFoodTag(tag: TFoodTagId) {
			markSuggestedMealUserRequest();
			currentStore.shared.guest.order.foodTag.set((prev) =>
				prev === tag ? null : tag
			);
		},
		onGuestSelectedChange(specialGuest: TSpecialGuestId | null) {
			markSuggestedMealUserRequest();
			currentStore.shared.guest.id.set(specialGuest);
		},
		onTabSelectionChange(tab: TTab) {
			currentStore.shared.tab.set(tab);
			currentStore.shared.guest.filterVisibility.set(tab === 'guest');
			currentStore.shared.ingredient.filterVisibility.set(
				tab === 'ingredient'
			);
		},
		openGuest(specialGuest: TSpecialGuestId) {
			currentStore.shared.guest.id.set(specialGuest);
			currentStore.shared.tab.set('guest');
			currentStore.shared.guest.filterVisibility.set(true);
		},
		refreshGuest(specialGuest: TSpecialGuestId | null) {
			currentStore.shared.guest.id.set(specialGuest);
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
