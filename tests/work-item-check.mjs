import assert from 'node:assert/strict';
import {buildWorkItemSummary} from '../lib/work-item-summary.ts';
const base={date:'2026-11-04',party:'مورد',description:'اختبار',method:'نقدي',ref:''};
const rows=[{...base,id:'1',type:'expense',category:'أعمال المحارة — مصنعيات',amount:100000},{...base,id:'2',type:'expense',category:'أعمال المحارة — مشتريات',amount:250000},{...base,id:'3',type:'due',category:'أعمال المحارة — مصنعيات',amount:90000},{...base,id:'4',type:'income',category:'تمويل المشروع',amount:999999},{...base,id:'5',type:'expense',category:'بند مخصص — مشتريات',amount:5000},{...base,id:'6',type:'expense',category:'بند سابق',amount:1200}];
const groups=buildWorkItemSummary(rows,['أعمال المحارة','أعمال الكهرباء','بند مخصص']);
assert.equal(groups.length,3);assert.equal(groups[0].total,350000);assert.equal(groups[0].labor,100000);assert.equal(groups[0].materials,250000);assert.equal(groups[0].due,90000);assert.equal(groups[0].entries.length,3);assert.equal(groups.some(g=>g.name==='أعمال الكهرباء'),false);assert.equal(groups.find(g=>g.name==='بند سابق').other,1200);assert.equal(groups.find(g=>g.name==='بند مخصص').total,5000);assert.equal(groups.reduce((n,g)=>n+g.total,0),356200);
console.log('PASS: per-item totals, labor/purchases split, details, custom and historical items, unpaid dues and zero-item exclusion.');
