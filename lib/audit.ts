import {env} from 'cloudflare:workers';
export function auditActor(){const name=(env as unknown as Record<string,unknown>).PROJECT_ADMIN_USERNAME;return typeof name==='string'&&name.trim()?name.trim():'إدارة المشروع'}
