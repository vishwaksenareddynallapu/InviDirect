# InviDirect Phase 1 — updated source package

This is a source-code update based on the `phase-1.zip` you uploaded. It preserves the existing React/Vite, Express, Mongoose, and MongoDB architecture.

## Changes included
1. Internal `GET /api/products` now scopes non-super-admin users to their own factory and refuses customer access to the internal inventory endpoint. Customer browsing remains through the marketplace endpoint.
2. `GET /api/warehouses` now scopes non-super-admin users to their own factory and rejects requests for another factory.
3. Product archiving now supports manufacturer accounts only when the product belongs to their own factory; other non-super-admin roles are also checked against their factory.
4. The manufacturer portal's **My Products** placeholder has been replaced with a product-management screen to list, create, edit, and archive products, including product photo URL, specifications, quantity and pricing fields.

## Apply it safely
1. Keep your current `C:\My App\phase-1` folder as a backup; do not delete it.
2. Extract this ZIP to a NEW folder, for example `C:\My App\phase-1-updated`.
3. Copy your private local `.env` only if your existing setup uses one. Do not share it. This ZIP intentionally does not include `.env` secrets.
4. From PowerShell run:
   ```powershell
   cd "C:\My App\phase-1-updated"
   pnpm install
   pnpm --filter api-server run build
   pnpm --filter smart-factory-iot run build
   ```
   If the frontend package filter is not recognized by your workspace, run `pnpm --filter ./artifacts/smart-factory-iot run build`.
5. Start the app using the included `start-local.ps1` and test with a manufacturer account and a separate customer account.

## Important limits
- This is not a claim that every route or feature in the application has been fully audited or tested.
- I could inspect and edit the source in the uploaded ZIP, but could not execute the project's full pnpm build/test suite in this environment.
- Before production deployment, test tenant isolation for transactions, suppliers, alerts, reports, audit logs, IoT devices/readings, and all write endpoints. Configure email verification, backups, and production security settings. Do not deploy this ZIP directly without those checks.

## Warehouse setup fix (2026-10-10)
- Manufacturer product management now displays a first-warehouse creation form when the manufacturer's factory has no active warehouses.
- The form submits warehouse name and optional location, capacity, and manager fields to `POST /api/warehouses`, then reloads the product/warehouse data so the new warehouse appears in the product dropdown.
- The backend permits the MANUFACTURER role to create a warehouse only for the factory linked to their account; it rejects a missing factory link or a submitted factory ID that does not match the actor's own factory. The backend assigns the warehouse to the verified factory and marks it active.
- The change does not disable authentication or weaken product warehouse ownership checks.
