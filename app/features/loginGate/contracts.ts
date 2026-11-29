export type TLoginGateModuleKey =
	| 'catalog.itemDetails'
	| 'guest.details'
	| 'recommendation.suggestedMeals'
	| 'recommendation.specialGuestPlans'
	| 'meal.save';

/**
 * `full`: the host renders exactly as it does without a gate.
 * `preview`: the first sample stays clear and the rest is veiled.
 */
export type TLoginGateMode = 'full' | 'preview';

/** What the hidden remainder of a repeated group consists of. */
export type TLoginGateCountKind = 'dialogues' | 'levels' | 'recommendations';
