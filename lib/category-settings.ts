import {getDb} from '../db';
import {catalogItems} from '../db/schema';
import {eq} from 'drizzle-orm';
import {kindsFor,workOf} from './categories';
export type CategorySetting={kinds:string[],recipientOptional?:boolean};
export function parseCategorySetting(raw:string):CategorySetting|null{try{const v=JSON.parse(raw);return Array.isArray(v.kinds)&&v.kinds.length>0&&v.kinds.length<=12&&v.kinds.every((s:unknown)=>typeof s==='string'&&s.length>0&&s.length<=60)?{kinds:v.kinds,recipientOptional:v.recipientOptional===true}:null}catch{return null}}
export async function savedCategoryKinds(name:string){const [v]=await getDb().select().from(catalogItems).where(eq(catalogItems.id,'category-config:'+workOf(name)));return v&&!v.deletedAt?parseCategorySetting(v.name)?.kinds||kindsFor(name):kindsFor(name)}
export async function savedCategoryRecipientOptional(name:string){const [v]=await getDb().select().from(catalogItems).where(eq(catalogItems.id,'category-config:'+workOf(name)));return v&&!v.deletedAt?parseCategorySetting(v.name)?.recipientOptional===true:false}

