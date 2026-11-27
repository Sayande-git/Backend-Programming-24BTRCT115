let currentDoorStyle = 'open';
let customersCache = [];

const $ = id => document.getElementById(id);

// Function to generate the next unique customer ID (e.g. CUST-001, CUST-002)
function generateNextCustomerId() {
  if (!customersCache || customersCache.length === 0) {
    return 'CUST-001';
  }
  const numericIds = customersCache
    .map(c => {
      const match = (c.customerId || '').match(/\d+$/);
      return match ? parseInt(match[0], 10) : 0;
    })
    .filter(n => !isNaN(n));

  const maxId = numericIds.length > 0 ? Math.max(...numericIds) : 0;
  return `CUST-${String(maxId + 1).padStart(3, '0')}`;
}

function assignAutoId() {
  $('customerId').value = generateNextCustomerId();
}

// Load initial records from data.json via server.js
async function syncFromDisk() {
  try {
    const res = await fetch('/api/customers');
    customersCache = await res.json();
    updateJsonFeed();
    if (!$('customerId').value) {
      assignAutoId();
    }
  } catch (err) {
    $('diskStatus').textContent = 'Backend offline (run node server.js)';
    $('diskStatus').style.color = '#ef4444';
    if (!$('customerId').value) assignAutoId();
  }
}

// 3D Visualizer with responsive auto-zoom for unbounded bays
function renderScene() {
  const bays = Math.max(1, parseInt($('bayCount').value) || 1);
  const shelves = Math.max(1, parseInt($('shelfCount').value) || 1);
  const width = Math.max(30, parseInt($('cupboardWidth').value) || 80);

  $('widthBadge').textContent = `${width} px`;
  $('rackAssembly').innerHTML = '';

  const totalWidth = bays * width;
  const autoScale = totalWidth > 450 ? Math.max(0.25, 450 / totalWidth) : 1;
  $('rackAssembly').style.transform = `rotateX(-12deg) rotateY(-24deg) scale(${autoScale})`;

  for (let i = 0; i < bays; i++) {
    const bay = document.createElement('div');
    bay.className = 'bay-unit';
    bay.style.width = `${width}px`;

    const interval = 100 / (shelves + 1);
    for (let s = 1; s <= shelves; s++) {
      const plank = document.createElement('div');
      plank.className = 'shelf-plank';
      plank.style.top = `${interval * s}%`;
      bay.appendChild(plank);
    }

    const door = document.createElement('div');
    door.className = `door-panel door-${currentDoorStyle}`;
    bay.appendChild(door);

    $('rackAssembly').appendChild(bay);
  }
}

// Stepper Buttons for Infinite Inputs
$('bayInc').onclick = () => { $('bayCount').value = +$('bayCount').value + 1; renderScene(); };
$('bayDec').onclick = () => { if (+$('bayCount').value > 1) { $('bayCount').value = +$('bayCount').value - 1; renderScene(); } };
$('shelfInc').onclick = () => { $('shelfCount').value = +$('shelfCount').value + 1; renderScene(); };
$('shelfDec').onclick = () => { if (+$('shelfCount').value > 1) { $('shelfCount').value = +$('shelfCount').value - 1; renderScene(); } };

// Input change hooks
$('bayCount').oninput = renderScene;
$('shelfCount').oninput = renderScene;
$('cupboardWidth').oninput = renderScene;
$('btnNewId').onclick = () => {
  assignAutoId();
  $('customerName').value = '';
};

// Client-Side Validation
function validateInputs() {
  const id = $('customerId').value.trim();
  const name = $('customerName').value.trim();
  const width = +$('cupboardWidth').value;
  const bays = +$('bayCount').value;
  const shelves = +$('shelfCount').value;

  $('err-id').style.display = id ? 'none' : 'block';
  $('err-name').style.display = name ? 'none' : 'block';
  $('err-width').style.display = (width >= 60 && width <= 150) ? 'none' : 'block';
  $('err-bays').style.display = bays >= 1 ? 'none' : 'block';
  $('err-shelves').style.display = shelves >= 1 ? 'none' : 'block';

  return (id && name && width >= 60 && width <= 150 && bays >= 1 && shelves >= 1);
}

// Save configuration to backend data.json
$('configForm').onsubmit = async (e) => {
  e.preventDefault();
  if (!validateInputs()) return;

  const payload = {
    customerId: $('customerId').value.trim(),
    customerName: $('customerName').value.trim(),
    currentArrangement: {
      bays: +$('bayCount').value,
      shelvesPerBay: +$('shelfCount').value,
      bayWidth: +$('cupboardWidth').value,
      doorStyle: currentDoorStyle
    }
  };

  try {
    const res = await fetch('/api/customers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const result = await res.json();
    customersCache = result.customers;
    updateJsonFeed();
    showToast(`✓ Saved ${payload.customerId} to data.json`);

    // Reset customer name and automatically assign the next ID for the next entry
    $('customerName').value = '';
    assignAutoId();
  } catch (err) {
    showToast('Failed to write into data.json', true);
  }
};

// Search / Load Existing Customer
$('btnSearch').onclick = () => {
  const id = $('customerId').value.trim();
  const record = customersCache.find(c => c.customerId.toLowerCase() === id.toLowerCase());

  if (!record) {
    alert(`Customer ID "${id}" not found in data.json.`);
    return;
  }

  $('customerId').value = record.customerId;
  $('customerName').value = record.customerName;
  $('cupboardWidth').value = record.currentArrangement.bayWidth;
  $('bayCount').value = record.currentArrangement.bays;
  $('shelfCount').value = record.currentArrangement.shelvesPerBay;

  setDoorStyle(record.currentArrangement.doorStyle || 'closed');
  renderScene();
  showToast(`Loaded details for ${record.customerName}`);
};

// Door Action Controls
document.querySelectorAll('.btn-chip').forEach(btn => {
  btn.onclick = () => setDoorStyle(btn.dataset.door);
});

function setDoorStyle(style) {
  currentDoorStyle = style;
  document.querySelectorAll('.btn-chip').forEach(b => {
    b.classList.toggle('active', b.dataset.door === style);
  });
  renderScene();
}

function updateJsonFeed() {
  $('jsonViewer').textContent = JSON.stringify(customersCache, null, 2);
  $('recordCount').textContent = `${customersCache.length} Records`;
}

function showToast(msg, isError = false) {
  $('diskStatus').textContent = msg;
  $('diskStatus').style.color = isError ? '#ef4444' : '#22c55e';
  setTimeout(() => {
    $('diskStatus').textContent = 'Connected to data.json';
    $('diskStatus').style.color = 'var(--text-dim)';
  }, 3500);
}

// Initial render & sync
renderScene();
syncFromDisk();