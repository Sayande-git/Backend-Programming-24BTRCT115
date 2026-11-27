# Experiment 4 – Complete Cupboard Management Studio (EXP3 + React Count)

## What this project contains
This EXP4 folder carries forward the complete EXP3 application and adds the Experiment 4 React customer-update counter. It is a single standalone project; you do **not** need to open, install, or run a separate EXP3 folder/server.

### Full EXP3 functionality retained
- New Customer: create customer records.
- Update: edit customer name, mobile number and cupboard arrangement.
- Alter: add/update/delete custom fields.
- Delete: remove a customer record.
- Live 3D cupboard preview with bay, shelf, width, door, material and camera controls.
- EXP2 Data, EXP3 Data, Alterations and Schema JSON viewers.
- Original EXP3 layout, stylesheet, scripts and data files are included.

### EXP4 React feature added
After a customer update succeeds, the Express backend increments that customer's persistent update count in `count.json`. A React component displays the count and a thank-you message. Failed updates do not increment the count.

## Requirements
- Node.js 18 or later
- npm

## Run in VS Code
1. Extract the ZIP.
2. Open the extracted `EXP4_Complete` folder in VS Code.
3. In the terminal, run:

```bash
npm install
npm run dev
```

4. Open `http://localhost:5173`.

Only this one command starts the frontend and backend. Vite runs the UI on port 5173 and the standalone Express API on port 4000.

## Data files
- `data.json` – EXP3 customer records.
- `exp2_data_seed.json` – local copy of the EXP2 input used by the original EXP3 synchronization logic.
- `altered_data.json` and `altered_schema.json` – custom field alterations.
- `catalog_rules.json` – cupboard configuration rules.
- `count.json` – EXP4 per-customer successful update counts.

All data is stored locally in this project. No external EXP2/EXP3 server or database is required.

## API routes
- `GET /api/data` – returns EXP2, EXP3, alteration and schema data.
- `POST /api/customer` – creates a customer in the local EXP2 and EXP3 data files.
- `PUT /api/customer/:id` – updates a customer and increments the EXP4 count after a successful save.
- `DELETE /api/customer/:id` – deletes a customer from the local EXP2 and EXP3 data files.
- `POST /api/alter` – adds/updates/deletes custom fields.
- `GET /api/count/:id` – returns the customer's successful update count.
