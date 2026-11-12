# InviDirect update notes

This source update adapts the existing Phase 1 app for an inventory + direct-manufacturer marketplace release.

## Changes in this update
- Replaced the old Folio/Stock branding in the active application shell with InviDirect.
- Updated landing-page copy, footer and HTML title/description to remove IoT-first messaging.
- Removed IoT devices, RFID tags and sensor history from primary navigation. Legacy URLs redirect to the dashboard.
- Removed sensor-device selection from the active product creation form and removed IoT metrics from the owner dashboard summary cards.
- Added a clear Inventory Intelligence explainer describing how recommendations use non-simulated stock-out history and mark insufficient history rather than guessing.
- Improved reorder timing to subtract supplier lead time from the observed stock-to-reorder horizon.
- Scoped factory listing, transaction listing, supplier listing, dashboard metrics, alerts and inventory insights to the current user's factory where applicable.
- Added ownership checks before resolving alerts, replying to manufacturer enquiries, and editing products; product updates cannot change factory ownership and warehouse assignment is checked against factory ownership.
- Kept the underlying IoT/RFID backend code in the source for a possible later roadmap release; it is no longer part of the main user journey.

## Important notes
- The inventory intelligence feature is a deterministic, history-based analytics/reorder heuristic. It is not a generative-AI/LLM integration or a trained forecasting model. Do not market it as such.
- TypeScript transpile/syntax checks passed for the four edited TS/TSX files in this environment. Full typecheck/build could not be confirmed because the uploaded archive's pnpm dependency symlinks/native bindings are not portable to this Linux build environment.
- Before production use, run the normal Windows `pnpm install`, frontend/backend build and full two-account factory-isolation tests. Verify legacy data with missing factory ownership fields and review all remaining admin endpoints before deployment.
- No deployment or GitHub push was performed.
