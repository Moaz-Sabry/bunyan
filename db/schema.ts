import { integer, sqliteTable, text, type AnySQLiteColumn } from 'drizzle-orm/sqlite-core';
export const entries = sqliteTable('entries', {
 createdBy:text('created_by'), createdById:text('created_by_id'), duplicateKey:text('duplicate_key').notNull().default(''), duplicateOverride:integer('duplicate_override').notNull().default(0),
 id: text('id').primaryKey(), type: text('type').notNull(), date: text('date').notNull(), time:text('time'),
 amount: integer('amount').notNull(), category: text('category').notNull(), party: text('party').notNull(),
 agreementId:text('agreement_id').references(():AnySQLiteColumn=>contractorAgreements.id,{onDelete:'restrict'}),
 paymentAllocations:text('payment_allocations',{mode:'json'}).$type<{paymentId:string,amount:number}[]>().notNull().default([]),
 paymentId: text('payment_id').references(():AnySQLiteColumn=>entries.id, {onDelete:'restrict'}),
 reference:text('reference').unique(), reviewStatus:text('review_status').notNull().default('pending'), reviewedAt:text('reviewed_at'), reviewedBy:text('reviewed_by'), createdAt:text('created_at'), updatedAt:text('updated_at'), updatedBy:text('updated_by'), changeReason:text('change_reason').notNull().default(''), version:integer('version').notNull().default(0), deletedAt:text('deleted_at'),
 description: text('description').notNull(), method: text('method').notNull(), ref: text('ref').notNull(),
});
export const customItems = sqliteTable('custom_items', {
 id: text('id').primaryKey(), name:text('name').notNull().unique(),
});
export const projectLock = sqliteTable('project_lock', {
 id:integer('id').primaryKey(), salt:text('salt').notNull(), passwordHash:text('password_hash').notNull(),
 failures:integer('failures').notNull().default(0), lockedUntil:integer('locked_until').notNull().default(0),
});
export const projectSessions = sqliteTable('project_sessions', {
 userId:text('user_id'), tokenHash:text('token_hash').primaryKey(), expires:integer('expires').notNull(), role:text('role').notNull().default('admin'),deviceId:text('device_id'),deviceRequired:integer('device_required',{mode:'boolean'}).notNull().default(true),
});

export const viewerAttempts=sqliteTable('viewer_attempts',{id:integer('id').primaryKey(),failures:integer('failures').notNull().default(0),lockedUntil:integer('locked_until').notNull().default(0)});
export const namedAdminPassword=sqliteTable('named_admin_password',{id:integer('id').primaryKey(),salt:text('salt').notNull(),passwordHash:text('password_hash').notNull()});

export const attachments = sqliteTable('attachments', {
 id:text('id').primaryKey(), entryId:text('entry_id').notNull().references(()=>entries.id,{onDelete:'cascade'}),
 objectKey:text('object_key').notNull().unique(), name:text('name').notNull(), mime:text('mime').notNull(), size:integer('size').notNull(),
});

export const entryReferences=sqliteTable('entry_references',{seq:integer('seq').primaryKey({autoIncrement:true}),entryId:text('entry_id').notNull().unique()});
export const auditEvents=sqliteTable('audit_events',{id:text('id').primaryKey(),entryId:text('entry_id').notNull(),action:text('action').notNull(),actorId:text('actor_id'),metadataJson:text('metadata_json'),occurredAt:text('occurred_at').notNull(),actorName:text('actor_name').notNull(),reason:text('reason').notNull().default(''),beforeJson:text('before_json'),afterJson:text('after_json')});

export const workBudgets=sqliteTable('work_budgets',{
 workItem:text('work_item').primaryKey(),labor:integer('labor').notNull(),materials:integer('materials').notNull(),
 version:integer('version').notNull().default(0),updatedAt:text('updated_at').notNull(),updatedBy:text('updated_by').notNull(),
});
export const contractorAgreements=sqliteTable('contractor_agreements',{
 id:text('id').primaryKey(),party:text('party').notNull(),workItem:text('work_item').notNull(),kind:text('kind').notNull(),
 agreed:integer('agreed').notNull(),notes:text('notes').notNull().default(''),version:integer('version').notNull().default(0),createdAt:text('created_at').notNull(),updatedAt:text('updated_at').notNull(),
});
export const entryComments=sqliteTable('entry_comments',{
 id:text('id').primaryKey(),entryId:text('entry_id').notNull().references(()=>entries.id,{onDelete:'cascade'}),
 body:text('body').notNull(),authorRole:text('author_role').notNull(),authorName:text('author_name').notNull(),createdAt:text('created_at').notNull(),
});

export const projectUsers=sqliteTable('project_users',{
 id:text('id').primaryKey(),username:text('username').notNull().unique(),name:text('name').notNull(),
 salt:text('salt').notNull(),passwordHash:text('password_hash').notNull(),
 canAdd:integer('can_add',{mode:'boolean'}).notNull().default(false),canEdit:integer('can_edit',{mode:'boolean'}).notNull().default(false),
 active:integer('active',{mode:'boolean'}).notNull().default(true),failures:integer('failures').notNull().default(0),lockedUntil:integer('locked_until').notNull().default(0),
 createdAt:text('created_at').notNull(),updatedAt:text('updated_at').notNull(),
});
export const legacyOwnerAccess=sqliteTable('legacy_owner_access',{
 id:integer('id').primaryKey(),name:text('name').notNull().default('المالك'),canAdd:integer('can_add',{mode:'boolean'}).notNull().default(true),canEdit:integer('can_edit',{mode:'boolean'}).notNull().default(true),active:integer('active',{mode:'boolean'}).notNull().default(true),
});

// Directory records can be archived without touching financial history.
export const catalogItems=sqliteTable('catalog_items',{
 id:text('id').primaryKey(),kind:text('kind').notNull(),name:text('name').notNull(),
 deletedAt:text('deleted_at'),createdAt:text('created_at').notNull(),updatedAt:text('updated_at').notNull(),
});
export const adminCredentialRevision=sqliteTable('admin_credential_revision',{id:integer('id').primaryKey(),revision:text('revision').notNull()});
export const migrationControl=sqliteTable('migration_control',{id:integer('id').primaryKey(),frozen:integer('frozen',{mode:'boolean'}).notNull(),updatedAt:text('updated_at').notNull()});

export const loginBuckets=sqliteTable('login_buckets',{key:text('key').primaryKey(),attempts:integer('attempts').notNull(),startedAt:integer('started_at').notNull()});
export const accountCredentials=sqliteTable('account_credentials',{subject:text('subject').primaryKey(),salt:text('salt').notNull(),passwordHash:text('password_hash').notNull(),configuration:text('configuration').notNull()});
export const ledgerState=sqliteTable('ledger_state',{id:integer('id').primaryKey(),revision:integer('revision').notNull()});
export const referenceCounter=sqliteTable('reference_counter',{id:integer('id').primaryKey(),nextValue:integer('next_value').notNull()});

export const passkeys=sqliteTable('passkeys',{id:text('id').primaryKey(),userId:text('user_id').notNull(),publicKey:text('public_key').notNull(),counter:integer('counter').notNull(),credentialVersion:text('credential_version').notNull(),createdAt:text('created_at').notNull(),deviceId:text('device_id')});
export const passkeyChallenges=sqliteTable('passkey_challenges',{id:text('id').primaryKey(),challenge:text('challenge').notNull(),purpose:text('purpose').notNull(),userId:text('user_id'),credentialVersion:text('credential_version'),expires:integer('expires').notNull()});

export const projectNotifications=sqliteTable('project_notifications',{id:text('id').primaryKey(),entryId:text('entry_id'),type:text('type').notNull(),amount:integer('amount').notNull(),date:text('date').notNull(),description:text('description').notNull(),party:text('party').notNull(),balanceAfter:integer('balance_after'),balancePending:integer('balance_pending',{mode:'boolean'}).notNull().default(false),version:integer('version').notNull(),deleted:integer('deleted',{mode:'boolean'}).notNull().default(false),updatedAt:text('updated_at').notNull()});
export const pushSubscriptions=sqliteTable('push_subscriptions',{id:text('id').primaryKey(),userId:text('user_id').notNull(),sessionHash:text('session_hash').notNull(),endpoint:text('endpoint').notNull(),p256dh:text('p256dh').notNull(),auth:text('auth').notNull(),createdAt:text('created_at').notNull(),deviceId:text('device_id')});
export const pushDeliveries=sqliteTable('push_deliveries',{id:text('id').primaryKey(),notificationId:text('notification_id').notNull(),subscriptionId:text('subscription_id').notNull(),version:integer('version').notNull(),deliveredVersion:integer('delivered_version').notNull().default(0),claimedUntil:integer('claimed_until').notNull().default(0)});

export const notificationStates=sqliteTable('notification_states',{id:text('id').primaryKey(),userId:text('user_id').notNull(),notificationId:text('notification_id').notNull(),readVersion:integer('read_version').notNull().default(0),dismissedVersion:integer('dismissed_version').notNull().default(0)});


export const accountDevices=sqliteTable('account_devices',{
 id:text('id').primaryKey(),userId:text('user_id').notNull(),name:text('name').notNull(),
 device:text('device').notNull(),browser:text('browser').notNull(),os:text('os').notNull(),model:text('model').notNull(),city:text('city'),country:text('country'),ip:text('ip'),
 firstSeenAt:text('first_seen_at').notNull(),lastSeenAt:text('last_seen_at').notNull(),lastLoginAt:text('last_login_at'),lastLoginMethod:text('last_login_method'),lastPasskeyId:text('last_passkey_id'),
 permission:text('permission').notNull().default('unknown'),permissionCheckedAt:text('permission_checked_at'),
 approvalStatus:text('approval_status').notNull().default('pending'),approvalVersion:integer('approval_version').notNull().default(0),requestedAt:text('requested_at'),decidedAt:text('decided_at'),decidedBy:text('decided_by'),
});
