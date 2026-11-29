import type {
	ILoginGateModulePublicPolicy,
	TLoginGateModuleKey,
} from '@/domain/loginGate/contracts';

export type { TLoginGateModuleKey } from '@/domain/loginGate/contracts';

/**
 * `full`: the host renders exactly as it does without a gate.
 * `preview`: the first sample stays clear and the rest is veiled.
 */
export type TLoginGateMode = 'full' | 'preview';

/** What the hidden remainder of a repeated group consists of. */
export type TLoginGateCountKind = 'dialogues' | 'levels' | 'recommendations';

export interface IAdminLoginGateModuleRecord {
	enabled: boolean;
	force_login: boolean;
	gate_key: TLoginGateModuleKey;
	label: string;
	limit_count: number;
	revision: number;
	updated_at: number | null;
	updated_by_admin: string | null;
	window_seconds: number;
}

export interface IAdminLoginGateData {
	enabled: boolean;
	force_login: boolean;
	modules: IAdminLoginGateModuleRecord[];
	updated_at: number | null;
	updated_by_admin: string | null;
}

export interface IAdminLoginGatePatchBody {
	enabled: boolean;
	force_login: boolean;
	modules: Array<
		Pick<
			ILoginGateModulePublicPolicy,
			'enabled' | 'force_login' | 'limit_count' | 'window_seconds'
		> & { gate_key: TLoginGateModuleKey }
	>;
}

export interface IAdminLoginGateResetBody {
	gate_keys?: TLoginGateModuleKey[];
}
