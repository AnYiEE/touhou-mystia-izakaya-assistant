export type TLoginGateModuleKey =
	| 'catalog.itemDetails'
	| 'guest.details'
	| 'meal.save'
	| 'recommendation.specialGuestPlans'
	| 'recommendation.suggestedMeals';

export interface ILoginGateModulePublicPolicy {
	enabled: boolean;
	force_login: boolean;
	limit_count: number;
	revision: number;
	window_seconds: number;
}

export interface ILoginGatePublicPolicy {
	enabled: boolean;
	modules: Record<TLoginGateModuleKey, ILoginGateModulePublicPolicy>;
}
