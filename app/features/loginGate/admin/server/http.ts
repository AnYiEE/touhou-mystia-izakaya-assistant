import { type TLoginGateAdminResult } from '@/features/loginGate/server/service';

import {
	createNoStoreErrorResponse,
	createNoStoreJsonResponse,
} from '@/infrastructure/http/server/responses';

export function createLoginGateAdminResultResponse<TData>(
	result: TLoginGateAdminResult<TData>
) {
	return result.status === 'ok'
		? createNoStoreJsonResponse(result.data)
		: createNoStoreErrorResponse('invalid-object-structure', 400);
}
