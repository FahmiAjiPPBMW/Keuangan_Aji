'use strict';https://script.google.com/macros/s/AKfycbxYMnQu7gNCbmZevh6wuQFPBrdQIQeRns3MyDdvD3bxc4TV3ePfgqcN67uTHwkNDxO8Eg/exec;181808055604-8a8gb6bljpb6gvebg9k4v9qc5u0alp37.apps.googleusercontent.com
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rp = n => (n < 0 ? '-' : '') + 'Rp' + Math.round(Math.abs(n || 0)).toLocaleString('id-ID');
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(16).slice(2));
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const shift = (m, n) => { let [y, mo] = m.split('-').map(Number); mo += n; while (mo < 1) { mo += 12; y--; } while (mo > 12) { mo -= 12; y++; } return y + '-' + String(mo).padStart(2, '0'); };
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const mLabel = m => MON[+m.slice(5) - 1] + ' ' + m.slice(2, 4);
const PM = ['Tunai', 'Transfer Bank', 'QRIS', 'E-wallet', 'Kartu Debit', 'Kartu Kredit'];
const ATYPE = { CASH: 'Uang tunai', BANK: 'Rekening bank', EWALLET: 'E-wallet', SAVINGS: 'Tabungan', OTHER: 'Lainnya' };

let TOKEN = sessionStorage.getItem('dq_tok'), S = null, VIEW = 'dash', MONTH = today().slice(0, 7), CH = [], STALE = false;
const TXF = { q: '', type: '', cat: '', acc: '', pm: '', page: 1 };
const Q = () => JSON.parse(localStorage.getItem('dq_queue') || '[]');
const setQ = q => localStorage.setItem('dq_queue', JSON.stringify(q));

function toast(m, err) { const t = $('#toast'); t.textContent = m; t.className = 'show' + (err ? ' err' : ''); clearTimeout(toast.t); toast.t = setTimeout(() => t.className = '', 3800); }

// ---------- API ----------
async function api(action, payload) {
  const r = await fetch(CONFIG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, idToken: TOKEN, payload: payload || {} }) });
  const j = await r.json();
  if (!j.ok) { const e = new Error(j.error.message); e.code = j.error.code; if (e.code === 'UNAUTHORIZED') showLogin(e.message); throw e; }
  return j.data;
}
async function refresh() {
  try { S = await api('getDashboard'); localStorage.setItem('dq_cache', JSON.stringify(S)); STALE = false; }
  catch (e) { if (e.code) throw e; const c = localStorage.getItem('dq_cache'); if (!c) throw e; S = JSON.parse(c); STALE = true; }
  netStatus();
}
// Kirim; jika offline/jaringan gagal, simpan ke antrean perangkat (BELUM tersimpan di server).
async function send(action, payload, queueable) {
  if (queueable) payload.client_request_id = payload.client_request_id || uid();
  try {
    if (!navigator.onLine) throw new TypeError('offline');
    await api(action, payload); await refresh(); toast('Tersimpan di server'); return true;
  } catch (e) {
    if (e.code || !queueable) { toast(e.message || 'Gagal menyimpan', true); throw e; }
    setQ(Q().concat([{ action, payload }])); netStatus();
    toast('Offline: tersimpan di perangkat, BELUM tersinkron ke server', true); return false;
  }
}
async function flush() {
  const q = Q(); if (!q.length || !navigator.onLine || !TOKEN) return;
  const rest = [];
  for (const it of q) {
    try { await api(it.action, it.payload); }
    catch (e) { if (!e.code || e.code === 'UNAUTHORIZED' || e.code === 'LOCKED') rest.push(it); else toast('Antrean ditolak server: ' + e.message, true); }
  }
  setQ(rest);
  if (rest.length < q.length) { try { await refresh(); } catch (e) {} toast('Sinkronisasi selesai'); render(); }
  netStatus();
}
function netStatus() {
  const n = $('#net'), q = Q().length, off = !navigator.onLine;
  const msg = (off ? 'Anda offline. ' : '') + (STALE ? 'Menampilkan data tersimpan terakhir. ' : '') + (q ? q + ' transaksi menunggu sinkronisasi (belum tersimpan di server).' : '');
  n.hidden = !msg; n.textContent = msg;
}
addEventListener('online', () => { netStatus(); flush(); }); addEventListener('offline', netStatus);

// ---------- Auth ----------
function showLogin(msg) {
  TOKEN = null; sessionStorage.removeItem('dq_tok'); $('#app').hidden = true; $('#login').hidden = false; $('#loginmsg').textContent = msg || '';
  if (!window.google || !google.accounts) return setTimeout(() => showLogin(msg), 400);
  google.accounts.id.initialize({ client_id: CONFIG.CLIENT_ID, callback: r => { TOKEN = r.credential; sessionStorage.setItem('dq_tok', TOKEN); start(); } });
  $('#gbtn').innerHTML = ''; google.accounts.id.renderButton($('#gbtn'), { theme: 'filled_blue', size: 'large', text: 'signin_with', locale: 'id' });
}
async function start() {
  $('#login').hidden = true; $('#app').hidden = false; $('#view').innerHTML = '<div class="grid g4"><div class="sk"></div><div class="sk"></div><div class="sk"></div><div class="sk"></div></div>';
  try { await refresh(); await flush(); render(); }
  catch (e) { if (e.code !== 'UNAUTHORIZED') $('#view').innerHTML = '<div class="card empty">Gagal memuat data: ' + esc(e.message) + '<br><br><button class="btn" onclick="start()">Coba lagi</button></div>'; }
}

// ---------- Helpers data ----------
const cat = id => S.categories.find(c => c.id === id) || { name: '(dihapus)', icon: '❔', color: '#94a3b8' };
const acc = id => S.accounts.find(a => a.id === id) || { name: '(dihapus)', icon: '❔' };
const cats = t => S.categories.filter(c => !c.is_deleted && (!t || c.type === t));
const accs = () => S.accounts.filter(a => !a.is_deleted);
const sum = (a, t) => a.filter(x => x.type === t).reduce((s, x) => s + Number(x.amount), 0);
const inMonth = m => S.transactions.filter(t => t.date.startsWith(m));
function bal(a) {
  let b = Number(a.opening_balance);
  S.transactions.forEach(t => { if (t.account_id === a.id) b += t.type === 'INCOME' ? +t.amount : -t.amount; });
  S.transfers.forEach(t => { if (t.to_account_id === a.id) b += +t.amount; if (t.from_account_id === a.id) b -= (+t.amount + +t.fee); });
  return b;
}
const totalBal = () => accs().reduce((s, a) => s + bal(a), 0);
function openBal(m) {
  const lim = m + '-01'; let b = accs().reduce((s, a) => s + Number(a.opening_balance), 0);
  S.transactions.forEach(t => { if (t.date < lim) b += t.type === 'INCOME' ? +t.amount : -t.amount; });
  S.transfers.forEach(t => { if (t.date < lim) b -= +t.fee; });
  return b;
}
const goalSum = id => S.history.filter(h => h.goal_id === id).reduce((s, h) => s + Number(h.amount), 0);
const pct = (a, b) => b > 0 ? Math.round(a / b * 100) : 0;

// ---------- Form modal ----------
function openForm(title, fields, onSubmit) {
  const m = $('#modal');
  const inp = f => f.type === 'select'
    ? `<select name="${f.n}">${f.opts.map(o => `<option value="${esc(o[0])}" ${String(o[0]) === String(f.value) ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select>`
    : `<input name="${f.n}" type="${f.type || 'text'}" value="${esc(f.value == null ? '' : f.value)}" ${f.req ? 'required' : ''} ${f.type === 'number' ? 'step="any" inputmode="decimal"' + (f.neg ? '' : ' min="0"') : ''} ${f.max ? 'maxlength="' + f.max + '"' : ''}>`;
  m.innerHTML = `<div class="sheet" role="dialog" aria-label="${esc(title)}"><h3>${esc(title)}</h3><form>${fields.map(f => `<label>${esc(f.label)}${inp(f)}</label>`).join('')}<div class="row"><button type="button" class="btn ghost" data-close>Batal</button><button class="btn" type="submit">Simpan</button></div></form></div>`;
  m.hidden = false;
  const form = m.querySelector('form');
  m.onclick = e => { if (e.target === m || e.target.hasAttribute('data-close')) m.hidden = true; };
  form.onsubmit = async e => {
    e.preventDefault(); const btn = form.querySelector('[type=submit]'); btn.disabled = true; btn.textContent = 'Menyimpan…';
    const o = Object.fromEntries(new FormData(form).entries());
    try { const ok = await onSubmit(o); if (ok !== false) { m.hidden = true; render(); } else { m.hidden = true; render(); } }
    catch (x) { btn.disabled = false; btn.textContent = 'Simpan'; }
  };
  return form;
}
const confirmDo = (msg, fn) => { if (confirm(msg)) fn(); };

// ---------- Transaksi form ----------
function txForm(t) {
  t = t || { type: 'EXPENSE', date: today() };
  if (!accs().length) return toast('Tambahkan rekening dulu di menu Rekening', true);
  const catOpts = ty => cats(ty).map(c => [c.id, c.icon + ' ' + c.name]);
  const form = openForm(t.id ? 'Edit transaksi' : 'Tambah transaksi', [
    { n: 'type', label: 'Jenis', type: 'select', value: t.type, opts: [['EXPENSE', 'Pengeluaran'], ['INCOME', 'Pemasukan']] },
    { n: 'date', label: 'Tanggal', type: 'date', value: t.date, req: 1 },
    { n: 'amount', label: 'Nominal (Rp)', type: 'number', value: t.amount, req: 1 },
    { n: 'category_id', label: 'Kategori', type: 'select', value: t.category_id, opts: catOpts(t.type) },
    { n: 'account_id', label: 'Rekening / dompet', type: 'select', value: t.account_id, opts: accs().map(a => [a.id, a.icon + ' ' + a.name]) },
    { n: 'payment_method', label: 'Metode pembayaran', type: 'select', value: t.payment_method, opts: PM.map(p => [p, p]) },
    { n: 'note', label: 'Keterangan', value: t.note, max: 200 }
  ], async o => {
    o.amount = Number(o.amount); if (!(o.amount > 0)) { toast('Nominal harus lebih dari 0', true); throw 0; }
    if (t.id) { o.id = t.id; await send('updateTransaction', o, false); } else return send('addTransaction', o, true);
  });
  form.elements.type.onchange = e => { const s = form.elements.category_id; s.innerHTML = catOpts(e.target.value).map(o => `<option value="${esc(o[0])}">${esc(o[1])}</option>`).join(''); };
}
function transferForm() {
  const a = accs(); if (a.length < 2) return toast('Butuh minimal 2 rekening untuk transfer', true);
  openForm('Transfer antar rekening', [
    { n: 'from_account_id', label: 'Dari', type: 'select', opts: a.map(x => [x.id, x.name]) },
    { n: 'to_account_id', label: 'Ke', type: 'select', value: a[1].id, opts: a.map(x => [x.id, x.name]) },
    { n: 'amount', label: 'Nominal (Rp)', type: 'number', req: 1 }, { n: 'fee', label: 'Biaya admin (Rp)', type: 'number', value: 0 },
    { n: 'date', label: 'Tanggal', type: 'date', value: today(), req: 1 }, { n: 'note', label: 'Keterangan', max: 200 }
  ], o => { if (o.from_account_id === o.to_account_id) { toast('Rekening asal dan tujuan harus berbeda', true); throw 0; } return send('transferFunds', o, true); });
}
function accountForm(a) {
  a = a || { type: 'BANK', color: '#4f46e5', icon: '🏦' };
  openForm(a.id ? 'Edit rekening' : 'Tambah rekening', [
    { n: 'name', label: 'Nama', value: a.name, req: 1, max: 40 }, { n: 'type', label: 'Jenis', type: 'select', value: a.type, opts: Object.entries(ATYPE) },
    { n: 'opening_balance', label: 'Saldo awal (Rp)', type: 'number', value: a.opening_balance || 0, neg: 1 },
    { n: 'icon', label: 'Ikon (emoji)', value: a.icon, max: 8 }, { n: 'color', label: 'Warna', type: 'color', value: a.color }
  ], o => { if (a.id) o.id = a.id; return send('saveAccount', o); });
}
function categoryForm(c) {
  c = c || { type: 'EXPENSE', color: '#4f46e5', icon: '📦' };
  openForm(c.id ? 'Edit kategori' : 'Tambah kategori', [
    { n: 'name', label: 'Nama', value: c.name, req: 1, max: 40 }, { n: 'type', label: 'Jenis', type: 'select', value: c.type, opts: [['EXPENSE', 'Pengeluaran'], ['INCOME', 'Pemasukan']] },
    { n: 'icon', label: 'Ikon (emoji)', value: c.icon, max: 8 }, { n: 'color', label: 'Warna', type: 'color', value: c.color }
  ], o => { if (c.id) o.id = c.id; return send('saveCategory', o); });
}
function goalForm(g) {
  g = g || {};
  openForm(g.id ? 'Edit target' : 'Target tabungan baru', [
    { n: 'name', label: 'Nama target', value: g.name, req: 1, max: 60 }, { n: 'target_amount', label: 'Target nominal (Rp)', type: 'number', value: g.target_amount, req: 1 },
    { n: 'target_date', label: 'Tanggal target', type: 'date', value: g.target_date }
  ], o => { if (g.id) o.id = g.id; return send('saveSavingsGoal', o); });
}
function savingsForm(id) {
  openForm('Tambah dana target', [{ n: 'amount', label: 'Nominal (Rp, negatif untuk menarik)', type: 'number', neg: 1, req: 1 }, { n: 'date', label: 'Tanggal', type: 'date', value: today(), req: 1 }, { n: 'note', label: 'Catatan', max: 200 }],
    o => send('addSavings', Object.assign(o, { goal_id: id })));
}
function budgetForm(cid) {
  const b = S.budgets.find(x => x.month === MONTH && x.category_id === cid);
  openForm('Anggaran ' + cat(cid).name + ' · ' + mLabel(MONTH), [{ n: 'amount', label: 'Anggaran (Rp, 0 = tanpa batas)', type: 'number', value: b ? b.amount : '', req: 1 }],
    o => send('saveBudget', { month: MONTH, category_id: cid, amount: o.amount }));
}
function reconcile(id) {
  const a = acc(id), cur = bal(a);
  openForm('Rekonsiliasi ' + a.name, [{ n: 'real', label: 'Saldo sebenarnya (Rp) · di aplikasi: ' + rp(cur), type: 'number', neg: 1, req: 1, value: cur }], async o => {
    const diff = Math.round(Number(o.real) - cur); if (!diff) { toast('Saldo sudah sesuai'); return; }
    const c = cats(diff > 0 ? 'INCOME' : 'EXPENSE').find(x => x.name === (diff > 0 ? 'Pemasukan Lainnya' : 'Lain-lain')) || cats(diff > 0 ? 'INCOME' : 'EXPENSE')[0];
    if (!confirm('Selisih ' + rp(diff) + '. Buat transaksi penyesuaian?')) return;
    return send('addTransaction', { type: diff > 0 ? 'INCOME' : 'EXPENSE', date: today(), amount: Math.abs(diff), category_id: c.id, account_id: id, payment_method: 'Tunai', note: 'Penyesuaian rekonsiliasi saldo' }, true);
  });
}

// ---------- Views ----------
const NAV = [['dash', '📊', 'Beranda'], ['tx', '🧾', 'Transaksi'], ['acc', '👛', 'Rekening'], ['bud', '🎯', 'Anggaran'], ['goal', '🐷', 'Tabungan'], ['more', '⚙️', 'Lainnya']];
function render() {
  if (!S) return;
  $('#nav').innerHTML = '<div class="brand">Dompet-Q</div>' + NAV.map(n => `<button class="${VIEW === n[0] ? 'on' : ''}" data-nav="${n[0]}"><span class="ic">${n[1]}</span>${n[2]}</button>`).join('');
  CH.forEach(c => c.destroy()); CH = [];
  $('#view').innerHTML = ({ dash: vDash, tx: vTx, acc: vAcc, bud: vBud, goal: vGoal, more: vMore })[VIEW]();
  ({ dash: cDash })[VIEW] && cDash();
  netStatus();
}
const monthPick = () => `<input type="month" value="${MONTH}" data-month style="width:auto">`;
const txRow = (t, acts) => { const c = cat(t.category_id); return `<div class="item"><div class="ico" style="background:${esc(c.color)}22">${esc(c.icon)}</div><div class="mid"><b>${esc(t.note || c.name)}</b><span class="small">${esc(c.name)} · ${esc(acc(t.account_id).name)} · ${t.date}${t.payment_method ? ' · ' + esc(t.payment_method) : ''}</span>${acts ? `<div class="acts"><button class="btn ghost sm" data-edit="${t.id}">Edit</button><button class="btn red sm" data-del="${t.id}">Hapus</button></div>` : ''}</div><div class="amt ${t.type === 'INCOME' ? 'inc' : 'exp'}">${t.type === 'INCOME' ? '+' : '-'}${rp(t.amount)}</div></div>`; };

function vDash() {
  const tx = inMonth(MONTH), inc = sum(tx, 'INCOME'), exp = sum(tx, 'EXPENSE'), pv = inMonth(shift(MONTH, -1)), pInc = sum(pv, 'INCOME'), pExp = sum(pv, 'EXPENSE');
  const saved = S.history.reduce((s, h) => s + Number(h.amount), 0);
  const byCat = {}; tx.filter(t => t.type === 'EXPENSE').forEach(t => byCat[t.category_id] = (byCat[t.category_id] || 0) + Number(t.amount));
  const top = Object.entries(byCat).sort((a, b) => b[1] - a[1])[0];
  const near = S.budgets.filter(b => b.month === MONTH && b.amount > 0).map(b => ({ b, u: byCat[b.category_id] || 0 })).filter(x => x.u / x.b.amount >= .8);
  const recent = S.transactions.slice().sort((a, b) => b.date.localeCompare(a.date) || String(b.created_at).localeCompare(String(a.created_at))).slice(0, 5);
  const diff = (a, b) => b ? ((a - b) / b * 100).toFixed(0) + '%' : '—';
  const net = inc - exp;
  const cond = !tx.length ? 'Belum ada transaksi bulan ini.' : net < 0 ? `Pengeluaran melebihi pemasukan sebesar ${rp(-net)}. Tinjau kategori terbesar.` : `Surplus ${rp(net)}; pengeluaran ${pct(exp, inc)}% dari pemasukan.`;
  return `<div class="head"><h2>Beranda</h2>${monthPick()}</div>
  <div class="grid g4"><div class="card stat hero"><div class="lb">Saldo bersih bulan ini</div><div class="vl">${rp(net)}</div></div>
  <div class="card stat"><div class="lb">Pemasukan</div><div class="vl inc">${rp(inc)}</div></div><div class="card stat"><div class="lb">Pengeluaran</div><div class="vl exp">${rp(exp)}</div></div>
  <div class="card stat"><div class="lb">Saldo awal bulan</div><div class="vl">${rp(openBal(MONTH))}</div></div><div class="card stat"><div class="lb">Total saldo rekening</div><div class="vl">${rp(totalBal())}</div></div>
  <div class="card stat"><div class="lb">Total tabungan</div><div class="vl">${rp(saved)}</div></div><div class="card stat"><div class="lb">Jumlah transaksi</div><div class="vl">${tx.length}</div></div><div class="card stat"><div class="lb">Pengeluaran / pemasukan</div><div class="vl">${pct(exp, inc)}%</div></div></div>
  <div class="card" style="margin-top:14px"><h3>Kondisi keuangan</h3><p style="margin:6px 0 0">${esc(cond)}</p><p class="small" style="margin:6px 0 0">Dibanding bulan lalu: pemasukan ${diff(inc, pInc)}, pengeluaran ${diff(exp, pExp)}.${top ? ' Terbesar: ' + esc(cat(top[0]).name) + ' (' + rp(top[1]) + ').' : ''}</p></div>
  ${near.map(x => `<div class="alert" style="margin-top:10px">${x.u > x.b.amount ? '⚠️ Anggaran ' + esc(cat(x.b.category_id).name) + ' terlampaui (' + pct(x.u, x.b.amount) + '%)' : '🔔 Anggaran ' + esc(cat(x.b.category_id).name) + ' hampir habis (' + pct(x.u, x.b.amount) + '%)'}</div>`).join('')}
  <div class="grid g2" style="margin-top:14px"><div class="card"><h3>Pengeluaran per kategori</h3><div class="chartbox"><canvas id="c1"></canvas></div></div><div class="card"><h3>Pemasukan & pengeluaran 6 bulan</h3><div class="chartbox"><canvas id="c2"></canvas></div></div>
  <div class="card"><h3>Perkembangan tabungan</h3><div class="chartbox"><canvas id="c3"></canvas></div></div><div class="card"><h3>Lima transaksi terakhir</h3>${recent.length ? recent.map(t => txRow(t)).join('') : '<div class="empty">Belum ada transaksi. Tekan tombol + untuk mulai.</div>'}</div></div>`;
}
function cDash() {
  if (!window.Chart) return;
  const tx = inMonth(MONTH).filter(t => t.type === 'EXPENSE'), by = {}; tx.forEach(t => by[t.category_id] = (by[t.category_id] || 0) + Number(t.amount));
  const ks = Object.keys(by);
  if (ks.length) CH.push(new Chart($('#c1'), { type: 'doughnut', data: { labels: ks.map(k => cat(k).name), datasets: [{ data: ks.map(k => by[k]), backgroundColor: ks.map(k => cat(k).color) }] }, options: { maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { boxWidth: 10 } } } } }));
  const ms = [-5, -4, -3, -2, -1, 0].map(n => shift(MONTH, n));
  CH.push(new Chart($('#c2'), { type: 'bar', data: { labels: ms.map(mLabel), datasets: [{ label: 'Pemasukan', data: ms.map(m => sum(inMonth(m), 'INCOME')), backgroundColor: '#16a34a' }, { label: 'Pengeluaran', data: ms.map(m => sum(inMonth(m), 'EXPENSE')), backgroundColor: '#dc2626' }] }, options: { maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } } }));
  const hs = S.history.slice().sort((a, b) => a.date.localeCompare(b.date)); let run = 0;
  if (hs.length) CH.push(new Chart($('#c3'), { type: 'line', data: { labels: hs.map(h => h.date), datasets: [{ label: 'Total tabungan', data: hs.map(h => run += Number(h.amount)), borderColor: '#4f46e5', fill: false, tension: .3 }] }, options: { maintainAspectRatio: false, plugins: { legend: { display: false } } } }));
}
function filtered() {
  const f = TXF, q = f.q.toLowerCase();
  return S.transactions.filter(t => t.date.startsWith(MONTH) && (!f.type || t.type === f.type) && (!f.cat || t.category_id === f.cat) && (!f.acc || t.account_id === f.acc) && (!f.pm || t.payment_method === f.pm) && (!q || (t.note || '').toLowerCase().includes(q) || cat(t.category_id).name.toLowerCase().includes(q)))
    .sort((a, b) => b.date.localeCompare(a.date) || String(b.created_at).localeCompare(String(a.created_at)));
}
function txList() {
  const l = filtered(), per = 20, pages = Math.max(1, Math.ceil(l.length / per)); TXF.page = Math.min(TXF.page, pages);
  const pg = l.slice((TXF.page - 1) * per, TXF.page * per);
  return `<div class="small" style="margin-bottom:6px">Pemasukan <b class="inc">${rp(sum(l, 'INCOME'))}</b> · Pengeluaran <b class="exp">${rp(sum(l, 'EXPENSE'))}</b> · ${l.length} transaksi</div>` +
    (pg.length ? pg.map(t => txRow(t, 1)).join('') : '<div class="empty">Tidak ada transaksi yang cocok.</div>') +
    `<div class="pager"><button class="btn ghost sm" data-pg="-1" ${TXF.page <= 1 ? 'disabled' : ''}>‹</button><span class="small">${TXF.page} / ${pages}</span><button class="btn ghost sm" data-pg="1" ${TXF.page >= pages ? 'disabled' : ''}>›</button></div>`;
}
function vTx() {
  const sel = (k, ph, o) => `<select data-f="${k}"><option value="">${ph}</option>${o.map(x => `<option value="${esc(x[0])}" ${TXF[k] === x[0] ? 'selected' : ''}>${esc(x[1])}</option>`).join('')}</select>`;
  return `<div class="head"><h2>Riwayat transaksi</h2>${monthPick()}</div><div class="card"><div class="filters"><input data-f="q" placeholder="Cari keterangan…" value="${esc(TXF.q)}">${sel('type', 'Semua jenis', [['INCOME', 'Pemasukan'], ['EXPENSE', 'Pengeluaran']])}${sel('cat', 'Semua kategori', S.categories.map(c => [c.id, c.name]))}${sel('acc', 'Semua rekening', S.accounts.map(a => [a.id, a.name]))}${sel('pm', 'Semua metode', PM.map(p => [p, p]))}</div><div id="txlist">${txList()}</div></div>`;
}
function vAcc() {
  const tf = S.transfers.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 15);
  return `<div class="head"><h2>Rekening & dompet</h2><div><button class="btn ghost" data-act="transfer">Transfer</button> <button class="btn" data-act="addacc">Tambah</button></div></div>
  <div class="grid g2">${accs().map(a => `<div class="card"><div class="item" style="border:0;padding:0"><div class="ico" style="background:${esc(a.color)}22">${esc(a.icon)}</div><div class="mid"><b>${esc(a.name)}</b><span class="small">${ATYPE[a.type] || ''}</span></div><div class="amt">${rp(bal(a))}</div></div><div class="acts"><button class="btn ghost sm" data-eacc="${a.id}">Edit</button><button class="btn ghost sm" data-rec="${a.id}">Rekonsiliasi</button><button class="btn red sm" data-dacc="${a.id}">Hapus</button></div></div>`).join('') || '<div class="card empty">Belum ada rekening.</div>'}</div>
  <div class="card" style="margin-top:14px"><h3>Riwayat transfer</h3>${tf.length ? tf.map(t => `<div class="item"><div class="mid"><b>${esc(acc(t.from_account_id).name)} → ${esc(acc(t.to_account_id).name)}</b><span class="small">${t.date}${+t.fee ? ' · biaya ' + rp(t.fee) : ''}${t.note ? ' · ' + esc(t.note) : ''}</span></div><div class="amt">${rp(t.amount)}</div><button class="btn red sm" data-dtf="${t.id}">Hapus</button></div>`).join('') : '<div class="empty">Belum ada transfer.</div>'}</div>`;
}
function vBud() {
  const by = {}; inMonth(MONTH).filter(t => t.type === 'EXPENSE').forEach(t => by[t.category_id] = (by[t.category_id] || 0) + Number(t.amount));
  const rows = cats('EXPENSE').map(c => { const b = S.budgets.find(x => x.month === MONTH && x.category_id === c.id), amt = b ? Number(b.amount) : 0, u = by[c.id] || 0, p = pct(u, amt); return { c, amt, u, p }; });
  return `<div class="head"><h2>Anggaran</h2>${monthPick()}</div><div class="card">${rows.map(r => `<div class="item"><div class="ico" style="background:${esc(r.c.color)}22">${esc(r.c.icon)}</div><div class="mid"><b>${esc(r.c.name)}</b>${r.amt ? `<div class="bar"><i class="${r.p > 100 ? 'd' : r.p >= 80 ? 'w' : ''}" style="width:${Math.min(r.p, 100)}%"></i></div><span class="small">${rp(r.u)} dari ${rp(r.amt)} · sisa ${rp(r.amt - r.u)} · ${r.p}%${r.p > 100 ? ' ⚠️ terlampaui' : r.p >= 80 ? ' 🔔 hampir habis' : ''}</span>` : `<span class="small">Belum ada anggaran${r.u ? ' · terpakai ' + rp(r.u) : ''}</span>`}</div><button class="btn ghost sm" data-bud="${r.c.id}">${r.amt ? 'Ubah' : 'Atur'}</button></div>`).join('')}</div>`;
}
function vGoal() {
  return `<div class="head"><h2>Target tabungan</h2><button class="btn" data-act="addgoal">Target baru</button></div>` + (S.goals.length ? S.goals.map(g => { const s = goalSum(g.id), p = pct(s, g.target_amount), hs = S.history.filter(h => h.goal_id === g.id).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);
    return `<div class="card" style="margin-bottom:12px"><div class="head" style="margin:0"><h3>${esc(g.name)}</h3><b>${p}%</b></div><div class="bar"><i style="width:${Math.min(p, 100)}%"></i></div><div class="small">${rp(s)} dari ${rp(g.target_amount)}${g.target_date ? ' · target ' + g.target_date : ''}</div>${hs.map(h => `<div class="small">${h.date} · ${+h.amount < 0 ? '' : '+'}${rp(h.amount)}${h.note ? ' · ' + esc(h.note) : ''}</div>`).join('')}<div class="acts"><button class="btn sm" data-sav="${g.id}">Tambah dana</button><button class="btn ghost sm" data-egoal="${g.id}">Edit</button><button class="btn red sm" data-dgoal="${g.id}">Hapus</button></div></div>`; }).join('') : '<div class="card empty">Belum ada target. Buat target pertama, misalnya dana darurat.</div>');
}
function vMore() {
  const cl = t => cats(t).map(c => `<div class="item"><div class="ico" style="background:${esc(c.color)}22">${esc(c.icon)}</div><div class="mid"><b>${esc(c.name)}</b></div><button class="btn ghost sm" data-ecat="${c.id}">Edit</button><button class="btn red sm" data-dcat="${c.id}">Hapus</button></div>`).join('');
  return `<div class="head"><h2>Lainnya</h2></div><div class="card"><h3>Ekspor & cadangan</h3><div class="acts" style="flex-wrap:wrap"><button class="btn ghost" data-exp="csv">CSV transaksi (bulan ini)</button><button class="btn ghost" data-exp="csvall">CSV semua transaksi</button><button class="btn ghost" data-exp="json">JSON seluruh data</button><button class="btn ghost" data-act="print">Cetak / simpan PDF</button><button class="btn" data-act="backup">Backup ke Google Drive</button></div></div>
  <div class="card" style="margin-top:14px"><div class="head" style="margin:0"><h3>Kategori</h3><button class="btn sm" data-act="addcat">Tambah</button></div><h4 class="small">Pengeluaran</h4>${cl('EXPENSE')}<h4 class="small">Pemasukan</h4>${cl('INCOME')}</div>
  <div class="card" style="margin-top:14px"><button class="btn red" data-act="logout">Keluar</button> <span class="small">Dompet-Q v1 · antrean offline: ${Q().length}</span></div>`;
}

// ---------- Ekspor ----------
function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
function csvOf(list) {
  const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"', safe = v => /^[=+\-@]/.test(String(v)) ? "'" + v : v;
  return '\ufeff' + [['Tanggal', 'Jenis', 'Kategori', 'Rekening', 'Metode', 'Nominal', 'Keterangan'].map(q).join(',')].concat(list.map(t => [t.date, t.type === 'INCOME' ? 'Pemasukan' : 'Pengeluaran', cat(t.category_id).name, acc(t.account_id).name, t.payment_method, t.amount, safe(t.note)].map(q).join(','))).join('\r\n');
}

// ---------- Events ----------
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.nav) { VIEW = d.nav; render(); scrollTo(0, 0); }
  else if (b.id === 'fab') txForm();
  else if (d.edit) txForm(S.transactions.find(t => t.id === d.edit));
  else if (d.del) confirmDo('Hapus transaksi ini? Saldo akan dihitung ulang.', async () => { try { await send('deleteTransaction', { id: d.del }); render(); } catch (x) {} });
  else if (d.pg) { TXF.page += +d.pg; $('#txlist').innerHTML = txList(); }
  else if (d.eacc) accountForm(S.accounts.find(a => a.id === d.eacc));
  else if (d.dacc) confirmDo('Hapus rekening ini?', async () => { try { await send('deleteAccount', { id: d.dacc }); render(); } catch (x) {} });
  else if (d.rec) reconcile(d.rec);
  else if (d.dtf) confirmDo('Hapus transfer ini? Saldo kedua rekening dihitung ulang.', async () => { try { await send('deleteTransfer', { id: d.dtf }); render(); } catch (x) {} });
  else if (d.bud) budgetForm(d.bud);
  else if (d.sav) savingsForm(d.sav);
  else if (d.egoal) goalForm(S.goals.find(g => g.id === d.egoal));
  else if (d.dgoal) confirmDo('Hapus target ini?', async () => { try { await send('deleteSavingsGoal', { id: d.dgoal }); render(); } catch (x) {} });
  else if (d.ecat) categoryForm(S.categories.find(c => c.id === d.ecat));
  else if (d.dcat) confirmDo('Hapus kategori ini? Transaksi lama tetap tersimpan.', async () => { try { await send('deleteCategory', { id: d.dcat }); render(); } catch (x) {} });
  else if (d.exp === 'csv') download('dompetq-' + MONTH + '.csv', csvOf(inMonth(MONTH)), 'text/csv');
  else if (d.exp === 'csvall') download('dompetq-semua.csv', csvOf(S.transactions), 'text/csv');
  else if (d.exp === 'json') download('dompetq-backup-' + today() + '.json', JSON.stringify(S, null, 2), 'application/json');
  else if (d.act) ({
    transfer: transferForm, addacc: () => accountForm(), addgoal: () => goalForm(), addcat: () => categoryForm(), print: () => print(),
    logout: () => { google.accounts.id.disableAutoSelect(); showLogin(); },
    backup: async () => { try { const r = await api('backupDatabase'); toast('Backup dibuat: ' + r.name); } catch (x) { toast(x.message, true); } }
  })[d.act]();
});
document.addEventListener('change', e => { const t = e.target; if (t.dataset.month !== undefined) { if (t.value) { MONTH = t.value; render(); } } else if (t.dataset.f && t.dataset.f !== 'q') { TXF[t.dataset.f] = t.value; TXF.page = 1; $('#txlist').innerHTML = txList(); } });
document.addEventListener('input', e => { if (e.target.dataset.f === 'q') { TXF.q = e.target.value; TXF.page = 1; $('#txlist').innerHTML = txList(); } });

// ---------- Boot ----------
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(r => r.addEventListener('updatefound', () => { const n = r.installing; n && n.addEventListener('statechange', () => { if (n.state === 'installed' && navigator.serviceWorker.controller) toast('Versi baru tersedia. Muat ulang aplikasi.'); }); })).catch(() => {});
addEventListener('load', () => { if (TOKEN) start(); else showLogin(); });
