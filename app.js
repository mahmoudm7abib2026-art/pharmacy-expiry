
const STORAGE_KEY = 'moaz_pharmacy_catalog_v1';
let catalog = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');

// Seed sample items if empty
if (catalog.length === 0) {
  catalog = [
    { nameAr: 'بنادول إكسترا', nameEn: 'Panadol Extra', gtin: '6281086000011', price: 15.5, isFocusList: true },
    { nameAr: 'جافيسكون شراب', nameEn: 'Gaviscon Syrup', gtin: '5000158068452', price: null, isFocusList: false }
  ];
  saveCatalog();
}

function saveCatalog() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(catalog));
}

// Tabs
function switchTab(id, btn) {
  document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach(el => el.classList.remove('active'));
  document.getElementById('tab-' + id).classList.add('active');
  btn.classList.add('active');
  if (id === 'focus') renderFocusList();
}

// AMOLED Mode
function toggleAmoled() {
  document.body.classList.toggle('amoled-mode');
}

// Arabic Fuzzy Normalization
function normalizeArabic(text) {
  if (!text) return '';
  return text
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\u064B-\u065F]/g, '')
    .replace(/(.)\1+/g, '$1')
    .replace(/ا/g, '');
}

function addCatalogItem() {
  const nameAr = document.getElementById('new-name-ar').value.trim();
  const nameEn = document.getElementById('new-name-en').value.trim();
  const gtin = document.getElementById('new-gtin').value.trim();
  const priceRaw = document.getElementById('new-price').value.trim();
  if (!nameAr && !nameEn) return;

  catalog.unshift({
    nameAr, nameEn, gtin,
    price: priceRaw ? parseFloat(priceRaw) : null,
    isFocusList: false
  });
  saveCatalog();
  document.getElementById('new-name-ar').value = '';
  document.getElementById('new-name-en').value = '';
  document.getElementById('new-gtin').value = '';
  document.getElementById('new-price').value = '';
  renderCatalog();
}

function renderCatalog() {
  const q = document.getElementById('search-input').value.trim();
  const normQ = normalizeArabic(q);
  const filtered = q ? catalog.filter(i =>
    normalizeArabic(i.nameAr).includes(normQ) ||
    normalizeArabic(i.nameEn).includes(normQ) ||
    (i.gtin || '').includes(q)
  ) : catalog;

  const container = document.getElementById('catalog-list');
  container.innerHTML = filtered.map((item, idx) => `
    <div class="item-card ${item.isFocusList ? 'focus' : ''}">
      <div>
        <div><strong>${item.nameAr || item.nameEn}</strong> ${item.isFocusList ? '<span class="focus-badge">⭐ لستة</span>' : ''}</div>
        <div class="muted">${item.nameEn || ''} | باركود: ${item.gtin || '---'}</div>
        <div class="muted">${item.price !== null ? 'السعر: ' + item.price + ' ر.س' : 'السعر: غير محدد'}</div>
      </div>
      <button onclick="toggleFocusItem('${item.gtin}')" class="btn secondary">${item.isFocusList ? 'إزالة' : '+ لستة'}</button>
    </div>
  `).join('');
}

function toggleFocusItem(gtin) {
  const item = catalog.find(i => i.gtin === gtin);
  if (!item) return;
  item.isFocusList = !item.isFocusList;
  saveCatalog();
  renderCatalog();
  renderFocusList();
}

function toggleFocusByBarcode() {
  const code = document.getElementById('focus-barcode-input').value.trim();
  if (!code) return;
  const item = catalog.find(i => i.gtin === code);
  if (item) {
    item.isFocusList = !item.isFocusList;
    saveCatalog();
    renderFocusList();
    renderCatalog();
    document.getElementById('focus-barcode-input').value = '';
  } else {
    alert('الصنف غير موجود في القاموس، أضفه أولاً من تبويبة القاموس.');
  }
}

function renderFocusList() {
  const focusItems = catalog.filter(i => i.isFocusList);
  const container = document.getElementById('focus-list-container');
  if (focusItems.length === 0) {
    container.innerHTML = '<div class="card muted">لا توجد أصناف في اللستة حالياً.</div>';
    return;
  }
  container.innerHTML = focusItems.map(item => `
    <div class="item-card focus">
      <div>
        <div><strong>⭐ ${item.nameAr || item.nameEn}</strong></div>
        <div class="muted">${item.gtin || ''} ${item.price !== null ? '| ' + item.price + ' ر.س' : ''}</div>
      </div>
      <button onclick="toggleFocusItem('${item.gtin}')" class="btn secondary">إزالة</button>
    </div>
  `).join('');
}

function exportFocusList() {
  const focusItems = catalog.filter(i => i.isFocusList);
  const blob = new Blob([JSON.stringify(focusItems, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'moaz_focus_list.json';
  a.click();
}

function importFocusList(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const imported = JSON.parse(e.target.result);
      imported.forEach(imp => {
        const existing = catalog.find(c => c.gtin === imp.gtin && imp.gtin);
        if (existing) {
          existing.isFocusList = true;
          if (imp.price !== undefined && imp.price !== null) existing.price = imp.price;
        } else {
          catalog.push({ ...imp, isFocusList: true });
        }
      });
      saveCatalog();
      renderFocusList();
      renderCatalog();
      alert('تم استيراد أصناف اللستة بنجاح!');
    } catch {
      alert('ملف غير صالح.');
    }
  };
  reader.readAsText(file);
}

// Expiry Speed Picker
let currentMonth = 0;
let currentYear = 26;
let lastTapTime = 0;

function tapMonth(val) {
  const now = Date.now();
  if (now - lastTapTime < 1500) {
    currentMonth = Math.min(12, currentMonth + val);
  } else {
    currentMonth = val;
  }
  lastTapTime = now;
  document.getElementById('selected-month').innerText = String(currentMonth).padStart(2, '0');
  updateExpiryBadge();
}

function resetMonth() {
  currentMonth = 0;
  document.getElementById('selected-month').innerText = '--';
  updateExpiryBadge();
}

function setYear(yr) {
  currentYear = yr;
  document.getElementById('selected-year').innerText = currentYear;
  updateExpiryBadge();
}

function changeYear(delta) {
  currentYear += delta;
  document.getElementById('selected-year').innerText = currentYear;
  updateExpiryBadge();
}

function updateExpiryBadge() {
  const badge = document.getElementById('expiry-badge');
  if (!currentMonth) {
    badge.innerText = 'اختر الشهر والسنة لحساب التنبيه';
    badge.style.background = 'var(--border)';
    badge.style.color = 'var(--text)';
    return;
  }
  const expiryDate = new Date(2000 + currentYear, currentMonth - 1, 1);
  const today = new Date();
  const diffMonths = (expiryDate.getFullYear() - today.getFullYear()) * 12 + (expiryDate.getMonth() - today.getMonth());

  if (diffMonths <= 1) {
    badge.innerText = 'حرج: أقل من شهر';
    badge.style.background = '#dc2626'; badge.style.color = '#fff';
  } else if (diffMonths <= 3) {
    badge.innerText = 'قريب: أقل من 3 شهور';
    badge.style.background = '#ea580c'; badge.style.color = '#fff';
  } else if (diffMonths <= 6) {
    badge.innerText = 'متابعة: أقل من 6 شهور';
    badge.style.background = '#ca8a04'; badge.style.color = '#fff';
  } else {
    badge.innerText = 'صالح (' + diffMonths + ' شهر)';
    badge.style.background = '#16a34a'; badge.style.color = '#fff';
  }
}

// Invoice Scanner preview
function previewInvoice(event) {
  const file = event.target.files[0];
  if (!file) return;
  const url = URL.createObjectURL(file);
  document.getElementById('invoice-preview-area').innerHTML = `
    <img src="${url}" style="max-width:100%; border-radius:8px; border:1px solid var(--border);" />
    <p class="muted">تم التقاط الفاتورة وجاهزة للتحليل عبر OCR / Gemini Vision API.</p>
  `;
}

// Auto Lock (2 minutes)
let autoLockEnabled = true;
let inactivityTimer;
function resetInactivityTimer() {
  clearTimeout(inactivityTimer);
  if (!autoLockEnabled) return;
  inactivityTimer = setTimeout(lockApp, 120000);
}
['click', 'touchstart', 'keypress', 'scroll'].forEach(evt =>
  document.addEventListener(evt, resetInactivityTimer, true)
);

function toggleAutoLock() {
  autoLockEnabled = !autoLockEnabled;
  document.getElementById('autolock-btn').innerText = autoLockEnabled ? 'مفعل ✓' : 'متوقف';
  resetInactivityTimer();
}

function lockApp() {
  document.getElementById('lock-screen').classList.remove('hidden');
}

function unlockWithPin() {
  const pin = document.getElementById('pin-input').value;
  if (pin === '1234') {
    document.getElementById('lock-screen').classList.add('hidden');
    document.getElementById('pin-input').value = '';
    document.getElementById('lock-error').innerText = '';
    resetInactivityTimer();
  } else {
    document.getElementById('lock-error').innerText = 'الرمز غير صحيح (الافتراضي 1234)';
  }
}

async function unlockWithBiometric() {
  if (!window.PublicKeyCredential) {
    document.getElementById('lock-error').innerText = 'المتصفح لا يدعم WebAuthn، استخدم رمز PIN.';
    return;
  }
  try {
    document.getElementById('lock-error').innerText = 'اربط WebAuthn بمفتاحك على HTTPS، استخدم 1234 حالياً.';
  } catch (e) {
    document.getElementById('lock-error').innerText = 'تعذر التحقق بالبصمة.';
  }
}

// App Health Check
async function runAppHealthCheck() {
  const start = performance.now();
  const totalItems = catalog.length;
  const focusCount = catalog.filter(i => i.isFocusList).length;
  const speedMs = (performance.now() - start).toFixed(2);
  let storageInfo = 'غير متاح';
  if (navigator.storage && navigator.storage.estimate) {
    const { usage, quota } = await navigator.storage.estimate();
    storageInfo = `${(usage / (1024 * 1024)).toFixed(2)} MB من أصل ${(quota / (1024 * 1024)).toFixed(0)} MB`;
  }
  document.getElementById('health-results').innerHTML = `
    <div>إجمالي الأصناف: <strong>${totalItems}</strong></div>
    <div>أصناف اللستة: <strong>${focusCount}</strong></div>
    <div>سرعة القراءة: <strong>${speedMs} ms</strong></div>
    <div>المساحة المستخدمة: <strong>${storageInfo}</strong></div>
    <div>الحالة: <strong>${navigator.onLine ? 'متصل بالإنترنت' : 'أوفلاين (يعمل محلياً)'}</strong></div>
  `;
}

// Init
renderCatalog();
resetInactivityTimer();
