# Design notes

## Interpretation of the brief
A single 5x5 floor (columns A–E, rows 1–5). A1 is a transfer point and never holds stock; the other 24 cells
each hold at most one pallet. Loading means "palletize at A1, then shuttle to a chosen cell"; unloading means
"shuttle returns the pallet to A1, and it leaves stock". Both complete instantly, so A1 never needs clearing.

## Architecture
```
React SPA (Vite)  --HTTPS/JSON, Authorization: Token-->  Django REST Framework  -->  SQLite (local) / Postgres (hosted)
```
- **Backend** (`accounts`, `warehouse` apps): token auth, role permission classes, a service layer for load/unload.
- **Frontend**: pages Login, Map, Shuttle, Dashboard, Users. TanStack Query polls `map`, `shuttle` and `dashboard`
  every 4 s (requirement: ≤ 5 s). Mutations write the returned map straight into the cache so the acting user
  sees the result immediately.
- **UI style:** a Cloudflare-dashboard-inspired shell (sidebar, breadcrumbs, bordered panels, light/dark from the OS).
  Each load/unload is shown as a staged pipeline like a Cloudflare build: *Validating → Palletizing → Transit → Storing*
  (unload: *Validating → Dispatching → Retrieving → Returning*). Only **Validating** is the real API request; the API
  completes the move atomically, so the later stages are a short client-side visualisation (scaled by the A1-to-cell
  distance, near-instant with reduced motion) while a shuttle marker drives across the floor grid. The operation list
  is per browser session and is not stored on the server.
- **Data**: `User(role)`, `Pallet`, `Shuttle`, `OccupancySnapshot`, `OperationLog`.
  Pallets are never deleted: unload sets `status=removed`, clears `location`, keeps `last_location`. This preserves
  history for the auditor.

## Permissions
| Capability | Admin | Auditor | Technician |
|---|---|---|---|
| View map, pallet details, shuttle | ✓ | ✓ | ✓ |
| Load / unload | ✓ | – | ✓ |
| Dashboard | ✓ | ✓ | – |
| User administration | ✓ | – | – |

Enforced on the backend (DRF permission classes). The UI also hides controls and guards routes, but is not relied on.

## Validation and failure handling
- **400** for malformed input: A1 or off-grid destination, quantity < 1, blank fields, whitespace in barcode.
- **409** for state conflicts: cell occupied, a stored pallet already has the number/barcode, unload of an empty cell.
- **Concurrency:** checks run in a transaction with `select_for_update`, and *partial unique database constraints*
  (one stored pallet per location; unique stored pallet number and barcode) are the final guard, so a race returns
  a clean 409. After a conflict the UI refreshes the map, because its view was stale.
- Pallet number/barcode uniqueness applies to *stored* pallets only, so identifiers can be reused after unload.
- **Network failure:** the UI shows a connection message and keeps the last known state.
- **Users:** admins cannot demote/deactivate themselves or the last active admin. "Remove access" deactivates
  (keeps history) and deletes the user's tokens. Password reset also revokes tokens.

## The occupancy chart
One bar per UTC day: **occupied** storage cells at the end of that day, and **free** = 24 − occupied. Today's value
is updated on every load/unload and whenever the dashboard is read, so it equals the current state. The six earlier
days in the demo are **synthetic**, generated deterministically (`random.Random(42)`) by `seed_demo`; they are not
derived from pallet records. `seed_demo` never overwrites existing snapshot rows.

## Trade-offs and deferred work
- Polling over websockets/SSE: simpler to host on free infrastructure; worst-case latency about 4 s.
- DRF tokens over JWT: revocation is immediate, but there is no expiry. A production system would add expiry/rotation.
- A snapshot is written only when something happens or the dashboard is opened. A day with no activity and no visits
  has no row, so the chart omits it rather than inventing a value. A scheduled job would fill these gaps.
- Not done: pagination/filtering UI for pallets, audit-log browsing beyond the latest 15 operations,
  rate limiting beyond login.
