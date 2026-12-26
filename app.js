(() => {
  const $ = (s) => document.querySelector(s);
  const state = { transactions: [], categories: { Pemasukan: [], Pengeluaran: [] }, period: 'daily', report: [], page: 'dashboard' };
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
    renderInput(); renderFormCategories(); renderReport(); renderCharts(); renderDashboard();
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
    $('#pageTitle').textContent = ({input:'Dompet',rekap:'Laporan',grafik:'Grafik',dashboard:'Beranda',settings:'Pengaturan'})[page];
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

  // Appearance: 54 curated accent colors + light/dark mode.
  const themeNames = [
    'Ocean Blue','Royal Blue','Sky Blue','Cyan','Teal','Turquoise','Emerald','Forest','Lime',
    'Olive','Mint','Sage','Jade','Green Apple','Spring','Gold','Amber','Orange','Tangerine',
    'Coral','Vermilion','Red','Rose','Pink','Hot Pink','Fuchsia','Magenta','Plum',
    'Purple','Violet','Indigo','Lavender','Periwinkle','Slate Blue','Steel','Navy',
    'Midnight','Graphite','Charcoal','Warm Gray','Stone','Taupe','Brown','Chocolate',
    'Copper','Bronze','Sand','Mustard','Citrus','Aqua','Lagoon','Ice','Orchid','Berry'
  ];
  const themeColors = [
    '#0875c9','#2457d6','#3296e8','#00a6c7','#008f91','#19a7a0','#269b69','#28734e','#77a928',
    '#858d28','#55ad83','#789b83','#159b83','#48a83b','#86b94a','#c99a18','#d58a16','#e17b24',
    '#ed6b35','#e66b63','#d94c3f','#cc3f4d','#d94f75','#df6599','#d83c91','#bd3eaa','#a83d9e','#8b4c9e',
    '#7548aa','#6847c8','#4c55b9','#9077c8','#7889d6','#526b9e','#547d96','#263f70',
    '#25334e','#4b5563','#3d4651','#777b80','#8c8175','#9b8272','#946d50','#795039',
    '#b56e45','#a77738','#b59b70','#b39a29','#a5a92a','#219eac','#318b9c','#8aaeb9','#a15d9c','#a94473'
  ];
  let selectedTheme = Number(localStorage.getItem('dompetku-theme') || 0);
  let selectedMode = localStorage.getItem('dompetku-mode') || 'light';
  function applyAppearance() {
    const color = themeColors[selectedTheme] || themeColors[0];
    document.documentElement.style.setProperty('--accent', color);
    const rgb = color.match(/[A-Fa-f0-9]{2}/g).map(x => parseInt(x,16)).join(',');
    document.documentElement.style.setProperty('--accent-rgb', rgb);
    document.documentElement.dataset.mode = selectedMode;
    $('#themeModeBtn').textContent = selectedMode === 'dark' ? '☀' : '☾';
    document.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('selected', b.dataset.mode === selectedMode));
    $('#themeName') && ($('#themeName').textContent = themeNames[selectedTheme] || themeNames[0]);
    document.querySelectorAll('.theme-swatch').forEach((b,i) => b.classList.toggle('selected', i === selectedTheme));
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = selectedMode === 'dark' ? '#101722' : color;
    localStorage.setItem('dompetku-theme', String(selectedTheme));
    localStorage.setItem('dompetku-mode', selectedMode);
  }
  function buildThemeGrid() {
    const grid = $('#themeGrid');
    if (!grid) return;
    grid.innerHTML = themeColors.map((color,i) => `<button type="button" class="theme-swatch" style="--swatch:${color}" data-theme="${i}" title="${themeNames[i]}" aria-label="Tema ${themeNames[i]}"></button>`).join('');
    grid.addEventListener('click', e => {
      const b = e.target.closest('[data-theme]');
      if (!b) return;
      selectedTheme = Number(b.dataset.theme);
      applyAppearance();
    });
  }
  $('#themeModeBtn').addEventListener('click', () => { selectedMode = selectedMode === 'dark' ? 'light' : 'dark'; applyAppearance(); });
  document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => { selectedMode = b.dataset.mode; applyAppearance(); }));
  buildThemeGrid();
  applyAppearance();

  // Local device PIN gate. First launch asks the owner to create a PIN.
  const pinKey = 'dompetku-local-pin-v1';
  const nameKey = 'dompetku-profile-name';
  async function hashPin(pin) {
    const bytes = new TextEncoder().encode(pin);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest)).map(x => x.toString(16).padStart(2,'0')).join('');
  }
  function showAuth(setup=false) {
    const screen = $('#authScreen');
    screen.classList.add('visible');
    $('#authConfirm').hidden = !setup;
    $('#authConfirmLabel').hidden = !setup;
    $('#authPinLabel').textContent = setup ? 'Buat PIN baru (4–12 angka)' : 'PIN aplikasi';
    $('#authIntro').textContent = setup ? 'Buat PIN untuk mengunci aplikasi di perangkat ini.' : 'Masukkan PIN untuk membuka DOMPETKU.';
    $('#authSubmit').textContent = setup ? 'Simpan PIN & lanjutkan' : 'Masuk';
    $('#authMessage').textContent = '';
    $('#authPin').value = ''; $('#authConfirm').value = '';
    $('#authPin').focus();
  }
  $('#authForm').addEventListener('submit', async e => {
    e.preventDefault();
    const pin = $('#authPin').value;
    const isSetup = !localStorage.getItem(pinKey) || $('#authConfirm').hidden === false;
    if (!/^\d{4,12}$/.test(pin)) { $('#authMessage').textContent = 'PIN harus terdiri dari 4–12 angka.'; return; }
    if (isSetup) {
      if (pin !== $('#authConfirm').value) { $('#authMessage').textContent = 'Konfirmasi PIN belum sama.'; return; }
      localStorage.setItem(pinKey, await hashPin(pin));
      sessionStorage.setItem('dompetku-unlocked','1');
      $('#authScreen').classList.remove('visible');
      toast('PIN perangkat berhasil dibuat.');
    } else if (await hashPin(pin) === localStorage.getItem(pinKey)) {
      sessionStorage.setItem('dompetku-unlocked','1');
      $('#authScreen').classList.remove('visible');
      toast('Selamat datang kembali.');
    } else $('#authMessage').textContent = 'PIN tidak sesuai. Coba lagi.';
  });
  $('#changePinBtn').addEventListener('click', () => showAuth(true));
  $('#lockAppBtn').addEventListener('click', () => showAuth(false));
  $('#profileBtn').addEventListener('click', () => showPage('settings'));
  $('#profileName').value = localStorage.getItem(nameKey) || '';
  $('#profileName').addEventListener('change', e => {
    localStorage.setItem(nameKey, e.target.value.trim());
    $('#profileBtn').textContent = (e.target.value.trim() || 'DK').slice(0,2).toUpperCase();
  });
  $('#profileBtn').textContent = (localStorage.getItem(nameKey) || 'DK').slice(0,2).toUpperCase();
  if (!sessionStorage.getItem('dompetku-unlocked')) {
    // Session-only unlock: refresh/new browser session asks for PIN again.
    showAuth(!localStorage.getItem(pinKey));
  }

  loadData();
})();