import type { TNormalGuestId } from '@/domain/data/guests/normal/types';
import type { TIngredientId } from '@/domain/data/ingredients/types';
import { evaluateNormalGuestMeal } from '@/domain/evaluation/normalGuestMeal';
import type { INormalGuestSavedMeal } from '@/domain/meals/types';

import { type TNormalGuestComputedStore } from '@/features/catalog/guests/normal/client/state/createComputedState';
import {
	normalGuestFoodCatalog as foodCatalog,
	normalGuestIngredientCatalog as ingredientCatalog,
	normalGuestCatalog,
	type normalGuestInitialState,
} from '@/features/catalog/guests/normal/client/state/initialState';
import { trackSupportMealSave } from '@/features/donations/client/state/supportNudgeStore';
import { createMealValueDedupeKey } from '@/features/donations/client/supportNudgePolicy';

import { removeLastElement } from '@/shared/utilities/collections/removeLastElement';

export function createNormalGuestMealActions(
	currentStore: TNormalGuestComputedStore
) {
	return {
		evaluateMealResult() {
			const normalGuest = currentStore.shared.guest.id.get();
			if (normalGuest === null) {
				return;
			}
			const normalGuestPositiveTags = normalGuestCatalog.getPropsById(
				normalGuest,
				'positiveTags'
			);
			const mealFoodData = currentStore.shared.recipe.data.get();
			const foodTagsWithTrend =
				currentStore.shared.recipe.tagsWithTrend.get();
			const rating = evaluateNormalGuestMeal({
				currentFoodTagsWithTrend: foodTagsWithTrend,
				currentMealFood: mealFoodData,
				currentNormalGuest: normalGuest,
				currentNormalGuestPositiveTags: normalGuestPositiveTags,
			});
			currentStore.shared.guest.rating.set(rating);
		},
		onIngredientSelectedChange(ingredient: TIngredientId) {
			const mealFood = currentStore.shared.recipe.data.get();
			if (mealFood === null) {
				return;
			}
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
			currentStore.shared.guest.select.set({
				beverageTag: new Set(),
				foodTag: new Set(),
			});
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
			meals: typeof normalGuestInitialState.persistence.meals
		) {
			currentStore.persistence.meals.set(meals);
		},
		replaceGuestSavedMeals(
			guest: TNormalGuestId,
			meals: ReadonlyArray<INormalGuestSavedMeal>
		) {
			currentStore.persistence.meals[guest]?.set([...meals]);
		},
		saveMealResult() {
			const normalGuest = currentStore.shared.guest.id.get();
			const beverage = currentStore.shared.beverage.id.get();
			const mealFoodData = currentStore.shared.recipe.data.get();
			if (normalGuest === null || mealFoodData === null) {
				return;
			}
			const { extraIngredients, recipeId } = mealFoodData;
			const saveObject: INormalGuestSavedMeal = {
				beverage,
				food: { extraIngredients: [...extraIngredients], recipeId },
			};
			currentStore.persistence.meals.set((prev) => {
				(prev[normalGuest] ??= []).push(saveObject);
			});
			trackSupportMealSave({
				dedupeKey: createMealValueDedupeKey({
					beverageId: beverage,
					guestId: normalGuest,
					ingredientIds: extraIngredients,
					kind: 'normal',
					recipeId,
				}),
			});
		},
		selectSavedMeal(meal: INormalGuestSavedMeal) {
			currentStore.shared.beverage.id.set(meal.beverage);
			currentStore.shared.recipe.data.set(meal.food);
		},
		updateFoodTagsWithTrend() {
			const mealFoodData = currentStore.shared.recipe.data.get();
			if (mealFoodData === null) {
				currentStore.shared.recipe.tagsWithTrend.set([]);
			} else {
				const { extraIngredients, recipeId } = mealFoodData;
				const { food, recipe } =
					foodCatalog.getRecipeOwnerById(recipeId);
				const extraIngredientTags = extraIngredients.flatMap(
					(ingredient) =>
						ingredientCatalog.getIngredientTags(ingredient)
				);
				const popularTrend =
					currentStore.shared.guest.popularTrend.get();
				const isFamousShop = currentStore.shared.guest.famousShop.get();
				const composedFoodTags =
					foodCatalog.composeFoodTagsWithPopularTrend(
						recipe.ingredients,
						extraIngredients,
						food.positiveTags,
						extraIngredientTags,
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
