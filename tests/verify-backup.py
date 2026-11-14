import json,sqlite3,zipfile
from pathlib import Path
with zipfile.ZipFile('/tmp/bunyan-backup-test.zip') as z:
 assert z.testzip() is None, 'ZIP checksum error'
 m=json.loads(z.read('backup.json'))
 assert m['format']=='bunyan-backup' and m['version']==2
 assert len(m['entries'])==2 and len(m['attachments'])==2
 assert {'backup.json','accounts.csv','README.txt'}.issubset(z.namelist())
 for file in m['attachments']:
  data=z.read(file['path']);assert len(data)==file['size'];assert data.startswith(b'\x89PNG\r\n\x1a\n')
 # Reconstruct ledger and payment references in an isolated SQLite database.
 db=sqlite3.connect(':memory:');db.execute('PRAGMA foreign_keys=ON')
 db.executescript('CREATE TABLE entries (id TEXT PRIMARY KEY,type TEXT,amount INTEGER,payment_id TEXT REFERENCES entries(id)); CREATE TABLE custom_items (id TEXT PRIMARY KEY,name TEXT); CREATE TABLE attachments (id TEXT PRIMARY KEY,entry_id TEXT REFERENCES entries(id),path TEXT);')
 for e in sorted(m['entries'],key=lambda e: e['type'] not in ['income','opening']):db.execute('INSERT INTO entries VALUES (?,?,?,?)',(e['id'],e['type'],e['amount'],e.get('paymentId')))
 for c in m['customItems']:db.execute('INSERT INTO custom_items VALUES (?,?)',(c['id'],c['name']))
 for a in m['attachments']:db.execute('INSERT INTO attachments VALUES (?,?,?)',(a['id'],a['entryId'],a['path']))
 assert not db.execute('PRAGMA foreign_key_check').fetchall()
 assert db.execute('SELECT SUM(amount) FROM entries WHERE type="expense"').fetchone()[0]==125050
 assert db.execute('SELECT COUNT(*) FROM attachments').fetchone()[0]==2
 print('PASS: standard ZIP integrity; original invoice images; isolated restoration of amounts, custom items and payment references.')

import subprocess,tempfile
with tempfile.TemporaryDirectory() as folder:
 subprocess.run(['python3','scripts/check-backup.py','/tmp/bunyan-backup-test.zip','--output',folder],check=True)
 restored=sqlite3.connect(Path(folder)/'business-data.sqlite3')
 assert not restored.execute('PRAGMA foreign_key_check').fetchall()
 # Re-run the generated import into a fresh copy of the actual migrated schema.
 live_shape=sqlite3.connect(':memory:')
 for migration in sorted(Path('drizzle').glob('*.sql')):live_shape.executescript(migration.read_text())
 live_shape.execute('PRAGMA foreign_keys=ON');live_shape.executescript((Path(folder)/'restore.sql').read_text())
 assert live_shape.execute('SELECT COUNT(*) FROM entries').fetchone()[0]==2
 assert live_shape.execute('SELECT COUNT(*) FROM attachments').fetchone()[0]==2
 assert live_shape.execute('SELECT COUNT(*) FROM audit_events').fetchone()[0]==len(m['auditEvents'])
 assert live_shape.execute('SELECT COUNT(*) FROM entry_references').fetchone()[0]==2
 assert live_shape.execute('SELECT reference FROM entries LIMIT 1').fetchone()[0].startswith('BN-')
 print('PASS: recovery utility and generated SQL restore successfully into the real migrated schema.')

# Legacy downloads remain recoverable after the format update.
with tempfile.TemporaryDirectory() as folder:
 legacy=json.loads(json.dumps(m));legacy['version']=1;legacy.pop('auditEvents',None);legacy.pop('entryReferences',None);legacy['counts'].pop('auditEvents',None)
 for entry in legacy['entries']:
  for key in ['reference','reviewStatus','reviewedAt','reviewedBy','createdAt','updatedAt','updatedBy','changeReason','version','deletedAt']:entry.pop(key,None)
 archive=Path(folder)/'legacy.zip'
 with zipfile.ZipFile('/tmp/bunyan-backup-test.zip') as old,zipfile.ZipFile(archive,'w') as new:
  for name in old.namelist():new.writestr(name,json.dumps(legacy).encode() if name=='backup.json' else old.read(name))
 subprocess.run(['python3','scripts/check-backup.py',str(archive),'--output',str(Path(folder)/'legacy-recovered')],check=True)
 print('PASS: version 1 backup compatibility retained.')
