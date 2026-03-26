/* ============================================================
   GARAGE APP – Komplette Logik
   ============================================================ */

// ---- State ----
let currentCarId = null;
let currentTab = 'fuel';
let tempCarImages = [];
let tempServiceImages = [];
let deferredPrompt = null;

// ---- Data helpers ----
const DB = {
  get(key) { try { return JSON.parse(localStorage.getItem(key)) || []; } catch { return []; } },
  set(key, val) { localStorage.setItem(key, JSON.stringify(val)); },
  id() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
};

function getCars() { return DB.get('garage_cars'); }
function saveCars(c) { DB.set('garage_cars', c); }
function getCarById(id) { return getCars().find(c => c.id === id); }

function getFuels(carId) { return DB.get('garage_fuel_' + carId); }
function saveFuels(carId, f) { DB.set('garage_fuel_' + carId, f); }

function getServices(carId) { return DB.get('garage_svc_' + carId); }
function saveServices(carId, s) { DB.set('garage_svc_' + carId, s); }

// ---- Navigation ----
function navTo(page, opts) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));

  // Reset nav highlight
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  switch (page) {
    case 'home':
      show('pageHome');
      renderHome();
      setNav('home');
      break;
    case 'addCar':
      show('pageAddCar');
      initAddCar(opts);
      setNav('addCar');
      break;
    case 'carDetail':
      show('pageCarDetail');
      renderCarDetail();
      setNav('home');
      break;
    case 'addFuel':
      show('pageAddFuel');
      initAddFuel(opts);
      break;
    case 'addService':
      show('pageAddService');
      initAddService(opts);
      break;
  }
}

function show(id) {
  const el = document.getElementById(id);
  el.classList.add('active');
  window.scrollTo(0, 0);
}

function setNav(name) {
  document.querySelectorAll('.nav-item').forEach(n => {
    n.classList.toggle('active', n.dataset.nav === name);
  });
}

// ---- Render Home ----
function renderHome() {
  const cars = getCars();
  const list = document.getElementById('carList');
  const empty = document.getElementById('emptyHome');
  const addBtn = document.getElementById('addCarBtn');
  const sub = document.getElementById('homeSubtitle');

  if (cars.length === 0) {
    list.innerHTML = '';
    empty.style.display = '';
    addBtn.style.display = 'none';
    sub.textContent = '';
    return;
  }

  empty.style.display = 'none';
  addBtn.style.display = '';
  sub.textContent = cars.length + (cars.length === 1 ? ' Fahrzeug' : ' Fahrzeuge');

  list.innerHTML = cars.map((car, i) => `
    <div class="card car-card animate-in" style="animation-delay:${i * 0.05}s" onclick="currentCarId='${car.id}';navTo('carDetail')">
      ${car.images && car.images.length
        ? `<img class="car-card-img" src="${car.images[0]}" alt="${esc(car.name)}">`
        : `<div class="car-card-placeholder"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9L18 10l-2.7-3.6A2 2 0 0013.7 5H10.3a2 2 0 00-1.6.8L6 9l-2.5 1.1C2.7 10.7 2 11.5 2 12.4V16c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/></svg></div>`
      }
      <div class="car-card-info">
        <h3>${esc(car.name)}</h3>
        <p>${esc(car.model || '')}${car.year ? ' · ' + car.year : ''}</p>
      </div>
      <div class="car-card-arrow"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg></div>
    </div>
  `).join('');
}

// ---- Add / Edit Car ----
function initAddCar(opts) {
  const isEdit = opts && opts.editId;
  document.getElementById('addCarTitle').textContent = isEdit ? 'Auto bearbeiten' : 'Auto hinzufügen';
  document.getElementById('carEditId').value = isEdit ? opts.editId : '';
  document.getElementById('deleteCarBtn').style.display = isEdit ? '' : 'none';

  if (isEdit) {
    const car = getCarById(opts.editId);
    document.getElementById('carName').value = car.name || '';
    document.getElementById('carModel').value = car.model || '';
    document.getElementById('carYear').value = car.year || '';
    tempCarImages = car.images ? [...car.images] : [];
  } else {
    document.getElementById('carName').value = '';
    document.getElementById('carModel').value = '';
    document.getElementById('carYear').value = '';
    tempCarImages = [];
  }
  renderCarImagePreview();
}

function saveCar() {
  const name = document.getElementById('carName').value.trim();
  if (!name) { toast('Bitte Name eingeben'); return; }

  const editId = document.getElementById('carEditId').value;
  const cars = getCars();

  const data = {
    name,
    model: document.getElementById('carModel').value.trim(),
    year: document.getElementById('carYear').value.trim(),
    images: tempCarImages
  };

  if (editId) {
    const idx = cars.findIndex(c => c.id === editId);
    if (idx !== -1) { cars[idx] = { ...cars[idx], ...data }; }
    saveCars(cars);
    currentCarId = editId;
    toast('Auto aktualisiert');
    navTo('carDetail');
  } else {
    data.id = DB.id();
    cars.push(data);
    saveCars(cars);
    currentCarId = data.id;
    toast('Auto hinzugefügt');
    navTo('carDetail');
  }
}

// Delete car handler
document.getElementById('deleteCarBtn').addEventListener('click', () => {
  const editId = document.getElementById('carEditId').value;
  if (!editId) return;
  confirm('Auto löschen?', 'Alle Daten (Tankfüllungen, Wartungen) werden gelöscht.', () => {
    let cars = getCars().filter(c => c.id !== editId);
    saveCars(cars);
    localStorage.removeItem('garage_fuel_' + editId);
    localStorage.removeItem('garage_svc_' + editId);
    toast('Auto gelöscht');
    navTo('home');
  });
});

// ---- Car Image Upload ----
document.getElementById('carImgUpload').addEventListener('click', () => document.getElementById('carImgInput').click());
document.getElementById('carImgInput').addEventListener('change', async (e) => {
  for (const file of e.target.files) {
    const b64 = await compressImage(file);
    if (b64) tempCarImages.push(b64);
  }
  e.target.value = '';
  renderCarImagePreview();
});

function renderCarImagePreview() {
  const grid = document.getElementById('carImgPreview');
  grid.innerHTML = tempCarImages.map((img, i) => `
    <div class="img-preview-item">
      <img src="${img}" onclick="openViewer('${img.substring(0, 50)}', ${i}, 'car')" alt="">
      <button class="img-delete" onclick="event.stopPropagation();tempCarImages.splice(${i},1);renderCarImagePreview()">&times;</button>
    </div>
  `).join('');
}

// ---- Render Car Detail ----
function renderCarDetail() {
  const car = getCarById(currentCarId);
  if (!car) { navTo('home'); return; }

  document.getElementById('editCarBtn').onclick = () => navTo('addCar', { editId: car.id });

  const header = document.getElementById('carDetailHeader');
  header.innerHTML = `
    ${car.images && car.images.length
      ? `<img src="${car.images[0]}" alt="${esc(car.name)}" style="width:100%;height:200px;object-fit:cover;border-radius:var(--radius);margin-bottom:16px;cursor:pointer" onclick="openViewer(this.src)">`
      : ''}
    <h2>${esc(car.name)}</h2>
    <p class="text-dim" style="margin-bottom:20px">${esc(car.model || '')}${car.year ? ' · ' + car.year : ''}</p>
  `;

  switchTab(currentTab);
}

// ---- Tabs ----
function switchTab(tab) {
  currentTab = tab;
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tab));
  document.getElementById('tabFuel').style.display = tab === 'fuel' ? '' : 'none';
  document.getElementById('tabService').style.display = tab === 'service' ? '' : 'none';

  if (tab === 'fuel') renderFuelList();
  else renderServiceList();
}

// ---- Fuel ----
function initAddFuel(opts) {
  const isEdit = opts && opts.editId;
  document.getElementById('addFuelTitle').textContent = isEdit ? 'Tankfüllung bearbeiten' : 'Neue Tankfüllung';
  document.getElementById('fuelEditId').value = isEdit || '';
  document.getElementById('deleteFuelBtn').style.display = isEdit ? '' : 'none';

  if (isEdit) {
    const entry = getFuels(currentCarId).find(f => f.id === isEdit);
    if (entry) {
      document.getElementById('fuelDate').value = entry.date || '';
      document.getElementById('fuelLiters').value = entry.liters || '';
      document.getElementById('fuelPrice').value = entry.price || '';
      document.getElementById('fuelMileage').value = entry.mileage || '';
    }
  } else {
    document.getElementById('fuelDate').value = new Date().toISOString().slice(0, 10);
    document.getElementById('fuelLiters').value = '';
    document.getElementById('fuelPrice').value = '';
    document.getElementById('fuelMileage').value = '';
  }
}

function saveFuel() {
  const liters = parseFloat(document.getElementById('fuelLiters').value);
  if (!liters) { toast('Bitte Liter eingeben'); return; }

  const editId = document.getElementById('fuelEditId').value;
  let fuels = getFuels(currentCarId);

  const data = {
    date: document.getElementById('fuelDate').value,
    liters: liters,
    price: parseFloat(document.getElementById('fuelPrice').value) || 0,
    mileage: parseInt(document.getElementById('fuelMileage').value) || 0
  };

  if (editId) {
    const idx = fuels.findIndex(f => f.id === editId);
    if (idx !== -1) fuels[idx] = { ...fuels[idx], ...data };
    toast('Tankfüllung aktualisiert');
  } else {
    data.id = DB.id();
    fuels.push(data);
    toast('Tankfüllung gespeichert');
  }

  fuels.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  saveFuels(currentCarId, fuels);
  navTo('carDetail');
}

document.getElementById('deleteFuelBtn').addEventListener('click', () => {
  const editId = document.getElementById('fuelEditId').value;
  if (!editId) return;
  confirm('Tankfüllung löschen?', 'Dieser Eintrag wird unwiderruflich gelöscht.', () => {
    let fuels = getFuels(currentCarId).filter(f => f.id !== editId);
    saveFuels(currentCarId, fuels);
    toast('Gelöscht');
    navTo('carDetail');
  });
});

function renderFuelList() {
  const fuels = getFuels(currentCarId);
  const list = document.getElementById('fuelList');
  const empty = document.getElementById('emptyFuel');
  const stats = document.getElementById('fuelStats');

  if (fuels.length === 0) {
    list.innerHTML = '';
    empty.style.display = '';
    stats.innerHTML = '';
    return;
  }
  empty.style.display = 'none';

  // Calculate stats
  const totalLiters = fuels.reduce((s, f) => s + (f.liters || 0), 0);
  const totalCost = fuels.reduce((s, f) => s + (f.price || 0), 0);

  // Average consumption: need at least 2 entries with mileage
  let avgConsumption = '–';
  const withMileage = fuels.filter(f => f.mileage > 0).sort((a, b) => a.mileage - b.mileage);
  if (withMileage.length >= 2) {
    const first = withMileage[0];
    const last = withMileage[withMileage.length - 1];
    const kmDiff = last.mileage - first.mileage;
    // Sum liters of all entries except the first (the first fill is the baseline)
    const litersUsed = withMileage.slice(1).reduce((s, f) => s + (f.liters || 0), 0);
    if (kmDiff > 0) {
      avgConsumption = (litersUsed / kmDiff * 100).toFixed(1);
    }
  }

  stats.innerHTML = `
    <div class="stat-card">
      <div class="label">Ø Verbrauch</div>
      <div class="value">${avgConsumption}<span class="unit"> L/100km</span></div>
    </div>
    <div class="stat-card">
      <div class="label">Gesamtkosten</div>
      <div class="value">${totalCost.toFixed(0)}<span class="unit"> €</span></div>
    </div>
  `;

  list.innerHTML = fuels.map(f => `
    <div class="entry-item" onclick="navTo('addFuel',{editId:'${f.id}'})">
      <div class="entry-icon fuel">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 22V6a2 2 0 012-2h6a2 2 0 012 2v16"/><path d="M13 10h4a2 2 0 012 2v10"/><path d="M21 6l-2 2"/><circle cx="21" cy="4" r="2"/></svg>
      </div>
      <div class="entry-info">
        <div class="title">${f.liters} Liter</div>
        <div class="sub">${formatDate(f.date)}${f.mileage ? ' · ' + f.mileage.toLocaleString('de-DE') + ' km' : ''}</div>
      </div>
      <div class="entry-value">
        <div class="amount">${f.price ? f.price.toFixed(2) + ' €' : '–'}</div>
        <div class="label">${f.price && f.liters ? (f.price / f.liters).toFixed(3) + ' €/L' : ''}</div>
      </div>
    </div>
  `).join('');
}

// ---- Service / Maintenance ----
function initAddService(opts) {
  const isEdit = opts && opts.editId;
  document.getElementById('addServiceTitle').textContent = isEdit ? 'Wartung bearbeiten' : 'Neue Wartung';
  document.getElementById('serviceEditId').value = isEdit || '';
  document.getElementById('deleteServiceBtn').style.display = isEdit ? '' : 'none';

  if (isEdit) {
    const entry = getServices(currentCarId).find(s => s.id === isEdit);
    if (entry) {
      document.getElementById('serviceTitle').value = entry.title || '';
      document.getElementById('serviceDate').value = entry.date || '';
      document.getElementById('serviceCost').value = entry.cost || '';
      document.getElementById('serviceNotes').value = entry.notes || '';
      tempServiceImages = entry.images ? [...entry.images] : [];
    }
  } else {
    document.getElementById('serviceTitle').value = '';
    document.getElementById('serviceDate').value = new Date().toISOString().slice(0, 10);
    document.getElementById('serviceCost').value = '';
    document.getElementById('serviceNotes').value = '';
    tempServiceImages = [];
  }
  renderServiceImagePreview();
}

function saveService() {
  const title = document.getElementById('serviceTitle').value.trim();
  if (!title) { toast('Bitte Titel eingeben'); return; }

  const editId = document.getElementById('serviceEditId').value;
  let services = getServices(currentCarId);

  const data = {
    title,
    date: document.getElementById('serviceDate').value,
    cost: parseFloat(document.getElementById('serviceCost').value) || 0,
    notes: document.getElementById('serviceNotes').value.trim(),
    images: tempServiceImages
  };

  if (editId) {
    const idx = services.findIndex(s => s.id === editId);
    if (idx !== -1) services[idx] = { ...services[idx], ...data };
    toast('Wartung aktualisiert');
  } else {
    data.id = DB.id();
    services.push(data);
    toast('Wartung gespeichert');
  }

  services.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  saveServices(currentCarId, services);
  currentTab = 'service';
  navTo('carDetail');
}

document.getElementById('deleteServiceBtn').addEventListener('click', () => {
  const editId = document.getElementById('serviceEditId').value;
  if (!editId) return;
  confirm('Wartung löschen?', 'Dieser Eintrag wird unwiderruflich gelöscht.', () => {
    let services = getServices(currentCarId).filter(s => s.id !== editId);
    saveServices(currentCarId, services);
    toast('Gelöscht');
    currentTab = 'service';
    navTo('carDetail');
  });
});

// ---- Service Image Upload ----
document.getElementById('serviceImgUpload').addEventListener('click', () => document.getElementById('serviceImgInput').click());
document.getElementById('serviceImgInput').addEventListener('change', async (e) => {
  for (const file of e.target.files) {
    const b64 = await compressImage(file);
    if (b64) tempServiceImages.push(b64);
  }
  e.target.value = '';
  renderServiceImagePreview();
});

function renderServiceImagePreview() {
  const grid = document.getElementById('serviceImgPreview');
  grid.innerHTML = tempServiceImages.map((img, i) => `
    <div class="img-preview-item">
      <img src="${img}" onclick="event.stopPropagation();openViewer(this.src)" alt="">
      <button class="img-delete" onclick="event.stopPropagation();tempServiceImages.splice(${i},1);renderServiceImagePreview()">&times;</button>
    </div>
  `).join('');
}

function renderServiceList() {
  const services = getServices(currentCarId);
  const list = document.getElementById('serviceList');
  const empty = document.getElementById('emptyService');
  const stats = document.getElementById('serviceStats');

  if (services.length === 0) {
    list.innerHTML = '';
    empty.style.display = '';
    stats.innerHTML = '';
    return;
  }
  empty.style.display = 'none';

  const totalCost = services.reduce((s, e) => s + (e.cost || 0), 0);

  stats.innerHTML = `
    <div class="stat-card">
      <div class="label">Einträge</div>
      <div class="value">${services.length}</div>
    </div>
    <div class="stat-card">
      <div class="label">Gesamtkosten</div>
      <div class="value">${totalCost.toFixed(0)}<span class="unit"> €</span></div>
    </div>
  `;

  list.innerHTML = services.map(s => `
    <div class="entry-item" style="cursor:pointer" onclick="navTo('addService',{editId:'${s.id}'})">
      <div class="entry-icon service">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z"/></svg>
      </div>
      <div class="entry-info">
        <div class="title">${esc(s.title)}</div>
        <div class="sub">${formatDate(s.date)}${s.images && s.images.length ? ' · ' + s.images.length + ' Foto' + (s.images.length > 1 ? 's' : '') : ''}</div>
      </div>
      <div class="entry-value">
        <div class="amount">${s.cost ? s.cost.toFixed(2) + ' €' : '–'}</div>
        <div class="label" style="cursor:pointer;color:var(--accent)" onclick="event.stopPropagation();exportPDF('${s.id}')">PDF ↓</div>
      </div>
    </div>
  `).join('');
}

// ---- PDF Export ----
function exportPDF(serviceId) {
  const car = getCarById(currentCarId);
  const entry = getServices(currentCarId).find(s => s.id === serviceId);
  if (!car || !entry) return;

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });

  const lm = 20; // left margin
  let y = 25;

  // Header
  doc.setFontSize(22);
  doc.setFont('helvetica', 'bold');
  doc.text('Garage – Wartungsbericht', lm, y);
  y += 12;

  doc.setDrawColor(60, 207, 142);
  doc.setLineWidth(0.5);
  doc.line(lm, y, 190, y);
  y += 12;

  // Car info
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Fahrzeug', lm, y);
  y += 7;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text(`${car.name}${car.model ? ' – ' + car.model : ''}${car.year ? ' (' + car.year + ')' : ''}`, lm, y);
  y += 12;

  // Service info
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Wartung / Service', lm, y);
  y += 7;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);

  const rows = [
    ['Titel:', entry.title],
    ['Datum:', formatDate(entry.date)],
    ['Kosten:', entry.cost ? entry.cost.toFixed(2) + ' €' : '–'],
  ];

  rows.forEach(([label, val]) => {
    doc.setFont('helvetica', 'bold');
    doc.text(label, lm, y);
    doc.setFont('helvetica', 'normal');
    doc.text(val || '–', lm + 30, y);
    y += 7;
  });

  if (entry.notes) {
    y += 3;
    doc.setFont('helvetica', 'bold');
    doc.text('Notizen:', lm, y);
    y += 7;
    doc.setFont('helvetica', 'normal');
    const lines = doc.splitTextToSize(entry.notes, 160);
    doc.text(lines, lm, y);
    y += lines.length * 6;
  }

  // Photos
  if (entry.images && entry.images.length) {
    y += 8;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('Fotos / Belege', lm, y);
    y += 8;

    entry.images.forEach((img) => {
      if (y > 240) { doc.addPage(); y = 25; }
      try {
        doc.addImage(img, 'JPEG', lm, y, 80, 60);
        y += 65;
      } catch (e) {
        // skip broken images
      }
    });
  }

  // Footer
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(150);
    doc.text(`Garage App · Seite ${i}/${pageCount}`, lm, 287);
    doc.setTextColor(0);
  }

  const safeName = entry.title.replace(/[^a-zA-Z0-9äöüÄÖÜß]/g, '-').toLowerCase();
  doc.save(`garage-wartung-${safeName}-${entry.date || 'kein-datum'}.pdf`);
  toast('PDF heruntergeladen');
}

// ---- Image Compression ----
function compressImage(file, maxSizeKB = 800) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let w = img.width, h = img.height;
        const maxDim = 1200;
        if (w > maxDim || h > maxDim) {
          if (w > h) { h = Math.round(h * maxDim / w); w = maxDim; }
          else { w = Math.round(w * maxDim / h); h = maxDim; }
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);

        let quality = 0.7;
        let result = canvas.toDataURL('image/jpeg', quality);

        // Reduce quality if too large
        while (result.length > maxSizeKB * 1370 && quality > 0.2) {
          quality -= 0.1;
          result = canvas.toDataURL('image/jpeg', quality);
        }

        resolve(result);
      };
      img.onerror = () => resolve(null);
      img.src = e.target.result;
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

// ---- Image Viewer ----
function openViewer(src) {
  // If called with a truncated string from onclick, get the real src
  if (arguments.length >= 3) {
    // Called from car preview: openViewer(prefix, index, 'car')
    const type = arguments[2];
    const idx = arguments[1];
    if (type === 'car') src = tempCarImages[idx];
    else if (type === 'service') src = tempServiceImages[idx];
  }
  document.getElementById('imgViewerSrc').src = src;
  document.getElementById('imgViewer').classList.add('show');
}

function closeViewer() {
  document.getElementById('imgViewer').classList.remove('show');
  document.getElementById('imgViewerSrc').src = '';
}

// ---- Confirm Dialog ----
function confirm(title, msg, onConfirm) {
  document.getElementById('dialogTitle').textContent = title;
  document.getElementById('dialogMsg').textContent = msg;
  const overlay = document.getElementById('dialogOverlay');
  overlay.classList.add('show');

  const btn = document.getElementById('dialogConfirm');
  const handler = () => {
    btn.removeEventListener('click', handler);
    overlay.classList.remove('show');
    onConfirm();
  };
  btn.addEventListener('click', handler);
}

function closeDialog() {
  document.getElementById('dialogOverlay').classList.remove('show');
}

// ---- Toast ----
function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2200);
}

// ---- Helpers ----
function esc(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function formatDate(d) {
  if (!d) return '–';
  const parts = d.split('-');
  if (parts.length === 3) return parts[2] + '.' + parts[1] + '.' + parts[0];
  return d;
}

// ---- PWA Install ----
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  document.getElementById('installBanner').classList.add('show');
});

document.getElementById('installBtn').addEventListener('click', async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  const result = await deferredPrompt.userChoice;
  if (result.outcome === 'accepted') {
    document.getElementById('installBanner').classList.remove('show');
  }
  deferredPrompt = null;
});

document.getElementById('installClose').addEventListener('click', () => {
  document.getElementById('installBanner').classList.remove('show');
});

// ---- Service Worker ----
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./service-worker.js').catch(() => {});
}

// ---- Init ----
renderHome();
