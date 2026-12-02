import type { ILoginGatePublicPolicy } from '@/domain/loginGate/contracts';

export interface IDeploymentMaintenancePublicState {
	expires_at: number;
	id: string;
	level: 'warning';
	message: string;
	started_at: number;
}

export interface ISiteStatusAccountEmailVerification {
	revision: number;
	user_id: string;
}

export interface ISiteStatusData {
	account_email_verification: ISiteStatusAccountEmailVerification | null;
	account_session_valid: boolean | null;
	email_verification_enabled: boolean | null;
	login_gate: ILoginGatePublicPolicy | null;
	maintenance: IDeploymentMaintenancePublicState | null;
	maintenance_available: boolean;
	visitors: number | null;
}
