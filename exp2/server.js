const express = require('express');
const fs = require('fs');
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = 3000;
const DATA_FILE = path.join(__dirname, 'data.json');

app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

// Read all customer records from data.json
app.get('/api/customers', (req, res) => {
  fs.readFile(DATA_FILE, 'utf8', (err, data) => {
    if (err) return res.status(500).json({ error: 'Failed to read data.json' });
    try {
      res.json(JSON.parse(data || '[]'));
    } catch (e) {
      res.json([]);
    }
  });
});

// Save or update customer record into data.json
app.post('/api/customers', (req, res) => {
  const newRecord = req.body;

  fs.readFile(DATA_FILE, 'utf8', (err, data) => {
    let customers = [];
    if (!err && data) {
      try { customers = JSON.parse(data); } catch (e) { customers = []; }
    }

    const existingIndex = customers.findIndex(c => c.customerId === newRecord.customerId);

    if (existingIndex !== -1) {
      const existing = customers[existingIndex];
      existing.previousArrangement = existing.currentArrangement;
      existing.currentArrangement = newRecord.currentArrangement;
      existing.customerName = newRecord.customerName;
    } else {
      customers.push({
        customerId: newRecord.customerId,
        customerName: newRecord.customerName,
        previousArrangement: null,
        currentArrangement: newRecord.currentArrangement
      });
    }

    fs.writeFile(DATA_FILE, JSON.stringify(customers, null, 2), (writeErr) => {
      if (writeErr) return res.status(500).json({ error: 'Failed to write data.json' });
      res.json({ message: 'Saved to data.json', customers });
    });
  });
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});