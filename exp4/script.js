const state = { exp2: [], exp3: [], altered: [], schema: { fields: {} } };
let currentMode = 'new';
let activeDataTab = 'exp3';
let preview = { bays: 3, shelvesPerBay: 4, bayWidth: 80, doorStyle: 'open', theme: 'oak', rotX: -12, rotY: -24 };

const $ = id => document.getElementById(id);
const clamp = (n, min, max) => Math.max(min, Math.min(max, Number(n) || min));
const defaults = { bays: 3, shelvesPerBay: 4, bayWidth: 80, doorStyle: 'open', theme: 'oak' };

function arrangementMarkup(prefix) {
  return `<div class="stepper-grid">
    <div class="field"><label>Bays</label><div class="stepper"><button type="button" class="step-btn" data-step="-1" data-target="${prefix}Bays">−</button><input type="number" id="${prefix}Bays" min="1" max="12" value="3" readonly><button type="button" class="step-btn" data-step="1" data-target="${prefix}Bays">+</button></div></div>
    <div class="field"><label>Shelves / Bay</label><div class="stepper"><button type="button" class="step-btn" data-step="-1" data-target="${prefix}Shelves">−</button><input type="number" id="${prefix}Shelves" min="1" max="12" value="4" readonly><button type="button" class="step-btn" data-step="1" data-target="${prefix}Shelves">+</button></div></div>
    <div class="field"><label>Bay Width</label><div class="stepper"><button type="button" class="step-btn" data-step="-5" data-target="${prefix}Width">−</button><input type="number" id="${prefix}Width" min="50" max="180" value="80" readonly><button type="button" class="step-btn" data-step="5" data-target="${prefix}Width">+</button></div></div>
    <div class="field"><label>Door</label><select id="${prefix}Door"><option value="open">Open</option><option value="closed">Closed</option><option value="sliding">Sliding</option><option value="liftup">Lift-Up</option></select></div>
  </div>
  <div class="theme-picker" data-prefix="${prefix}">
    <button type="button" data-theme="oak" class="active">Oak</button>
    <button type="button" data-theme="walnut">Walnut</button>
    <button type="button" data-theme="charcoal">Charcoal</button>
    <button type="button" data-theme="glass">Glass</button>
  </div>`;
}

function setupControls() {
  $('newControls').innerHTML = arrangementMarkup('new');
  $('updateControls').innerHTML = arrangementMarkup('update');

  document.querySelectorAll('.step-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const input = $(btn.dataset.target);
      const step = Number(btn.dataset.step);
      const next = clamp(Number(input.value) + step, Number(input.min), Number(input.max));
      input.value = next;
      syncPreviewFromActiveMode();
    });
  });

  document.querySelectorAll('.theme-picker button').forEach(btn => {
    btn.addEventListener('click', () => {
      const picker = btn.closest('.theme-picker');
      picker.querySelectorAll('button').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      syncPreviewFromActiveMode();
    });
  });

  ['new', 'update'].forEach(prefix => {
    $(`${prefix}Door`).addEventListener('change', syncPreviewFromActiveMode);
  });

  $('camRotXMinus').onclick = () => changeCamera('rotX', -5);
  $('camRotXPlus').onclick = () => changeCamera('rotX', 5);
  $('camRotYMinus').onclick = () => changeCamera('rotY', -5);
  $('camRotYPlus').onclick = () => changeCamera('rotY', 5);
}

function setArrangement(prefix, arr = {}) {
  const a = { ...defaults, ...(arr || {}) };
  $(`${prefix}Bays`).value = clamp(a.bays, 1, 12);
  $(`${prefix}Shelves`).value = clamp(a.shelvesPerBay, 1, 12);
  $(`${prefix}Width`).value = clamp(a.bayWidth, 50, 180);
  $(`${prefix}Door`).value = a.doorStyle || 'open';
  const picker = document.querySelector(`.theme-picker[data-prefix="${prefix}"]`);
  picker?.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.theme === (a.theme || 'oak')));
}

function getArrangement(prefix) {
  const active = document.querySelector(`.theme-picker[data-prefix="${prefix}"] .active`);
  return {
    bays: clamp($(`${prefix}Bays`).value, 1, 12),
    shelvesPerBay: clamp($(`${prefix}Shelves`).value, 1, 12),
    bayWidth: clamp($(`${prefix}Width`).value, 50, 180),
    doorStyle: $(`${prefix}Door`).value,
    theme: active?.dataset.theme || 'oak'
  };
}

function customerPool() {
  const map = new Map();
  [...state.exp2, ...state.exp3].forEach(c => map.set(String(c.customerId).toLowerCase(), c));
  return [...map.values()].sort((a, b) => a.customerId.localeCompare(b.customerId, undefined, { numeric: true }));
}

function fillSelect(id) {
  const select = $(id); if (!select) return;
  const previous = select.value;
  select.innerHTML = '<option value="">Choose a customer</option>';
  customerPool().forEach(c => {
    const option = document.createElement('option');
    option.value = c.customerId;
    option.textContent = `${c.customerId} — ${c.customerName}`;
    select.appendChild(option);
  });
  if ([...select.options].some(o => o.value === previous)) select.value = previous;
}

function populateAllSelects() { ['updateCustomer', 'alterCustomer', 'deleteCustomer'].forEach(fillSelect); }
function findCustomer(id) { return customerPool().find(c => String(c.customerId).toLowerCase() === String(id).toLowerCase()); }

function setPreview(arr = defaults) {
  preview = { ...preview, ...defaults, ...(arr || {}) };
  preview.bays = clamp(preview.bays, 1, 12);
  preview.shelvesPerBay = clamp(preview.shelvesPerBay, 1, 12);
  preview.bayWidth = clamp(preview.bayWidth, 50, 180);
  preview.doorStyle = preview.doorStyle || 'open';
  preview.theme = preview.theme || 'oak';
  renderScene();
}

function syncPreviewFromActiveMode() {
  if (currentMode === 'new') setPreview(getArrangement('new'));
  else if (currentMode === 'update') setPreview(getArrangement('update'));
  else {
    const id = currentMode === 'alter' ? $('alterCustomer').value : $('deleteCustomer').value;
    const c = findCustomer(id);
    if (c) setPreview(c.currentArrangement);
  }
}

function loadUpdate(id) {
  const c = findCustomer(id);
  if (!c) return;
  $('updateId').value = c.customerId;
  $('updateName').value = c.customerName || '';
  $('updateMobile').value = c.mobileNumber || '';
  setArrangement('update', c.currentArrangement);
  setPreview(c.currentArrangement);
}

function loadAlter(id) {
  const entry = state.altered.find(a => String(a.customerId).toLowerCase() === String(id).toLowerCase());
  $('alterPreview').textContent = JSON.stringify(entry?.fields || {}, null, 2);
  const c = findCustomer(id);
  if (c) setPreview(c.currentArrangement);
}

function loadDelete(id) {
  const c = findCustomer(id);
  if (c) setPreview(c.currentArrangement);
}

function setMode(mode) {
  currentMode = mode;
  document.querySelectorAll('.mode-btn').forEach(b => b.classList.toggle('active', b.dataset.mode === mode));
  document.querySelectorAll('.mode-content').forEach(c => c.classList.remove('active'));
  $(`mode${mode[0].toUpperCase()}${mode.slice(1)}`).classList.add('active');
  const meta = {
    new: ['New Customer', 'Create a customer and save the record to EXP2 and EXP3.'],
    update: ['Update', 'Edit an existing customer in EXP2 and EXP3.'],
    alter: ['Alter', 'Add or remove custom fields without creating another customer record.'],
    delete: ['Delete', 'Remove a customer from EXP2 and EXP3.']
  }[mode];
  $('modeTitle').textContent = meta[0];
  $('modeDescription').textContent = meta[1];
  if (mode === 'new') setPreview(getArrangement('new'));
}

function changeCamera(axis, delta) {
  preview[axis] = clamp(preview[axis] + delta, axis === 'rotX' ? -45 : -90, axis === 'rotX' ? 30 : 90);
  renderScene();
}

function renderScene() {
  const rack = $('rackAssembly');
  if (!rack) return;
  const bays = clamp(preview.bays, 1, 12);
  const shelves = clamp(preview.shelvesPerBay, 1, 12);
  const width = clamp(preview.bayWidth, 50, 180);
  const rotX = clamp(preview.rotX, -45, 30);
  const rotY = clamp(preview.rotY, -90, 90);

  $('lblRotX').textContent = `${rotX}°`;
  $('lblRotY').textContent = `${rotY}°`;
  $('previewBaysLabel').textContent = bays;
  $('previewShelvesLabel').textContent = shelves;
  $('previewWidthLabel').textContent = `${width}px`;

  rack.innerHTML = '';
  rack.style.setProperty('--bay-width', `${width}px`);
  rack.style.setProperty('--rack-width', `${bays * width + (bays + 1) * 8}px`);
  rack.style.setProperty('--rack-height', `${Math.max(260, shelves * 32 + 90)}px`);
  rack.style.transform = `translate(-50%, -50%) rotateX(${rotX}deg) rotateY(${rotY}deg)`;

  const cabinet = document.createElement('div');
  cabinet.className = `cabinet material-${preview.theme}`;
  cabinet.style.width = `${bays * width + (bays + 1) * 8}px`;
  cabinet.style.height = `${Math.max(260, shelves * 32 + 90)}px`;

  const back = document.createElement('div'); back.className = 'cabinet-back'; cabinet.appendChild(back);
  const top = document.createElement('div'); top.className = 'cabinet-top'; cabinet.appendChild(top);
  const bottom = document.createElement('div'); bottom.className = 'cabinet-bottom'; cabinet.appendChild(bottom);

  for (let i = 0; i <= bays; i++) {
    const side = document.createElement('div');
    side.className = `cabinet-side ${i === 0 ? 'left' : i === bays ? 'right' : 'divider'}`;
    side.style.left = `${8 + i * (width + 8) - (i === bays ? 8 : 0)}px`;
    cabinet.appendChild(side);
  }

  for (let i = 0; i < bays; i++) {
    const bay = document.createElement('div');
    bay.className = 'bay-space';
    bay.style.left = `${8 + i * (width + 8)}px`;
    bay.style.width = `${width}px`;
    bay.style.height = `${Math.max(260, shelves * 32 + 90) - 16}px`;
    for (let s = 1; s <= shelves; s++) {
      const shelf = document.createElement('div');
      shelf.className = 'shelf-plank';
      shelf.style.top = `${(100 / (shelves + 1)) * s}%`;
      bay.appendChild(shelf);
    }
    // Keep a physical door for every bay so the open state matches the reference
    // animation instead of making the doors disappear. Each door has a hinge side
    // and gets its own staggered transform in CSS.
    const door = document.createElement('div');
    const hinge = i % 2 === 0 ? 'left' : 'right';
    door.className = `door-panel door-${preview.doorStyle} hinge-${hinge}`;
    door.style.setProperty('--door-index', i);
    door.style.setProperty('--slide-x', `${(i - (bays - 1) / 2) * 14}px`);
    bay.appendChild(door);
    cabinet.appendChild(bay);
  }

  rack.appendChild(cabinet);
}

function updateViewer() {
  const data = { exp3: state.exp3, exp2: state.exp2, altered: state.altered, schema: state.schema }[activeDataTab];
  $('jsonViewer').textContent = JSON.stringify(data, null, 2);
  document.querySelectorAll('.data-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === activeDataTab));
}

async function loadData() {
  try {
    const res = await fetch('/api/data');
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Unable to load data');
    state.exp2 = data.exp2Input || [];
    state.exp3 = data.exp3Data || [];
    state.altered = data.alteredData || [];
    state.schema = data.alteredSchema || { fields: {} };
    populateAllSelects();
    updateViewer();
    const first = state.exp3[0] || state.exp2[0];
    if (first) {
      setArrangement('new', first.currentArrangement);
      setPreview(first.currentArrangement);
    } else {
      setPreview(defaults);
    }
    $('statusDot').className = 'online';
    $('diskStatus').textContent = 'Connected';
  } catch (e) {
    $('statusDot').className = 'offline';
    $('diskStatus').textContent = 'Server offline — run node server.js';
    console.error(e);
  }
}

async function send(url, options) {
  const res = await fetch(url, options);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

$('btnCreate').onclick = async () => {
  const customerName = $('newCustomerName').value.trim();
  const mobileNumber = $('newMobile').value.trim();
  if (!customerName || !mobileNumber) return alert('Enter customer name and mobile number.');
  try {
    const data = await send('/api/customer', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ customerName, mobileNumber, currentArrangement: getArrangement('new') }) });
    state.exp2 = data.exp2Input; state.exp3 = data.exp3Data;
    populateAllSelects(); updateViewer();
    $('newCustomerName').value = ''; $('newMobile').value = '';
    $('diskStatus').textContent = `${data.customer.customerId} added`;
    setMode('update'); $('updateCustomer').value = data.customer.customerId; loadUpdate(data.customer.customerId);
  } catch (e) { alert(e.message); }
};

$('updateCustomer').onchange = e => loadUpdate(e.target.value);
$('alterCustomer').onchange = e => loadAlter(e.target.value);
$('deleteCustomer').onchange = e => loadDelete(e.target.value);

$('btnUpdate').onclick = async () => {
  const id = $('updateId').value;
  if (!id) return alert('Choose a customer first.');
  try {
    const data = await send(`/api/customer/${encodeURIComponent(id)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ customerName: $('updateName').value.trim(), mobileNumber: $('updateMobile').value.trim(), currentArrangement: getArrangement('update') }) });
    state.exp2 = data.exp2Input; state.exp3 = data.exp3Data;
    populateAllSelects(); updateViewer(); setPreview(getArrangement('update'));
    $('diskStatus').textContent = `${id} updated`;
    // EXP4 React feature: notify the React component only after the server confirms success.
    window.dispatchEvent(new CustomEvent('customer-updated', { detail: { customerId: id, updateCount: data.updateCount } }));
  } catch (e) { alert(e.message); }
};

$('btnAddField').onclick = async () => {
  const id = $('alterCustomer').value;
  const name = $('alterFieldName').value.trim();
  if (!id) return alert('Choose a customer first.');
  if (!name) return alert('Enter a field name.');
  try {
    const data = await send('/api/alter', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ customerId: id, operation: 'ADD_OR_UPDATE', fieldName: name, fieldValue: $('alterFieldValue').value }) });
    state.altered = data.alteredData; state.schema = data.alteredSchema;
    $('alterFieldName').value = ''; $('alterFieldValue').value = '';
    loadAlter(id); activeDataTab = 'altered'; updateViewer(); $('diskStatus').textContent = `Alteration saved for ${id}`;
  } catch (e) { alert(e.message); }
};

$('btnDeleteField').onclick = async () => {
  const id = $('alterCustomer').value;
  const name = $('alterFieldName').value.trim();
  if (!id) return alert('Choose a customer first.');
  if (!name) return alert('Enter the field name to delete.');
  try {
    const data = await send('/api/alter', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ customerId: id, operation: 'DELETE', fieldName: name }) });
    state.altered = data.alteredData; state.schema = data.alteredSchema;
    $('alterFieldName').value = ''; loadAlter(id); activeDataTab = 'altered'; updateViewer(); $('diskStatus').textContent = `Field removed for ${id}`;
  } catch (e) { alert(e.message); }
};

$('btnDeleteCustomer').onclick = async () => {
  const id = $('deleteCustomer').value;
  if (!id) return alert('Choose a customer first.');
  if (!confirm(`Delete ${id} from EXP2 and EXP3?`)) return;
  try {
    const data = await send(`/api/customer/${encodeURIComponent(id)}`, { method: 'DELETE' });
    state.exp2 = data.exp2Input; state.exp3 = data.exp3Data;
    populateAllSelects(); updateViewer(); setPreview(defaults); $('diskStatus').textContent = `${id} deleted`;
  } catch (e) { alert(e.message); }
};

document.querySelectorAll('.mode-btn').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
document.querySelectorAll('.data-tab').forEach(b => b.addEventListener('click', () => { activeDataTab = b.dataset.tab; updateViewer(); }));

setupControls();
$('camRotXMinus').onclick = () => changeCamera('rotX', -5);
$('camRotXPlus').onclick = () => changeCamera('rotX', 5);
$('camRotYMinus').onclick = () => changeCamera('rotY', -5);
$('camRotYPlus').onclick = () => changeCamera('rotY', 5);
setPreview(defaults);
loadData();
