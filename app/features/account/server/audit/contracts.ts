import { type TOAuthActorType } from '@/domain/account/contracts';

export interface IAuditLogWriteInput {
	action: string;
	actorId: string | null;
	actorType: TOAuthActorType;
	ipAddress?: string | null;
	metadata?: Record<string, unknown>;
	scope: string;
	targetId: string | null;
	targetType: string;
	userAgent?: string | null;
}
