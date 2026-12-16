import { type Kysely } from 'kysely';

import type { TDatabase } from '@/infrastructure/database/schema';

import { migrateAccountTables } from './account';
import { migrateAnnouncementTables } from './announcements';
import { migrateEmailIdentity } from './emailIdentity';
import { migrateEmailVerificationTables } from './emailVerification';
import { migrateFeatureAccessTables } from './featureAccess';
import { migrateLoginGateTables } from './loginGate';
import { migrateOAuthTables } from './oauth';
import { migrateSiteRuntimeStateTable } from './siteStatus';

export async function migrateApplicationDatabase(database: Kysely<TDatabase>) {
	await migrateAccountTables(database);
	await migrateFeatureAccessTables(database);
	await migrateAnnouncementTables(database);
	await migrateEmailVerificationTables(database);
	await migrateOAuthTables(database);
	await migrateEmailIdentity(database);
	await migrateSiteRuntimeStateTable(database);
	await migrateLoginGateTables(database);
}
