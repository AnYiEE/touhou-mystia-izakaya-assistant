import { type Kysely } from 'kysely';

import type { TDatabase } from '@/infrastructure/database/schema';

import { migrateAccountTables } from './account';
import { migrateAnnouncementTables } from './announcements';
import { migrateEmailVerificationTables } from './emailVerification';
import { migrateFeatureAccessTables } from './featureAccess';
import { migrateLoginGateTables } from './loginGate';
import { migrateSiteRuntimeStateTable } from './siteStatus';
import { migrateSsoTables } from './sso';

export async function migrateApplicationDatabase(database: Kysely<TDatabase>) {
	await migrateAccountTables(database);
	await migrateFeatureAccessTables(database);
	await migrateAnnouncementTables(database);
	await migrateEmailVerificationTables(database);
	await migrateSsoTables(database);
	await migrateSiteRuntimeStateTable(database);
	await migrateLoginGateTables(database);
}
