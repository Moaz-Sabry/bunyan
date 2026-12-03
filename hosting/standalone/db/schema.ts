import { bigint, boolean, pgSchema, text, jsonb, bigserial, type AnyPgColumn } from 'drizzle-orm/pg-core';
const application=pgSchema('bunyan');
export const entries = application.table('entries', {
 createdBy:text('created_by'), createdById:text('created_by_id'), duplicateKey:text('duplicate_key').notNull().default(''), duplicateOverride:bigint('duplicate_override',{mode:'number'}).notNull().default(0),
 id: text('id').primaryKey(), type: text('type').notNull(), date: text('date').notNull(), time:text('time'),
 amount: bigint('amount',{mode:'number'}).notNull(), category: text('category').notNull(), party: text('party').notNull(),
 agreementId:text('agreement_id').references(():AnyPgColumn=>contractorAgreements.id,{onDelete:'restrict'}),
 paymentAllocations:jsonb('payment_allocations').$type<{paymentId:string,amount:number}[]>().notNull().default([]),
 paymentId: text('payment_id').references(():AnyPgColumn=>entries.id, {onDelete:'restrict'}),
 reference:text('reference').unique(), reviewStatus:text('review_status').notNull().default('pending'), reviewedAt:text('reviewed_at'), reviewedBy:text('reviewed_by'), createdAt:text('created_at'), updatedAt:text('updated_at'), updatedBy:text('updated_by'), changeReason:text('change_reason').notNull().default(''), version:bigint('version',{mode:'number'}).notNull().default(0), deletedAt:text('deleted_at'),
 description: text('description').notNull(), method: text('method').notNull(), ref: text('ref').notNull(),
});
export const customItems = application.table('custom_items', {
 id: text('id').primaryKey(), name:text('name').notNull().unique(),
});
export const projectLock = application.table('project_lock', {
 id:bigint('id',{mode:'number'}).primaryKey(), salt:text('salt').notNull(), passwordHash:text('password_hash').notNull(),
 failures:bigint('failures',{mode:'number'}).notNull().default(0), lockedUntil:bigint('locked_until',{mode:'number'}).notNull().default(0),
});
export const projectSessions = application.table('project_sessions', {
 userId:text('user_id'), tokenHash:text('token_hash').primaryKey(), expires:bigint('expires',{mode:'number'}).notNull(), role:text('role').notNull().default('admin'),deviceId:text('device_id'),deviceRequired:boolean('device_required').notNull().default(true),
});

export const viewerAttempts=application.table('viewer_attempts',{id:bigint('id',{mode:'number'}).primaryKey(),failures:bigint('failures',{mode:'number'}).notNull().default(0),lockedUntil:bigint('locked_until',{mode:'number'}).notNull().default(0)});
export const namedAdminPassword=application.table('named_admin_password',{id:bigint('id',{mode:'number'}).primaryKey(),salt:text('salt').notNull(),passwordHash:text('password_hash').notNull()});

export const attachments = application.table('attachments', {
 id:text('id').primaryKey(), entryId:text('entry_id').notNull().references(()=>entries.id,{onDelete:'cascade'}),
 objectKey:text('object_key').notNull().unique(), name:text('name').notNull(), mime:text('mime').notNull(), size:bigint('size',{mode:'number'}).notNull(),
});

export const entryReferences=application.table('entry_references',{seq:bigserial('seq',{mode:'number'}).primaryKey(),entryId:text('entry_id').notNull().unique()});
export const auditEvents=application.table('audit_events',{id:text('id').primaryKey(),entryId:text('entry_id').notNull(),action:text('action').notNull(),actorId:text('actor_id'),metadataJson:text('metadata_json'),occurredAt:text('occurred_at').notNull(),actorName:text('actor_name').notNull(),reason:text('reason').notNull().default(''),beforeJson:text('before_json'),afterJson:text('after_json')});

export const workBudgets=application.table('work_budgets',{
 workItem:text('work_item').primaryKey(),labor:bigint('labor',{mode:'number'}).notNull(),materials:bigint('materials',{mode:'number'}).notNull(),
 version:bigint('version',{mode:'number'}).notNull().default(0),updatedAt:text('updated_at').notNull(),updatedBy:text('updated_by').notNull(),
});
export const contractorAgreements=application.table('contractor_agreements',{
 id:text('id').primaryKey(),party:text('party').notNull(),workItem:text('work_item').notNull(),kind:text('kind').notNull(),
 agreed:bigint('agreed',{mode:'number'}).notNull(),notes:text('notes').notNull().default(''),version:bigint('version',{mode:'number'}).notNull().default(0),createdAt:text('created_at').notNull(),updatedAt:text('updated_at').notNull(),
});
export const entryComments=application.table('entry_comments',{
 id:text('id').primaryKey(),entryId:text('entry_id').notNull().references(()=>entries.id,{onDelete:'cascade'}),
 body:text('body').notNull(),authorRole:text('author_role').notNull(),authorName:text('author_name').notNull(),createdAt:text('created_at').notNull(),
});

export const projectUsers=application.table('project_users',{
 id:text('id').primaryKey(),username:text('username').notNull().unique(),name:text('name').notNull(),
 salt:text('salt').notNull(),passwordHash:text('password_hash').notNull(),
 canAdd:boolean('can_add').notNull().default(false),canEdit:boolean('can_edit').notNull().default(false),
 active:boolean('active').notNull().default(true),failures:bigint('failures',{mode:'number'}).notNull().default(0),lockedUntil:bigint('locked_until',{mode:'number'}).notNull().default(0),
 createdAt:text('created_at').notNull(),updatedAt:text('updated_at').notNull(),
});
export const legacyOwnerAccess=application.table('legacy_owner_access',{
 id:bigint('id',{mode:'number'}).primaryKey(),name:text('name').notNull().default('المالك'),canAdd:boolean('can_add').notNull().default(true),canEdit:boolean('can_edit').notNull().default(true),active:boolean('active').notNull().default(true),
});

// Directory records can be archived without touching financial history.
export const catalogItems=application.table('catalog_items',{
 id:text('id').primaryKey(),kind:text('kind').notNull(),name:text('name').notNull(),
 deletedAt:text('deleted_at'),createdAt:text('created_at').notNull(),updatedAt:text('updated_at').notNull(),
});
export const adminCredentialRevision=application.table('admin_credential_revision',{id:bigint('id',{mode:'number'}).primaryKey(),revision:text('revision').notNull()});
export const attachmentObjects=application.table('attachment_objects',{objectKey:text('object_key').primaryKey(),dataBase64:text('data_base64').notNull(),sha256:text('sha256').notNull(),size:bigint('size',{mode:'number'}).notNull()});
export const loginBuckets=application.table('login_buckets',{key:text('key').primaryKey(),attempts:bigint('attempts',{mode:'number'}).notNull(),startedAt:bigint('started_at',{mode:'number'}).notNull()});
export const accountCredentials=application.table('account_credentials',{subject:text('subject').primaryKey(),salt:text('salt').notNull(),passwordHash:text('password_hash').notNull(),configuration:text('configuration').notNull()});
export const ledgerState=application.table('ledger_state',{id:bigint('id',{mode:'number'}).primaryKey(),revision:bigint('revision',{mode:'number'}).notNull()});
export const referenceCounter=application.table('reference_counter',{id:bigint('id',{mode:'number'}).primaryKey(),nextValue:bigint('next_value',{mode:'number'}).notNull()});

export const passkeys=application.table('passkeys',{id:text('id').primaryKey(),userId:text('user_id').notNull(),publicKey:text('public_key').notNull(),counter:bigint('counter',{mode:'number'}).notNull(),credentialVersion:text('credential_version').notNull(),createdAt:text('created_at').notNull(),deviceId:text('device_id')});
export const passkeyChallenges=application.table('passkey_challenges',{id:text('id').primaryKey(),challenge:text('challenge').notNull(),purpose:text('purpose').notNull(),userId:text('user_id'),credentialVersion:text('credential_version'),expires:bigint('expires',{mode:'number'}).notNull()});

export const projectNotifications=application.table('project_notifications',{id:text('id').primaryKey(),entryId:text('entry_id'),type:text('type').notNull(),amount:bigint('amount',{mode:'number'}).notNull(),date:text('date').notNull(),description:text('description').notNull(),party:text('party').notNull(),balanceAfter:bigint('balance_after',{mode:'number'}),balancePending:boolean('balance_pending').notNull().default(false),version:bigint('version',{mode:'number'}).notNull(),deleted:boolean('deleted').notNull().default(false),updatedAt:text('updated_at').notNull()});
export const pushSubscriptions=application.table('push_subscriptions',{id:text('id').primaryKey(),userId:text('user_id').notNull(),sessionHash:text('session_hash').notNull(),endpoint:text('endpoint').notNull(),p256dh:text('p256dh').notNull(),auth:text('auth').notNull(),createdAt:text('created_at').notNull(),deviceId:text('device_id')});
export const pushDeliveries=application.table('push_deliveries',{id:text('id').primaryKey(),notificationId:text('notification_id').notNull(),subscriptionId:text('subscription_id').notNull(),version:bigint('version',{mode:'number'}).notNull(),deliveredVersion:bigint('delivered_version',{mode:'number'}).notNull().default(0),claimedUntil:bigint('claimed_until',{mode:'number'}).notNull().default(0)});

export const notificationStates=application.table('notification_states',{id:text('id').primaryKey(),userId:text('user_id').notNull(),notificationId:text('notification_id').notNull(),readVersion:bigint('read_version',{mode:'number'}).notNull().default(0),dismissedVersion:bigint('dismissed_version',{mode:'number'}).notNull().default(0)});


export const accountDevices=application.table('account_devices',{
 id:text('id').primaryKey(),userId:text('user_id').notNull(),name:text('name').notNull(),
 device:text('device').notNull(),browser:text('browser').notNull(),os:text('os').notNull(),model:text('model').notNull(),city:text('city'),country:text('country'),ip:text('ip'),
 firstSeenAt:text('first_seen_at').notNull(),lastSeenAt:text('last_seen_at').notNull(),lastLoginAt:text('last_login_at'),lastLoginMethod:text('last_login_method'),lastPasskeyId:text('last_passkey_id'),
 permission:text('permission').notNull().default('unknown'),permissionCheckedAt:text('permission_checked_at'),
 approvalStatus:text('approval_status').notNull().default('pending'),approvalVersion:bigint('approval_version',{mode:'number'}).notNull().default(0),requestedAt:text('requested_at'),decidedAt:text('decided_at'),decidedBy:text('decided_by'),
});
