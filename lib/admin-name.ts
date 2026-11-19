import {env} from './runtime-env';
export function administratorName(){return env.PROJECT_ADMIN_DISPLAY_NAME?.trim()||env.PROJECT_ADMIN_USERNAME?.trim()||'إدارة المشروع'}
