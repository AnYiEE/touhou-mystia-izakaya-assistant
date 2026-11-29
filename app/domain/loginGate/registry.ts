import type { TLoginGateModuleKey } from './contracts';

export const LOGIN_GATE_LIMIT_MAX = 2048;
export const LOGIN_GATE_WINDOW_SECONDS_MAX = 31_536_000;
export const LOGIN_GATE_WINDOW_SECONDS_INFINITE = 0;
export const LOGIN_GATE_WINDOW_SECONDS_MIN = LOGIN_GATE_WINDOW_SECONDS_INFINITE;
export const LOGIN_GATE_DEFAULT_WINDOW_SECONDS = 86_400;

export const LOGIN_GATE_MODULE_KEYS = [
	'catalog.itemDetails',
	'guest.details',
	'recommendation.suggestedMeals',
	'recommendation.specialGuestPlans',
	'meal.save',
] as const satisfies ReadonlyArray<TLoginGateModuleKey>;

export type TLoginGateHostKind =
	'action' | 'catalog-popover' | 'guest-modal' | 'recommendation';

export interface ILoginGateModuleDefinition {
	hostKind: TLoginGateHostKind;
	key: TLoginGateModuleKey;
	label: string;
}

export const LOGIN_GATE_MODULE_DEFINITIONS = [
	{
		hostKind: 'catalog-popover',
		key: 'catalog.itemDetails',
		label: '图鉴详情',
	},
	{ hostKind: 'guest-modal', key: 'guest.details', label: '顾客详情' },
	{
		hostKind: 'recommendation',
		key: 'recommendation.suggestedMeals',
		label: '猜您想要',
	},
	{
		hostKind: 'recommendation',
		key: 'recommendation.specialGuestPlans',
		label: '营业预设自动推荐',
	},
	{ hostKind: 'action', key: 'meal.save', label: '保存套餐' },
] as const satisfies ReadonlyArray<ILoginGateModuleDefinition>;

const LOGIN_GATE_MODULE_KEY_SET: ReadonlySet<string> = new Set(
	LOGIN_GATE_MODULE_KEYS
);

export function checkLoginGateModuleKey(
	value: unknown
): value is TLoginGateModuleKey {
	return typeof value === 'string' && LOGIN_GATE_MODULE_KEY_SET.has(value);
}

export function checkLoginGateLimitCount(value: unknown): value is number {
	return (
		typeof value === 'number' &&
		Number.isSafeInteger(value) &&
		value >= 0 &&
		value <= LOGIN_GATE_LIMIT_MAX
	);
}

export function checkLoginGateWindowSeconds(value: unknown): value is number {
	return (
		typeof value === 'number' &&
		Number.isSafeInteger(value) &&
		value >= LOGIN_GATE_WINDOW_SECONDS_MIN &&
		value <= LOGIN_GATE_WINDOW_SECONDS_MAX
	);
}
