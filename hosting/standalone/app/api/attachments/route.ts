const disabled=()=>Response.json({error:'النسخة الحالية بدون صور مستندات.'},{status:410});
export const GET=disabled;export const POST=disabled;export const DELETE=disabled;
