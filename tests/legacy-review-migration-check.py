import sqlite3,re
from pathlib import Path
conn=sqlite3.connect(':memory:')
for p in sorted(Path('drizzle').glob('*.sql')):
 if p.name.startswith('0011_'):break
 conn.executescript(p.read_text())
script=Path('drizzle/0011_review_legacy_records.sql').read_text()
targets=re.findall(r"\(id='([^']+)' AND version=(\d+)\)",script)
assert len(targets)>=3
# The approved legacy row, a concurrent edit, a new user's row, and a later legacy import.
rows=[(targets[0][0],int(targets[0][1]),None),(targets[1][0],int(targets[1][1])+1,None),(targets[2][0],int(targets[2][1]),'new-user'),('future-import',0,None)]
for i,(id,version,creator) in enumerate(rows):
 conn.execute("INSERT INTO entries(id,type,date,amount,category,party,description,method,ref,version,created_by_id) VALUES(?,?,?,?,?,?,?,?,?,?,?)",(id,'expense','2026-11-01',10000+i,'أعمال الكهرباء — مصنعيات','test-'+str(i),'test','نقدي','',version,creator))
fields='id,type,date,time,amount,category,party,description,method,ref,payment_id,payment_allocations'
before=conn.execute('SELECT '+fields+' FROM entries ORDER BY id').fetchall()
conn.executescript(script)
assert conn.execute('SELECT '+fields+' FROM entries ORDER BY id').fetchall()==before
assert conn.execute('SELECT review_status,reviewed_by,version FROM entries WHERE id=?',(targets[0][0],)).fetchone()==('reviewed','معاذ',int(targets[0][1])+1)
for id,_,_ in rows[1:]:assert conn.execute('SELECT review_status FROM entries WHERE id=?',(id,)).fetchone()[0]=='pending'
assert conn.execute("SELECT count(*) FROM audit_events WHERE action='review'").fetchone()[0]==1
conn.executescript(script)
assert conn.execute("SELECT count(*) FROM audit_events WHERE action='review'").fetchone()[0]==1
print('PASS: legacy review migration preserves financial data, records audit, excludes concurrent edits/new users/future imports, and is idempotent.')
