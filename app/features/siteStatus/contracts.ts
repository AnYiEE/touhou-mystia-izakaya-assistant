import type { ILoginGatePublicPolicy } from '@/domain/loginGate/contracts';

export interface IDeploymentMaintenancePublicState {
	expires_at: number;
	id: string;
	level: 'warning';
	message: string;
	started_at: number;
}

export interface ISiteStatusData {
	login_gate: ILoginGatePublicPolicy | null;
	maintenance: IDeploymentMaintenancePublicState | null;
	maintenance_available: boolean;
	visitors: number | null;
}
