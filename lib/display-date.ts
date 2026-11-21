export function displayDate(value:string){const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(value);return m?Number(m[3])+'/'+Number(m[2])+'/'+m[1]:value}
