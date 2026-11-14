#!/usr/bin/env python3
"""Validate Bunyan backup v1/v2/v3 and prepare an isolated recovery. No network calls."""
import argparse,csv,json,re,sqlite3,zipfile
from pathlib import Path,PurePosixPath
FIELDS=['id','type','date','amount','category','party','payment_id','description','method','ref','reference','review_status','reviewed_at','reviewed_by','created_at','updated_at','updated_by','change_reason','version','deleted_at','agreement_id','payment_allocations','time']
KEYS=['id','type','date','amount','category','party','paymentId','description','method','ref','reference','reviewStatus','reviewedAt','reviewedBy','createdAt','updatedAt','updatedBy','changeReason','version','deletedAt','agreementId','paymentAllocations','time']
def main():
 p=argparse.ArgumentParser();p.add_argument('archive');p.add_argument('--output',required=True);args=p.parse_args();out=Path(args.output)
 if out.exists() and any(out.iterdir()):raise ValueError('Use an empty output directory.')
 with zipfile.ZipFile(args.archive) as z:
  if z.testzip() is not None:raise ValueError('ZIP checksum error')
  m=json.loads(z.read('backup.json'))
  if m.get('format')!='bunyan-backup' or m.get('version') not in [1,2,3] or m.get('amountUnit')!='piastres':raise ValueError('Unsupported backup format')
  rows,items,files=m['entries'],m['customItems'],m['attachments'];events=m.get('auditEvents',[]);refs=m.get('entryReferences',[]);budgets=m.get('workBudgets',[]);agreements=m.get('contractorAgreements',[]);comments=m.get('entryComments',[])
  if [len(rows),len(items),len(files)]!=[m['counts']['entries'],m['counts']['customItems'],m['counts']['attachments']]:raise ValueError('Counts mismatch')
  if 'auditEvents' in m['counts'] and len(events)!=m['counts']['auditEvents']:raise ValueError('Audit count mismatch')
  for name,values in [('workBudgets',budgets),('contractorAgreements',agreements),('entryComments',comments)]:
   if name in m['counts'] and len(values)!=m['counts'][name]:raise ValueError('Planning count mismatch')
  ids={e['id']:e for e in rows}
  if len(ids)!=len(rows):raise ValueError('Duplicate IDs')
  for e in rows:
   if e['type'] not in ['income','opening','expense','due'] or type(e['amount']) is not int or e['amount']<=0:raise ValueError('Invalid entry')
   if e.get('time') is not None and (not isinstance(e['time'],str) or not re.fullmatch(r'([01]\d|2[0-3]):[0-5]\d',e['time'])):raise ValueError('Invalid operation time')
   for a in e.get('paymentAllocations',[]):
    if e['type']!='expense' or a['paymentId'] not in ids or ids[a['paymentId']]['type'] not in ['income','opening'] or type(a['amount']) is not int or a['amount']<=0:raise ValueError('Invalid funding allocation')
   if e.get('paymentId') and (e['type']!='expense' or e['paymentId'] not in ids or ids[e['paymentId']]['type'] not in ['income','opening']):raise ValueError('Invalid payment reference')
  for a in files:
   path=PurePosixPath(a['path'])
   if path.is_absolute() or '..' in path.parts or len(path.parts)!=2 or path.parts[0]!='attachments' or a['entryId'] not in ids:raise ValueError('Invalid image path/reference')
   if z.getinfo(str(path)).file_size!=a['size']:raise ValueError('Image size mismatch')
  out.mkdir(parents=True,exist_ok=True);db=sqlite3.connect(out/'business-data.sqlite3');db.execute('PRAGMA foreign_keys=ON')
  # Use the real schema, but suppress new audit events while importing historical state.
  triggers=[]
  root=Path(__file__).resolve().parents[1]
  for file in sorted((root/'drizzle').glob('*.sql')):
   for statement in file.read_text().split('--> statement-breakpoint'):
    if statement.strip().startswith('CREATE TRIGGER'):triggers.append(statement.strip())
    else:db.executescript(statement)
  for a in agreements:db.execute('INSERT INTO contractor_agreements VALUES (?,?,?,?,?,?,?,?,?)',(a['id'],a['party'],a['workItem'],a['kind'],a['agreed'],a['notes'],a['version'],a['createdAt'],a['updatedAt']))
  for b in budgets:db.execute('INSERT INTO work_budgets VALUES (?,?,?,?,?,?)',(b['workItem'],b['labor'],b['materials'],b['version'],b['updatedAt'],b['updatedBy']))
  for e in sorted(rows,key=lambda e:e['type'] not in ['income','opening']):
   vals=[json.dumps(e.get('paymentAllocations',[]),ensure_ascii=False) if k=='paymentAllocations' else e.get(k,'pending' if k=='reviewStatus' else '' if k=='changeReason' else 0 if k=='version' else None) for k in KEYS]
   db.execute('INSERT INTO entries ('+','.join(FIELDS)+') VALUES ('+','.join('?' for _ in FIELDS)+')',vals)
  for c in comments:db.execute('INSERT INTO entry_comments VALUES (?,?,?,?,?,?)',(c['id'],c['entryId'],c['body'],c['authorRole'],c['authorName'],c['createdAt']))
  for item in items:db.execute('INSERT INTO custom_items VALUES (?,?)',(item['id'],item['name']))
  mapping=[]
  for a in files:
   key='documents/'+a['id'];db.execute('INSERT INTO attachments VALUES (?,?,?,?,?,?)',(a['id'],a['entryId'],key,a['name'],a['mime'],a['size']))
   dest=out/a['path'];dest.parent.mkdir(parents=True,exist_ok=True)
   with z.open(a['path']) as src,dest.open('wb') as target:
    while chunk:=src.read(1024*1024):target.write(chunk)
   mapping.append([a['path'],key,a['mime']])
  for r in refs:db.execute('INSERT INTO entry_references VALUES (?,?)',(r['seq'],r['entryId']))
  for a in events:db.execute('INSERT INTO audit_events VALUES (?,?,?,?,?,?,?,?)',(a['id'],a['entryId'],a['action'],a['occurredAt'],a['actorName'],a['reason'],a.get('beforeJson'),a.get('afterJson')))
  if db.execute('PRAGMA foreign_key_check').fetchall():raise ValueError('Reference validation failed')
  db.commit()
  # Explicit columns make imports independent of SQLite ALTER TABLE column order.
  inserts=[]
  for line in db.iterdump():
   if not line.startswith('INSERT INTO') or line.startswith('INSERT INTO "sqlite_sequence"'):continue
   table=line.split('"')[1];columns=[c[1] for c in db.execute('PRAGMA table_info("'+table+'")')]
   line=line.replace('INSERT INTO "'+table+'" VALUES','INSERT INTO "'+table+'" ('+','.join('"'+c+'"' for c in columns)+') VALUES');inserts.append(line)
  inserts.sort(key=lambda s:0 if s.startswith(('INSERT INTO "custom_items"','INSERT INTO "contractor_agreements"','INSERT INTO "work_budgets"')) else 1 if s.startswith('INSERT INTO "entries"') and (",'income'," in s or ",'opening'," in s) else 2 if s.startswith('INSERT INTO "entries"') else 3)
  names=[t.split()[2] for t in triggers];sql='-- Import into a fresh migrated database only.\n'+'\n'.join('DROP TRIGGER IF EXISTS '+n+';' for n in names)+'\n'+'\n'.join(inserts)+'\n'+'\n'.join(triggers)+'\n'
  (out/'restore.sql').write_text(sql,encoding='utf8')
  for t in triggers:db.executescript(t)
  db.close()
  with (out/'object-map.csv').open('w',newline='',encoding='utf8') as f:
   w=csv.writer(f);w.writerow(['local_path','r2_object_key','content_type']);w.writerows(mapping)
  active=[e for e in rows if not e.get('deletedAt')];summary={'entries':len(rows),'customItems':len(items),'attachments':len(files),'auditEvents':len(events),'workBudgets':len(budgets),'contractorAgreements':len(agreements),'entryComments':len(comments),'receivedPiastres':sum(e['amount'] for e in active if e['type'] in ['income','opening']),'spentPiastres':sum(e['amount'] for e in active if e['type']=='expense')};summary['balancePiastres']=summary['receivedPiastres']-summary['spentPiastres']
  (out/'verified-summary.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2),encoding='utf8');print(json.dumps({'verified':True,**summary}))
if __name__=='__main__':main()
