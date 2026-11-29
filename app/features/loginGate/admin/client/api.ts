import { fetchAdminApiResult } from '@/features/admin/client/api';
import type {
	IAdminLoginGateData,
	IAdminLoginGatePatchBody,
	IAdminLoginGateResetBody,
} from '@/features/loginGate/contracts';

import { createJsonRequestInit } from '@/infrastructure/http/client/createJsonRequestInit';

const LOGIN_GATE_ADMIN_PATH = '/api/v1/admin/access/login-gate';

export function updateAdminLoginGate(
	body: IAdminLoginGatePatchBody,
	csrfToken: string
) {
	return fetchAdminApiResult<IAdminLoginGateData>(
		LOGIN_GATE_ADMIN_PATH,
		createJsonRequestInit('PATCH', body, csrfToken)
	);
}

export function resetAdminLoginGate(
	body: IAdminLoginGateResetBody,
	csrfToken: string
) {
	return fetchAdminApiResult<IAdminLoginGateData>(
		`${LOGIN_GATE_ADMIN_PATH}/reset`,
		createJsonRequestInit('POST', body, csrfToken)
	);
}

export function resetAllAdminLoginGate(csrfToken: string) {
	return fetchAdminApiResult<IAdminLoginGateData>(
		`${LOGIN_GATE_ADMIN_PATH}/reset`,
		createJsonRequestInit('POST', {}, csrfToken)
	);
}
