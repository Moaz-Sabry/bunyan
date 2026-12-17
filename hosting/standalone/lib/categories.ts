export const workItems = ['أعمال المحارة','أعمال السباكة','أعمال البناء','أعمال الكهرباء','العزل','النقاشة','رواتب'];
export const costKinds = ['مصنعيات','مشتريات'];
export const workOf = (category:string) => {const item=category.split(' — ')[0];return ['رواتب','رواتب جديدة'].includes(item)?'رواتب':item};
export const defaultRecipientOptionalItems = ['مصروفات إدارية','خدمات'];
export const isRecipientOptionalExpense = (category:string,settings:Record<string,boolean>={}) => settings[workOf(category)]===true||defaultRecipientOptionalItems.includes(workOf(category));
export const kindOf = (category:string) => workOf(category)==='رواتب'?'رواتب':category.split(' — ')[1] || '';
export const kindsFor = (item:string,settings:Record<string,string[]>={}) => Array.isArray(settings[workOf(item)])&&settings[workOf(item)].length?settings[workOf(item)]:workOf(item)==='رواتب'?['مصروف']:costKinds;
export const categoryFor = (item:string,kind:string) => !kind||kind==='مصروف'||workOf(item)==='رواتب'?workOf(item):`${item} — ${kind}`;
export const categories = workItems.flatMap(item => kindsFor(item).map(kind => categoryFor(item,kind)));
export const uniqueWorkItems = (items:string[]) => Array.from(new Set(items.map(workOf)));

export const availableWorkItems=(custom:{name:string,deletedAt?:string|null}[])=>uniqueWorkItems([...workItems,...custom.filter(c=>!c.deletedAt).map(c=>c.name)]).filter(name=>!custom.some(c=>workOf(c.name)===name&&c.deletedAt));

