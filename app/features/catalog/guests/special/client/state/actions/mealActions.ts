import type { TBeverageId } from '@/domain/data/beverages/types';
import type { TSpecialGuestId } from '@/domain/data/guests/special/types';
import type { TIngredientId } from '@/domain/data/ingredients/types';
import type { TBeverageTagId } from '@/domain/data/tags/types';
import { evaluateSpecialGuestMeal } from '@/domain/evaluation/specialGuestMeal';
import type { ISpecialGuestSavedMeal } from '@/domain/meals/types';

import type { TSpecialGuestStoreActionContext } from '@/features/catalog/guests/special/client/state/actionContext';
import {
	specialGuestBeverageCatalog as beverageCatalog,
	specialGuestFoodCatalog as foodCatalog,
	specialGuestIngredientCatalog as ingredientCatalog,
	specialGuestCatalog,
	type specialGuestInitialState,
} from '@/features/catalog/guests/special/client/state/initialState';
import { trackSupportMealSave } from '@/features/donations/client/state/supportNudgeStore';
import {
	createMealValueDedupeKey,
	createSpecialGuestRecommendationWorkflowKey,
} from '@/features/donations/client/supportNudgePolicy';
import { markSuggestedMealUserRequest } from '@/features/recommendations/client/state/suggestedMealsUiStore';

import { removeLastElement } from '@/shared/utilities/collections/removeLastElement';

export function createSpecialGuestMealActions(
	currentStore: TSpecialGuestStoreActionContext
) {
	return {
		applySuggestedMeal(
			beverage: TBeverageId | null,
			meal: ISpecialGuestSavedMeal['food']
		) {
			if (beverage !== null) {
				currentStore.shared.beverage.id.set(beverage);
			}
			currentStore.shared.recipe.data.set(meal);
		},
		evaluateMealResult() {
			const currentSpecialGuest = currentStore.shared.guest.id.get();
			if (currentSpecialGuest === null) {
				return;
			}
			const guest = specialGuestCatalog.getPropsById(currentSpecialGuest);
			const guestOrder = currentStore.shared.guest.order.get();
			const hasMystiaCooker =
				currentStore.shared.guest.hasMystiaCooker.get();
			const isDarkMatter = Boolean(
				currentStore.shared.guest.isDarkMatter.get()
			);
			const beverage = currentStore.shared.beverage.id.get();
			const beverageTags: TBeverageTagId[] =
				beverage === null
					? []
					: beverageCatalog.getPropsById(beverage, 'tags');
			const mealFood = currentStore.shared.recipe.data.get();
			const foodTagsWithTrend =
				currentStore.shared.recipe.tagsWithTrend.get();
			const rating = evaluateSpecialGuestMeal({
				currentBeverageTags: beverageTags,
				currentFoodTagsWithTrend: foodTagsWithTrend,
				currentMealFood: mealFood,
				currentSpecialGuest: guest.id,
				currentSpecialGuestBeverageTags: guest.beverageTags,
				currentSpecialGuestNegativeTags: guest.negativeTags,
				currentSpecialGuestOrder: guestOrder,
				currentSpecialGuestPositiveTags: guest.positiveTags,
				hasMystiaCooker,
				isDarkMatter,
			});
			currentStore.shared.guest.rating.set(rating);
		},
		onIngredientSelectedChange(ingredient: TIngredientId) {
			const mealFood = currentStore.shared.recipe.data.get();
			if (mealFood === null) {
				return;
			}
			markSuggestedMealUserRequest();
			const { recipe } = foodCatalog.getRecipeOwnerById(
				mealFood.recipeId
			);
			currentStore.shared.recipe.data.set((prev) => {
				if (
					prev !== null &&
					recipe.ingredients.length + prev.extraIngredients.length < 5
				) {
					prev.extraIngredients.push(ingredient);
				}
			});
		},
		refreshGuestSelectedItems() {
			currentStore.shared.guest.order.set({
				beverageTag: null,
				foodTag: null,
			});
			currentStore.shared.guest.select.set({
				beverageTag: new Set(),
				foodTag: new Set(),
			});
			currentStore.shared.guest.hasMystiaCooker.set(false);
			currentStore.shared.guest.isDarkMatter.set(null);
			currentStore.shared.guest.rating.set(null);
			currentStore.shared.recipe.data.set(null);
			currentStore.shared.recipe.table.page.set(1);
			currentStore.shared.beverage.id.set(null);
			currentStore.shared.beverage.table.page.set(1);
			currentStore.shared.ingredient.filterVisibility.set(false);
			if (currentStore.shared.tab.get() === 'ingredient') {
				if (currentStore.shared.guest.id.get() === null) {
					currentStore.shared.tab.set('guest');
				} else {
					currentStore.shared.tab.set('food');
				}
			}
		},
		removeMealIngredient(ingredient: TIngredientId) {
			markSuggestedMealUserRequest();
			currentStore.shared.recipe.data.set((prev) => {
				if (prev !== null) {
					prev.extraIngredients = removeLastElement(
						prev.extraIngredients,
						ingredient
					);
				}
			});
		},
		replaceAllGuestSavedMeals(
			meals: typeof specialGuestInitialState.persistence.meals
		) {
			currentStore.persistence.meals.set(meals);
		},
		replaceGuestSavedMeals(
			guest: TSpecialGuestId,
			meals: ReadonlyArray<ISpecialGuestSavedMeal>
		) {
			currentStore.persistence.meals[guest]?.set([...meals]);
		},
		saveMealResult() {
			const currentSpecialGuest = currentStore.shared.guest.id.get();
			const beverage = currentStore.shared.beverage.id.get();
			const mealFood = currentStore.shared.recipe.data.get();
			if (
				currentSpecialGuest === null ||
				beverage === null ||
				mealFood === null
			) {
				return;
			}
			const { extraIngredients, recipeId } = mealFood;
			const guestOrder = currentStore.shared.guest.order.get();
			const hasMystiaCooker =
				currentStore.shared.guest.hasMystiaCooker.get();
			const isDarkMatter = currentStore.shared.guest.isDarkMatter.get();
			const saveObject: ISpecialGuestSavedMeal = {
				beverage,
				food: { extraIngredients: [...extraIngredients], recipeId },
				hasMystiaCooker,
				order:
					hasMystiaCooker && !isDarkMatter
						? { beverageTag: null, foodTag: null }
						: {
								beverageTag: guestOrder.beverageTag,
								foodTag: guestOrder.foodTag,
							},
			};
			currentStore.persistence.meals.set((prev) => {
				(prev[currentSpecialGuest] ??= []).push(saveObject);
			});
			const recommendationWorkflowKey =
				guestOrder.foodTag !== null && guestOrder.beverageTag !== null
					? createSpecialGuestRecommendationWorkflowKey({
							beverageTag: guestOrder.beverageTag,
							foodTag: guestOrder.foodTag,
							hasMystiaCooker,
							specialGuest: currentSpecialGuest,
						})
					: undefined;
			trackSupportMealSave({
				dedupeKey: createMealValueDedupeKey({
					beverageId: beverage,
					beverageTag: saveObject.order.beverageTag,
					foodTag: saveObject.order.foodTag,
					guestId: currentSpecialGuest,
					hasMystiaCooker,
					ingredientIds: extraIngredients,
					isDarkMatter: Boolean(isDarkMatter),
					kind: 'special',
					recipeId,
				}),
				...(recommendationWorkflowKey === undefined
					? {}
					: { recommendationWorkflowKey }),
			});
		},
		selectSavedMeal(meal: ISpecialGuestSavedMeal) {
			currentStore.shared.guest.hasMystiaCooker.set(meal.hasMystiaCooker);
			currentStore.shared.guest.order.set(meal.order);
			currentStore.shared.beverage.id.set(meal.beverage);
			currentStore.shared.recipe.data.set(meal.food);
		},
		toggleMystiaCooker() {
			markSuggestedMealUserRequest();
			const hasMystiaCooker =
				currentStore.shared.guest.hasMystiaCooker.get();
			currentStore.shared.guest.hasMystiaCooker.set(!hasMystiaCooker);
		},
		updateFoodTagsWithTrend() {
			const mealFood = currentStore.shared.recipe.data.get();
			if (mealFood === null) {
				currentStore.shared.recipe.tagsWithTrend.set([]);
			} else {
				const { extraIngredients, recipeId } = mealFood;
				const { food, recipe } =
					foodCatalog.getRecipeOwnerById(recipeId);
				const extraTags = extraIngredients.flatMap((extraIngredient) =>
					ingredientCatalog.getIngredientTags(extraIngredient)
				);
				const popularTrend =
					currentStore.shared.guest.popularTrend.get();
				const isFamousShop = currentStore.shared.guest.famousShop.get();
				const composedFoodTags =
					foodCatalog.composeFoodTagsWithPopularTrend(
						recipe.ingredients,
						extraIngredients,
						food.positiveTags,
						extraTags,
						popularTrend
					);
				const foodTagsWithTrend =
					foodCatalog.calculateFoodTagsWithTrend(
						composedFoodTags,
						popularTrend,
						isFamousShop
					);
				currentStore.shared.recipe.tagsWithTrend.set(foodTagsWithTrend);
			}
		},
	};
}
