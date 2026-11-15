(() => {
  'use strict';
  const KEY = 'binaa-ledger-v1';
  const $ = id => document.getElementById(id);
  const escape = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const number = value => Number(value || 0).toLocaleString('ar-EG', {maximumFractionDigits:2});
  const money = value => `${number(value)} <small>${escape(db.currency)}</small>`;
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
  const dateLabel = value => new Date(value + 'T12:00:00').toLocaleDateString('ar-EG', {day:'numeric',month:'short',year:'numeric'});
  const id = () => globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function' ? globalThis.crypto.randomUUID() : `b-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  const defaults = () => ({name:'مشروع البرج',currency:'ج.م',budget:0,items:[],expenses:[],payments:[]});
  const names = {overview:'نظرة عامة',expenses:'المصاريف',payments:'الدفعات والمستحقات',items:'بنود البناء',reports:'التقارير والنسخ الاحتياطي',settings:'إعدادات المشروع'};
  const subtitles = {overview:'ميزانية المشروع ومصاريفه في مكان واحد.',expenses:'سجّل كل تكلفة واربطها ببند البناء والمورد.',payments:'تابع الدفعات المستحقة وسجّل السداد.',items:'ميزانية وتكلفة ونسبة إنجاز كل بند.',reports:'صدّر حساباتك واحتفظ بنسخة احتياطية.',settings:'اسم المشروع والعملة والميزانية التقديرية.'};
  let db = defaults(), page = 'overview', saveHandler = null, focusBeforeModal = null, toastTimer;
  let loadProblem = '', storageProblem = false;
  function validData(data) {
    const string = v => typeof v === 'string';
    const amount = v => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1e12;
    const date = v => string(v) && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
    if (!data || !string(data.name) || !data.name.trim() || !string(data.currency) || !data.currency.trim() || !amount(data.budget)) return false;
    if (!['items','expenses','payments'].every(k => Array.isArray(data[k]))) return false;
    if (!data.items.every(i => i && string(i.id) && string(i.name) && amount(i.budget) && amount(i.progress) && i.progress <= 100)) return false;
    if (![...data.expenses,...data.payments].every(r => r && string(r.id) && string(r.description) && string(r.party) && string(r.item) && date(r.date) && amount(r.amount) && r.amount > 0 && ['pending','paid'].includes(r.status) && (!r.paidDate || date(r.paidDate)))) return false;
    return data.expenses.every(r => r.status === 'paid') && new Set(data.items.map(x => x.id)).size === data.items.length && new Set([...data.expenses,...data.payments].map(x => x.id)).size === data.expenses.length + data.payments.length;
  }
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      if (validData(saved)) db = saved;
      else loadProblem = 'البيانات المحفوظة غير صالحة. لم تُحذف. استرجع نسخة احتياطية من صفحة التقارير؛ لن تُستبدل البيانات القديمة تلقائيًا.';
    }
  } catch (error) {
    if (error instanceof SyntaxError) loadProblem = 'تعذر قراءة البيانات المحفوظة. لم تُحذف. استرجع نسخة احتياطية من صفحة التقارير.';
    else storageProblem = true;
  }
  const sum = records => records.reduce((total, r) => total + r.amount, 0);
  const paid = () => sum(db.expenses) + sum(db.payments.filter(r => r.status === 'paid'));
  const due = () => sum(db.payments.filter(r => r.status === 'pending'));
  const budget = () => db.budget || db.items.reduce((total, i) => total + i.budget, 0);
  const itemName = itemId => (db.items.find(i => i.id === itemId) || {}).name || 'عام / غير مصنف';
  const itemPaid = itemId => sum(db.expenses.filter(r => r.item === itemId)) + sum(db.payments.filter(r => r.item === itemId && r.status === 'paid'));
  function toast(message) {
    clearTimeout(toastTimer);
    $('toast').textContent = message;
    $('toast').hidden = false;
    toastTimer = setTimeout(() => { $('toast').hidden = true; }, 4000);
  }
  function notice() {
    const text = loadProblem || (storageProblem ? 'الحفظ الدائم غير متاح في هذا المتصفح حاليًا. يمكنك العمل في الجلسة الحالية، وصدّر نسخة احتياطية قبل إغلاقها.' : '');
    $('notice').hidden = !text;
    $('notice').textContent = text;
  }
  function persist() {
    if (loadProblem) {
      storageProblem = true;
      render();
      toast('التغيير في الجلسة الحالية فقط. صدّر نسخة احتياطية.');
      return;
    }
    try {
      localStorage.setItem(KEY, JSON.stringify(db));
      storageProblem = false;
      render();
      toast('تم الحفظ');
    } catch {
      storageProblem = true;
      render();
      toast('تم التعديل في الجلسة فقط؛ صدّر نسخة احتياطية.');
    }
  }
  function stat(label, amount, hint, target, dark) {
    return `<button class="stat ${dark ? 'dark' : ''}" data-page="${target}" aria-label="${label} — فتح ${names[target]}"><span class="label">${label} ←</span><strong>${money(amount)}</strong><span class="hint">${hint}</span></button>`;
  }
  function stats() {
    return `<div class="stats">${stat('الميزانية التقديرية',budget(),'إعداد ميزانية المشروع','settings')}${stat('إجمالي المصروفات',paid(),'المصاريف والدفعات المسددة','expenses',true)}${stat('دفعات مستحقة',due(),'فتح جدول الدفعات','payments')}${stat('المتبقي من الميزانية',budget()-paid(),'قبل خصم المستحقات','items')}</div>`;
  }
  function empty(title, text, action, buttonText) {
    return `<div class="empty"><b>${title}</b>${text}${action ? `<br><button class="primary" data-action="${action}">${buttonText}</button>` : ''}</div>`;
  }
  function rows(records, type, limit) {
    let sorted = records.slice().sort((a,b) => b.date.localeCompare(a.date));
    if (limit) sorted = sorted.slice(0,limit);
    return sorted.map(r => `<tr><td><b>${escape(r.description)}</b></td><td>${escape(itemName(r.item))}</td><td>${escape(r.party)}</td><td>${dateLabel(r.date)}</td><td><b>${money(r.amount)}</b></td><td><span class="pill ${r.status === 'pending' ? (r.date < today() ? 'overdue' : 'pending') : ''}">${r.status === 'paid' ? 'مسددة' : r.date < today() ? 'متأخرة' : 'مستحقة'}</span></td>${limit ? '' : `<td><div class="rowactions"><button data-action="edit" data-type="${type}" data-id="${escape(r.id)}">تعديل</button>${type === 'payments' && r.status === 'pending' ? `<button data-action="settle" data-id="${escape(r.id)}">سداد</button>` : ''}<button class="danger" data-action="delete" data-type="${type}" data-id="${escape(r.id)}">حذف</button></div></td>`}</tr>`).join('');
  }
  function table(records, type, limit) {
    if (!records.length) return empty('لا توجد حركات هنا', 'أضف حركة جديدة أو غيّر خيارات البحث.', limit ? 'expense' : type === 'payments' ? 'payment' : 'expense', '＋ إضافة حركة');
    return `<div class="tablewrap"><table><thead><tr><th>الوصف</th><th>بند البناء</th><th>المقاول / المورد</th><th>التاريخ</th><th>المبلغ</th><th>الحالة</th>${limit ? '' : '<th>الإجراءات</th>'}</tr></thead><tbody>${rows(records,type,limit)}</tbody></table></div>`;
  }
  function overview() {
    const spent = paid(), allocated = budget(), percent = allocated ? Math.round(spent / allocated * 100) : 0;
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(); d.setDate(1); d.setMonth(d.getMonth()-i);
      const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
      months.push({label:d.toLocaleDateString('ar-EG',{month:'short'}),amount:sum(db.expenses.filter(r => r.date.startsWith(key)))+sum(db.payments.filter(r => r.status === 'paid' && (r.paidDate || r.date).startsWith(key)))});
    }
    const max = Math.max(...months.map(m => m.amount),1);
    return stats()+`<div class="quicklinks"><button data-action="expense">＋ تسجيل مصروف<small>أضف تكلفة جديدة</small></button><button data-action="payment">＋ إضافة دفعة<small>رتّب التزاماتك القادمة</small></button><button data-action="item">＋ إضافة بند بناء<small>نظّم أعمال المشروع</small></button></div><div class="grid"><section class="panel"><div class="panelhead"><h2>حركة المصروفات</h2><small>آخر ٦ أشهر</small></div><div class="chart" role="img" aria-label="المصروفات في آخر ستة أشهر">${months.map(m => `<div class="bar-wrap" title="${escape(m.label)}: ${number(m.amount)}"><div class="bar" style="height:${m.amount / max * 95}%"></div><label>${m.label}</label></div>`).join('')}</div><p class="chartnote">المصروف الفعلي والدفعات المسددة</p></section><section class="panel"><div class="panelhead"><h2>استهلاك الميزانية</h2><button data-page="settings">تعديل الميزانية</button></div><div class="budgetbox"><strong>${number(percent)}٪</strong><p>من الميزانية تم صرفه</p><div class="progress"><div style="width:${Math.min(percent,100)}%"></div></div><div class="row"><span>المصروف الفعلي</span><b>${money(spent)}</b></div><div class="row"><span>بعد خصم المستحقات</span><b>${money(allocated-spent-due())}</b></div></div><div class="note">${!allocated ? 'أضف ميزانية المشروع من الإعدادات أو ميزانيات البنود.' : spent+due()>allocated ? 'المصروفات والمستحقات تتجاوز الميزانية.' : 'الميزانية تغطي المصروفات والمستحقات المسجلة.'}</div></section></div><section class="panel"><div class="panelhead"><h2>آخر الحركات المالية</h2><button data-page="expenses">فتح المصاريف ←</button></div>${table([...db.expenses,...db.payments],'expenses',5)}</section>`;
  }
  function ledger() {
    return stats()+`<section class="panel"><div class="toolbar"><input id="search" placeholder="ابحث بالوصف أو المورد…" aria-label="البحث في الحركات"><select id="itemFilter" aria-label="فلترة حسب البند"><option value="">كل البنود</option>${db.items.map(i => `<option value="${escape(i.id)}">${escape(i.name)}</option>`).join('')}</select>${page === 'payments' ? '<select id="statusFilter" aria-label="حالة الدفعة"><option value="">كل الحالات</option><option value="pending">مستحقة</option><option value="paid">مسددة</option></select>' : ''}</div><div id="recordsTable">${table(db[page],page)}</div></section>${page === 'payments' ? '<p class="muted" style="margin-top:15px">الدفعة المسددة تُحسب ضمن إجمالي المصروفات تلقائيًا؛ لا تضفها مرة أخرى كمصروف.</p>' : ''}`;
  }
  function itemsView() {
    if (!db.items.length) return `<section class="panel">${empty('ابدأ ببنود البناء','أضف الحفر والأساسات والخرسانة والتشطيبات حسب أعمال المشروع.','item','＋ إضافة أول بند')}</section>`;
    return `<div class="itemgrid">${db.items.map(i => `<section class="panel item"><h3>${escape(i.name)}</h3><p>نسبة الإنجاز: ${number(i.progress)}٪</p><div class="progress"><div style="width:${i.progress}%"></div></div><div class="row"><span>الميزانية</span><b>${money(i.budget)}</b></div><div class="row"><span>المصروف الفعلي</span><b>${money(itemPaid(i.id))}</b></div><div class="row"><span>المتبقي</span><b>${money(i.budget-itemPaid(i.id))}</b></div><div class="actions"><button data-action="editItem" data-id="${escape(i.id)}">تعديل</button><button class="danger" data-action="deleteItem" data-id="${escape(i.id)}">حذف</button></div></section>`).join('')}</div>`;
  }
  function field(name, label, control) {
    return `<div class="field"><label for="field-${name}">${label}</label>${control.replace(/<(input|select)/,`<$1 id="field-${name}"`)}</div>`;
  }
  function settingsView() {
    return `<form id="settingsForm" class="panel settings"><h3>بيانات المشروع</h3>${field('name','اسم المشروع',`<input name="name" required maxlength="80" value="${escape(db.name)}">`)}${field('currency','العملة',`<input name="currency" required maxlength="12" value="${escape(db.currency)}">`)}${field('budget','الميزانية الإجمالية',`<input name="budget" type="number" min="0" max="1000000000000" step="0.01" required value="${db.budget}">`)}<p class="muted">اترك الميزانية صفرًا لاستخدام مجموع ميزانيات البنود تلقائيًا.</p><button class="primary" type="submit">حفظ الإعدادات</button></form>`;
  }
  function reportsView() {
    return stats()+`<section class="panel settings"><h3>نسخة احتياطية من بياناتك</h3><p class="muted">البيانات محفوظة في هذا المتصفح والجهاز فقط. صدّر نسخة JSON قبل إغلاق الصفحة إذا كان الحفظ غير متاح، أو لنقل بياناتك لجهاز آخر. استيراد النسخة يستبدل البيانات الحالية بعد تأكيدك.</p><div class="actions"><button data-action="backup">تنزيل نسخة احتياطية</button><button data-action="import">استرجاع نسخة</button><button data-action="csv">تصدير الحركات CSV</button></div><input id="restoreFile" type="file" hidden accept=".json,application/json"><p class="muted" style="margin-top:20px">${number(db.items.length)} بنود · ${number(db.expenses.length)} مصاريف · ${number(db.payments.length)} دفعات</p></section>`;
  }
  function render() {
    document.querySelectorAll('[data-page]').forEach(b => { b.classList.toggle('active', b.dataset.page === page); if (b.closest('nav')) { if (b.dataset.page === page) b.setAttribute('aria-current','page'); else b.removeAttribute('aria-current'); } });
    $('projectName').textContent = db.name;
    $('crumb').textContent = names[page];
    $('pageTitle').textContent = names[page];
    $('pageSubtitle').textContent = subtitles[page];
    const action = page === 'items' ? 'item' : page === 'payments' ? 'payment' : 'expense';
    $('addButton').hidden = !['overview','expenses','payments','items'].includes(page);
    $('addButton').dataset.action = action;
    $('addButton').textContent = {item:'＋ إضافة بند',payment:'＋ إضافة دفعة',expense:'＋ تسجيل مصروف'}[action];
    const views = {overview,expenses:ledger,payments:ledger,items:itemsView,settings:settingsView,reports:reportsView};
    $('view').innerHTML = views[page]();
    notice();
  }
  function navigate(target) { if (!names[target]) return; page = target; closeModal(); render(); }
  function filterRecords() {
    if (!['expenses','payments'].includes(page)) return;
    const query = $('search').value.toLowerCase().trim(), item = $('itemFilter').value, status = $('statusFilter') ? $('statusFilter').value : '';
    $('recordsTable').innerHTML = table(db[page].filter(r => (!item || r.item === item) && (!status || r.status === status) && `${r.description} ${r.party}`.toLowerCase().includes(query)),page);
  }
  function showModal(title, html, handler, buttonText) {
    focusBeforeModal = document.activeElement;
    saveHandler = handler;
    $('modalTitle').textContent = title;
    $('fields').innerHTML = html;
    $('formError').hidden = true;
    $('entryForm').querySelector('[type="submit"]').textContent = buttonText || 'حفظ';
    $('modal').hidden = false;
    document.body.classList.add('modal-open');
    const first = $('fields').querySelector('input,select') || $('entryForm').querySelector('[type="submit"]');
    first.focus();
  }
  function closeModal() {
    if ($('modal').hidden) return;
    $('modal').hidden = true;
    document.body.classList.remove('modal-open');
    saveHandler = null;
    if (focusBeforeModal && document.contains(focusBeforeModal)) focusBeforeModal.focus();
  }
  function nonEmpty(value, label) { const text = String(value || '').trim(); if (!text) throw new Error(`اكتب ${label}.`); return text; }
  function amount(value, label, allowZero) { const n = Number(value); if (!Number.isFinite(n) || n < (allowZero ? 0 : 0.01) || n > 1e12) throw new Error(`أدخل ${label} صحيحًا.`); return n; }
  function openItem(itemId) {
    const original = db.items.find(i => i.id === itemId);
    const item = original || {name:'',budget:0,progress:0};
    showModal(original ? 'تعديل بند البناء' : 'إضافة بند بناء',
      field('name','اسم البند',`<input name="name" required maxlength="100" placeholder="مثال: الخرسانة المسلحة" value="${escape(item.name)}">`)+
      field('budget','الميزانية التقديرية',`<input name="budget" type="number" min="0" max="1000000000000" step="0.01" required value="${item.budget}">`)+
      field('progress','نسبة الإنجاز ٪',`<input name="progress" type="number" min="0" max="100" required value="${item.progress}">`), data => {
        const progress = amount(data.get('progress'),'نسبة إنجاز',true);
        if (progress > 100) throw new Error('نسبة الإنجاز لا تزيد عن ١٠٠٪.');
        const next = {id:original ? original.id : id(),name:nonEmpty(data.get('name'),'اسم البند'),budget:amount(data.get('budget'),'ميزانية',true),progress};
        if (original) Object.assign(original,next); else db.items.push(next);
      });
  }
  function openRecord(type, recordId) {
    if (!['expenses','payments'].includes(type)) return;
    const original = db[type].find(r => r.id === recordId);
    const record = original || {description:'',amount:'',party:'',date:today(),item:'',status:type === 'payments' ? 'pending' : 'paid'};
    showModal(original ? 'تعديل الحركة المالية' : type === 'payments' ? 'إضافة دفعة' : 'تسجيل مصروف',
      field('description','وصف الحركة',`<input name="description" required maxlength="150" placeholder="مثال: توريد حديد تسليح" value="${escape(record.description)}">`)+
      field('amount',`المبلغ (${escape(db.currency)})`,`<input name="amount" type="number" min="0.01" max="1000000000000" step="0.01" required value="${record.amount}">`)+
      field('item','بند البناء',`<select name="item"><option value="">عام / غير مصنف</option>${db.items.map(i => `<option value="${escape(i.id)}" ${record.item === i.id ? 'selected' : ''}>${escape(i.name)}</option>`).join('')}</select>`)+
      field('party','المقاول / المورد',`<input name="party" required maxlength="100" value="${escape(record.party)}">`)+
      field('date',type === 'payments' ? 'تاريخ الاستحقاق' : 'تاريخ المصروف',`<input name="date" type="date" required value="${record.date}">`)+
      (type === 'payments' ? field('status','الحالة',`<select name="status"><option value="pending" ${record.status === 'pending' ? 'selected' : ''}>مستحقة</option><option value="paid" ${record.status === 'paid' ? 'selected' : ''}>مسددة</option></select>`) : ''), data => {
        const status = type === 'payments' ? data.get('status') : 'paid';
        const next = {id:original ? original.id : id(),description:nonEmpty(data.get('description'),'وصف الحركة'),amount:amount(data.get('amount'),'مبلغ',false),item:data.get('item'),party:nonEmpty(data.get('party'),'اسم المقاول أو المورد'),date:data.get('date'),status};
        if (!/^\d{4}-\d{2}-\d{2}$/.test(next.date) || Number.isNaN(Date.parse(next.date))) throw new Error('اختر تاريخًا صحيحًا.');
        if (type === 'payments' && status === 'paid') next.paidDate = record.paidDate || today();
        if (original) { Object.assign(original,next); if (status === 'pending') delete original.paidDate; }
        else db[type].push(next);
      });
  }
  function confirmAction(title, text, handler, buttonText) {
    showModal(title,`<p class="confirm-text">${escape(text)}</p>`,handler,buttonText);
  }
  function deleteRecord(type, recordId) {
    const record = (db[type] || []).find(r => r.id === recordId);
    if (!record) return;
    confirmAction('حذف الحركة',`حذف «${record.description}» بقيمة ${number(record.amount)} ${db.currency}؟`,() => { db[type] = db[type].filter(r => r.id !== recordId); },'تأكيد الحذف');
  }
  function deleteItem(itemId) {
    const item = db.items.find(i => i.id === itemId);
    if (!item) return;
    if ([...db.expenses,...db.payments].some(r => r.item === itemId)) { toast('البند مرتبط بحركات مالية. عدّل أو احذف الحركات المرتبطة أولًا.'); return; }
    confirmAction('حذف بند البناء',`حذف «${item.name}»؟`,() => { db.items = db.items.filter(i => i.id !== itemId); },'تأكيد الحذف');
  }
  function settle(recordId) {
    const record = db.payments.find(r => r.id === recordId && r.status === 'pending');
    if (!record) return;
    confirmAction('تأكيد سداد الدفعة',`تسجيل سداد ${number(record.amount)} ${db.currency} إلى ${record.party}؟ تُحسب الدفعة ضمن المصروفات تلقائيًا.`,() => { record.status = 'paid'; record.paidDate = today(); },'تأكيد السداد');
  }
  function download(filename, content, type) {
    const url = URL.createObjectURL(new Blob([content],{type}));
    const link = document.createElement('a'); link.href = url; link.download = filename; document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url),1000);
  }
  function exportBackup() { download(`binaa-backup-${today()}.json`,JSON.stringify(db,null,2),'application/json'); }
  function exportCsv() {
    const cells = [['النوع','الوصف','بند البناء','المقاول / المورد','التاريخ','المبلغ','الحالة','تاريخ السداد'],...['expenses','payments'].flatMap(type => db[type].map(r => [type === 'expenses' ? 'مصروف' : 'دفعة',r.description,itemName(r.item),r.party,r.date,r.amount,r.status === 'paid' ? 'مسددة' : 'مستحقة',r.paidDate || '']))];
    const csv = cells.map(row => row.map(v => '"'+String(v).replace(/^[=+@\-]/,"'$&").replace(/"/g,'""')+'"').join(',')).join('\r\n');
    download(`binaa-transactions-${today()}.csv`,'\uFEFF'+csv,'text/csv;charset=utf-8');
  }
  async function importBackup(file) {
    if (!file) return;
    try {
      const imported = JSON.parse(await file.text());
      if (!validData(imported)) throw new Error();
      confirmAction('استرجاع نسخة احتياطية','سيتم استبدال بيانات المشروع الحالية بالنسخة المستوردة. صدّر نسخة من بياناتك الحالية أولًا إذا كنت تحتاجها.',() => { db = imported; loadProblem = ''; },'استرجاع البيانات');
    } catch { toast('الملف غير صالح. اختر نسخة JSON صُدّرت من بِناء.'); }
    if ($('restoreFile')) $('restoreFile').value = '';
  }
  const actions = {
    expense:() => openRecord('expenses'), payment:() => openRecord('payments'), item:() => openItem(),
    close:closeModal, edit:button => openRecord(button.dataset.type,button.dataset.id),
    editItem:button => openItem(button.dataset.id), delete:button => deleteRecord(button.dataset.type,button.dataset.id),
    deleteItem:button => deleteItem(button.dataset.id), settle:button => settle(button.dataset.id),
    backup:exportBackup, csv:exportCsv, import:() => $('restoreFile').click()
  };
  document.addEventListener('click',event => {
    const button = event.target.closest('[data-page],[data-action]');
    if (button) {
      event.preventDefault();
      if (button.dataset.page) navigate(button.dataset.page);
      else if (actions[button.dataset.action]) actions[button.dataset.action](button);
    } else if (event.target === $('modal')) closeModal();
  });
  document.addEventListener('submit',event => {
    if (!['entryForm','settingsForm'].includes(event.target.id)) return;
    event.preventDefault();
    if (!event.target.reportValidity()) return;
    try {
      const data = new FormData(event.target);
      if (event.target.id === 'entryForm') {
        if (!saveHandler) return;
        saveHandler(data);
        closeModal();
      } else {
        const next = {name:nonEmpty(data.get('name'),'اسم المشروع'),currency:nonEmpty(data.get('currency'),'العملة'),budget:amount(data.get('budget'),'ميزانية',true)};
        Object.assign(db,next);
      }
      persist();
    } catch (error) {
      if (event.target.id === 'entryForm') { $('formError').textContent = error.message; $('formError').hidden = false; }
      else toast(error.message);
    }
  });
  document.addEventListener('input',event => { if (event.target.id === 'search') filterRecords(); });
  document.addEventListener('change',event => {
    if (['itemFilter','statusFilter'].includes(event.target.id)) filterRecords();
    if (event.target.id === 'restoreFile') importBackup(event.target.files[0]);
  });
  document.addEventListener('keydown',event => {
    if ($('modal').hidden) return;
    if (event.key === 'Escape') { event.preventDefault(); closeModal(); }
    if (event.key === 'Tab') {
      const controls = Array.from($('modal').querySelectorAll('button,input,select')).filter(c => !c.disabled && !c.hidden);
      const first = controls[0], last = controls[controls.length-1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  });
  $('today').textContent = new Date().toLocaleDateString('ar-EG',{day:'numeric',month:'long',year:'numeric'});
  render();
  $('bootNotice').hidden = true;
})();
