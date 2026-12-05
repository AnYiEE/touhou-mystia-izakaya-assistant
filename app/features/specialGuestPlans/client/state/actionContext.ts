import { type State } from '@davstack/store';

import type { TBeverageId } from '@/domain/data/beverages/types';
import type { TFoodId } from '@/domain/data/foods/types';
import type { TSpecialGuestId } from '@/domain/data/guests/special/types';
import type { TIngredientId } from '@/domain/data/ingredients/types';
import type { TDlc } from '@/domain/data/shared/types';
import type { ISpecialGuestSavedMeal } from '@/domain/meals/types';
import { type TRecommendationSortProfile } from '@/domain/recommendations/sortProfiles';
import type { IPopularTrend } from '@/domain/trends/types';

import type { ISpecialGuestPlansState } from '@/features/specialGuestPlans/contracts';

export interface ISpecialGuestPlansStoreContext {
	persistence: {
		meals: State<
			Partial<Record<TSpecialGuestId, ISpecialGuestSavedMeal[]>>
		>;
		plans: State<ISpecialGuestPlansState>;
	};
	shared: {
		beverage: { table: { hiddenBeverages: State<Set<TBeverageId>> } };
		catalogLocalizationRevision: State<number>;
		drawer: State<{
			expandedSpecialGuests: Set<TSpecialGuestId>;
			isControlsCollapsed: boolean;
			isOpen: boolean;
			sortProfileOverride: TRecommendationSortProfile | null;
		}>;
		guest: {
			famousShop: State<boolean>;
			popularTrend: State<IPopularTrend>;
		};
		hiddenItems: { dlcs: State<Set<TDlc>> };
		recipe: {
			table: {
				hiddenFoods: State<Set<TFoodId>>;
				hiddenIngredients: State<Set<TIngredientId>>;
			};
		};
	};
}
