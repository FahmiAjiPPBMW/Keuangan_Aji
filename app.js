(() => {
  const $ = (s) => document.querySelector(s);
  const state = { transactions: [], categories: { Pemasukan: [], Pengeluaran: [] }, period: 'daily', report: [], page: 'input' };
  const rupiah = n => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(n) || 0);
  const today = () => new Date().toLocaleDateString('en-CA');
  const monthNow = () => today().slice(0, 7);
  const dateLabel = s => new Date(s + 'T00:00:00').toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
  const safe = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const isConfigured = () => window.APP_CONFIG && /^https:\/\/script\.google\.com\//.test(APP_CONFIG.API_URL) && !APP_CONFIG.API_URL.includes('PASTE_');

  function api(action, payload = {}) {
    return new Promise((resolve, reject) => {
      if (!isConfigured()) return reject(new Error('Atur API_URL dan API_KEY di file config.js.'));
      const callback = 'dompetku_' + Date.now() + '_' + Math.floor(Math.random() * 100000);
      const script = document.createElement('script');
      const timer = setTimeout(() => { cleanup(); reject(new Error('Koneksi ke database timeout.')); }, 20000);
      function cleanup() { clearTimeout(timer); delete window[callback]; script.remove(); }
      window[callback] = result => {
        cleanup();
        if (result && result.ok) resolve(result.data);
        else reject(new Error(result?.error || 'Terjadi kesalahan API.'));
      };
      const encoded = encodeURIComponent(JSON.stringify(payload));
      script.src = `${APP_CONFIG.API_URL}?action=${encodeURIComponent(action)}&key=${encodeURIComponent(APP_CONFIG.API_KEY)}&payload=${encoded}&callback=${callback}&_=${Date.now()}`;
      script.onerror = () => { cleanup(); reject(new Error('Gagal menghubungi Apps Script. Periksa URL dan izin deployment.')); };
      document.body.appendChild(script);
    });
  }

  function toast(message, error = false) {
    const el = $('#toast'); el.textContent = message; el.classList.toggle('error', error); el.classList.add('show');
    setTimeout(() => el.classList.remove('show'), 3000);
  }
  function sum(items) {
    return items.reduce((a, t) => { a[t.type === 'Pemasukan' ? 'income' : 'expense'] += Number(t.amount); a.count++; return a; }, { income: 0, expense: 0, count: 0, get balance() { return this.income - this.expense; } });
  }
  function inMonth(t, month) { return t.date.startsWith(month); }
  function monthItems(month) { return state.transactions.filter(t => inMonth(t, month)); }

  async function loadData() {
    $('#connectionText').textContent = 'Mengambil data...';
    try {
      const [transactions, categories] = await Promise.all([api('list'), api('categories')]);
      state.transactions = transactions; state.categories = categories;
      $('#connectionText').textContent = 'Database tersambung';
      $('.status-dot').classList.add('online');
      renderAll();
    } catch (e) {
      $('#connectionText').textContent = 'Database belum tersambung';
      $('.status-dot').classList.remove('online');
      toast(e.message, true);
      renderAll();
    }
  }

  function renderAll() {
    renderInput(); renderFormCategories(); renderFormula(); renderReport(); renderCharts(); renderDashboard();
  }
  function renderInput() {
    const month = $('#inputMonth').value || monthNow();
    const s = sum(monthItems(month));
    $('#inputIncome').textContent = rupiah(s.income); $('#inputExpense').textContent = rupiah(s.expense); $('#inputBalance').textContent = rupiah(s.balance);
    const type = $('#typeFilter').value;
    const rows = state.transactions.filter(t => t.date.startsWith(month) && (!type || t.type === type));
    $('#transactionRows').innerHTML = rows.length ? rows.map(t => `<tr>
      <td>${dateLabel(t.date)}</td><td><span class="pill ${t.type === 'Pemasukan' ? 'income' : 'expense'}">${t.type}</span></td>
      <td>${safe(t.category)}</td><td>${safe(t.note || '—')}</td><td>${safe(t.method)}</td>
      <td class="align-right amount ${t.type === 'Pemasukan' ? 'positive-text' : 'negative-text'}">${t.type === 'Pemasukan' ? '+' : '−'}${rupiah(t.amount)}</td>
      <td class="actions"><button data-edit="${safe(t.id)}" title="Edit">✎</button><button data-delete="${safe(t.id)}" title="Hapus">×</button></td></tr>`).join('') : '<tr><td colspan="7" class="empty">Belum ada transaksi pada bulan ini.</td></tr>';
  }
  function renderFormCategories() {
    const type = $('#transactionType').value;
    const cats = state.categories[type] || [];
    $('#transactionCategory').innerHTML = cats.map(c => `<option>${safe(c)}</option>`).join('') || '<option value="">Tambahkan kategori di sheet Kategori</option>';
  }
  function renderFormula() {
    const s = sum(state.transactions);
    $('#formulaIncome').textContent = rupiah(s.income); $('#formulaExpense').textContent = rupiah(s.expense); $('#formulaBalance').textContent = rupiah(s.balance);
  }
  function getRange() {
    let from = $('#dateFrom').value, to = $('#dateTo').value;
    if (!from || !to) {
      const now = new Date();
      if (state.period === 'daily') from = to = today();
      if (state.period === 'monthly') { from = monthNow() + '-01'; to = today(); }
      if (state.period === 'weekly') {
        const d = new Date(now); const day = (d.getDay() + 6) % 7; d.setDate(d.getDate() - day);
        from = d.toLocaleDateString('en-CA'); to = today();
      }
      $('#dateFrom').value = from; $('#dateTo').value = to;
    }
    return { from, to };
  }
  function groupKey(date, period) {
    if (period === 'monthly') return date.slice(0, 7);
    if (period === 'weekly') {
      const d = new Date(date + 'T00:00:00'); d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
      return 'Minggu ' + d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
    }
    return date;
  }
  function renderReport() {
    const { from, to } = getRange();
    const rows = state.transactions.filter(t => t.date >= from && t.date <= to);
    const s = sum(rows);
    $('#reportIncome').textContent = rupiah(s.income); $('#reportExpense').textContent = rupiah(s.expense); $('#reportBalance').textContent = rupiah(s.balance);
    const groups = {};
    rows.forEach(t => {
      const key = groupKey(t.date, state.period);
      if (!groups[key]) groups[key] = { income: 0, expense: 0 };
      groups[key][t.type === 'Pemasukan' ? 'income' : 'expense'] += Number(t.amount);
    });
    const entries = Object.entries(groups).sort((a,b) => b[0].localeCompare(a[0]));
    $('#reportRows').innerHTML = entries.length ? entries.map(([k,v]) => `<tr><td>${safe(k)}</td><td class="align-right positive-text">${rupiah(v.income)}</td><td class="align-right negative-text">${rupiah(v.expense)}</td><td class="align-right">${rupiah(v.income-v.expense)}</td></tr>`).join('') : '<tr><td colspan="4" class="empty">Tidak ada transaksi pada rentang tanggal ini.</td></tr>';
  }
  function renderCharts() {
    const month = $('#chartMonth').value || monthNow(), rows = monthItems(month);
    const days = {};
    rows.forEach(t => { const d = t.date.slice(8,10); if (!days[d]) days[d] = {income:0,expense:0}; days[d][t.type === 'Pemasukan' ? 'income' : 'expense'] += t.amount; });
    const max = Math.max(1, ...Object.values(days).flatMap(x => [x.income,x.expense]));
    const keys = Object.keys(days).sort();
    $('#dailyChart').innerHTML = keys.length ? keys.map(k => `<div class="bar-group"><div class="bars"><i class="bar income-bar" style="height:${Math.max(3,days[k].income/max*100)}%" title="${rupiah(days[k].income)}"></i><i class="bar expense-bar" style="height:${Math.max(3,days[k].expense/max*100)}%" title="${rupiah(days[k].expense)}"></i></div><small>${k}</small></div>`).join('') : '<div class="empty">Belum ada data grafik.</div>';
    const cats = {};
    rows.filter(t => t.type === 'Pengeluaran').forEach(t => cats[t.category] = (cats[t.category] || 0) + t.amount);
    const catEntries = Object.entries(cats).sort((a,b) => b[1]-a[1]);
    const total = catEntries.reduce((a,x) => a+x[1],0);
    $('#categoryChart').innerHTML = catEntries.length ? catEntries.map(([k,v]) => `<div class="cat-row"><div><span>${safe(k)}</span><b>${rupiah(v)}</b></div><div class="track"><i style="width:${total ? v/total*100 : 0}%"></i></div></div>`).join('') : '<div class="empty">Belum ada pengeluaran.</div>';
  }
  function renderDashboard() {
    const month = $('#dashboardMonth').value || monthNow(), rows = monthItems(month), s = sum(rows);
    $('#dashboardBalance').textContent = rupiah(s.balance); $('#dashboardIncome').textContent = rupiah(s.income);
    $('#dashboardExpense').textContent = rupiah(s.expense); $('#dashboardCount').textContent = s.count;
    $('#dashboardCaption').textContent = `${s.count} transaksi tercatat pada ${month}`;
    $('#recentTransactions').innerHTML = state.transactions.slice(0,5).map(t => `<div class="recent-item"><div class="recent-icon ${t.type === 'Pemasukan' ? 'in' : 'out'}">${t.type === 'Pemasukan' ? '↙' : '↗'}</div><div class="recent-info"><b>${safe(t.category)}</b><small>${dateLabel(t.date)} · ${safe(t.note || t.type)}</small></div><strong class="${t.type === 'Pemasukan' ? 'positive-text' : 'negative-text'}">${t.type === 'Pemasukan' ? '+' : '−'}${rupiah(t.amount)}</strong></div>`).join('') || '<div class="empty">Belum ada transaksi.</div>';
  }

  function showPage(page) {
    state.page = page;
    document.querySelectorAll('.page').forEach(p => p.classList.toggle('active', p.id === 'page-' + page));
    document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.page === page));
    $('#pageTitle').textContent = ({input:'Tabel Input',rumus:'Rumus',rekap:'Rekap',grafik:'Grafik',dashboard:'Dashboard'})[page];
    if (page === 'rekap') renderReport();
  }
  function openForm(item) {
    $('#transactionForm').reset(); $('#transactionId').value = item?.id || '';
    $('#transactionDate').value = item?.date || today(); $('#transactionType').value = item?.type || 'Pengeluaran';
    renderFormCategories(); $('#transactionCategory').value = item?.category || $('#transactionCategory').value;
    $('#transactionAmount').value = item?.amount || ''; $('#transactionNote').value = item?.note || '';
    $('#transactionMethod').value = item?.method || 'Tunai'; $('#dialogTitle').textContent = item ? 'Edit transaksi' : 'Transaksi baru';
    $('#formMessage').textContent = ''; $('#transactionDialog').showModal();
  }

  $('#mainNav').addEventListener('click', e => { const b = e.target.closest('[data-page]'); if (b) showPage(b.dataset.page); });
  document.addEventListener('click', async e => {
    const edit = e.target.closest('[data-edit]'), del = e.target.closest('[data-delete]'), go = e.target.closest('[data-goto]');
    if (edit) { const item = state.transactions.find(t => t.id === edit.dataset.edit); if (item) openForm(item); }
    if (del && confirm('Hapus transaksi ini?')) { try { await api('delete', {id:del.dataset.delete}); toast('Transaksi dihapus.'); await loadData(); } catch(err) { toast(err.message,true); } }
    if (go) showPage(go.dataset.goto);
  });
  $('#newTransactionBtn').addEventListener('click', () => openForm());
  $('#closeDialog').addEventListener('click', () => $('#transactionDialog').close());
  $('#cancelDialog').addEventListener('click', () => $('#transactionDialog').close());
  $('#transactionType').addEventListener('change', renderFormCategories);
  $('#transactionForm').addEventListener('submit', async e => {
    e.preventDefault();
    const button = $('#saveButton'); button.disabled = true; button.textContent = 'Menyimpan...';
    const item = { id:$('#transactionId').value, date:$('#transactionDate').value, type:$('#transactionType').value, category:$('#transactionCategory').value, amount:Number($('#transactionAmount').value), note:$('#transactionNote').value.trim(), method:$('#transactionMethod').value };
    try { await api('save', item); $('#transactionDialog').close(); toast('Transaksi berhasil disimpan.'); await loadData(); }
    catch(err) { $('#formMessage').textContent = err.message; }
    finally { button.disabled = false; button.textContent = 'Simpan transaksi'; }
  });
  $('#inputMonth').addEventListener('change', renderInput); $('#typeFilter').addEventListener('change', renderInput);
  document.querySelectorAll('[data-period]').forEach(b => b.addEventListener('click', () => {
    state.period = b.dataset.period; document.querySelectorAll('[data-period]').forEach(x => x.classList.toggle('selected', x === b));
    $('#dateFrom').value = ''; $('#dateTo').value = ''; renderReport();
  }));
  $('#applyReport').addEventListener('click', renderReport);
  ['chartMonth','dashboardMonth'].forEach(id => $('#' + id).addEventListener('change', renderAll));
  $('#refreshBtn').addEventListener('click', loadData);

  ['inputMonth','chartMonth','dashboardMonth'].forEach(id => $('#' + id).value = monthNow());
  $('#dateFrom').value = monthNow() + '-01'; $('#dateTo').value = today();
  if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
  loadData();
})();