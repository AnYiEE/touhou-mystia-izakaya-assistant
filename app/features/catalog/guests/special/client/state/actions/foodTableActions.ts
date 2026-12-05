import { type Selection } from '@heroui/table';

import type { TRecipeId } from '@/domain/data/foods/types';

import { applyTableSortChange } from '@/features/catalog/guests/shared/state/applyTableSortChange';
import { type TFoodTableSortDescriptor } from '@/features/catalog/guests/shared/state/guestPersistenceShape';
import { foodTagSelectionAdapter } from '@/features/catalog/guests/shared/state/tagSelectionAdapter';
import type { TSpecialGuestStoreActionContext } from '@/features/catalog/guests/special/client/state/actionContext';
import { markSuggestedMealUserRequest } from '@/features/recommendations/client/state/suggestedMealsUiStore';

export function createSpecialGuestFoodTableActions(
	currentStore: TSpecialGuestStoreActionContext
) {
	return {
		onFoodTableAction(recipe: TRecipeId) {
			const currentMeal = currentStore.shared.recipe.data.get();
			const isMealChanged =
				currentMeal?.recipeId !== recipe ||
				currentMeal.extraIngredients.length > 0;
			if (isMealChanged) {
				markSuggestedMealUserRequest();
				currentStore.shared.recipe.data.set({
					extraIngredients: [],
					recipeId: recipe,
				});
			}
		},
		onFoodTablePageChange(page: number) {
			currentStore.shared.recipe.table.page.set(page);
		},
		onFoodTableSearchValueChange(value: string) {
			currentStore.shared.recipe.searchValue.set(value);
			currentStore.shared.recipe.table.page.set(1);
		},
		onFoodTableSelectedAvailabilityDlcsChange(dlcs: Selection) {
			currentStore.foodTableAvailabilityDlcs.set(dlcs);
			currentStore.shared.recipe.table.page.set(1);
		},
		onFoodTableSelectedCookerTypesChange(cookerTypes: Selection) {
			currentStore.foodTableCookerTypes.set(cookerTypes);
			currentStore.shared.recipe.table.page.set(1);
		},
		onFoodTableSelectedPositiveTagsChange(tags: Selection) {
			currentStore.shared.guest.select.foodTag.set(
				foodTagSelectionAdapter.fromSelection(tags)
			);
			currentStore.shared.recipe.table.page.set(1);
		},
		onFoodTableSortChange(config: TFoodTableSortDescriptor) {
			currentStore.shared.recipe.table.page.set(1);
			const sortConfig = config as Required<TFoodTableSortDescriptor>;
			currentStore.persistence.recipe.table.sortDescriptor.set(
				applyTableSortChange(
					sortConfig,
					currentStore.persistence.recipe.table.sortDescriptor.get()
				)
			);
		},
	};
}
