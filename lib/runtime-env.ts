import {env as runtime} from 'cloudflare:workers';
export const env=runtime as unknown as Record<string,string|undefined>;
