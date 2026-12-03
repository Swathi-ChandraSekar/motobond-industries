# Motobond Industries: Testing Guide (Phase 7)

Three kinds of automated test exist. They prove different things; do not read one as the other.

| Kind | Command | Database | What it proves |
|---|---|---|---|
| **Stand-in tests** (mocked DB) | `npm test` | In-memory simulation (`test/helpers/fakeDb.js`) using the real schemas and routes | Business logic, validation, rollback behaviour, HTTP responses. Does **not** prove MongoDB itself accepts the queries. |
| **Static contract test** (no DB) | `npm run test:contract` (also part of `npm test`) | None | Every endpoint the React app calls exists on the server. Needs `client/` and `server/` side by side. |
| **Real MongoDB tests** | `npm run test:atlas` | A **throw-away** database `motobond_test_*` on your Atlas cluster, dropped at the end | That real MongoDB persists, rejects and keeps stock consistent, including parallel cuts. |

`npm run test:atlas` works on Windows, macOS and Linux. It needs `MONGO_URI` in `server/.env`. It never touches `motobond_inventory`, refuses to run against it, drops only the database it created, and never prints the connection string. Without `MONGO_URI` the real-DB tests are skipped, not faked.

Real-MongoDB files: `test/live/atlas.test.js` (services and controllers, Phase 5) and `test/live/atlas.http.test.js` (Phase 7: real HTTP requests, results verified by reading MongoDB directly).

## Coverage by module

| Module | Stand-in | Real MongoDB (`atlas.http`) |
|---|---|---|
| Products: create, edit, search, filter, deactivate, reactivate, duplicate SKU, invalid input | `productsVendors.test.js` | section 1 (incl. the database's own unique index) |
| Vendors: create, edit, get, search, invalid input | `productsVendors.test.js` | section 1 |
| Stock In: rolls, unique roll IDs, STOCK_IN records, invalid quantities, missing fields, rollback | `stockIn.test.js` | section 2 |
| Cutting: remaining length, CUT record, zero/negative/excessive, exhausted, rollback | `cutting.test.js` | section 3 |
| Concurrent cuts | not possible in a stand-in | section 3 (8 parallel cuts on one roll) |
| Inventory: roll details, statuses, usable stock, low stock | `inventory.test.js`, `rolls.test.js` | section 4 |
| Dashboard, history, vendor purchases vs raw DB values | `inventory.test.js`, `transactions.test.js`, `vendorPurchases.test.js` | section 5 |
| Frontend to backend endpoints | n/a | `apiContract.test.js` (static) |

The React client has no automated test framework. It is checked by the contract test and by the manual checklist below.

## Manual verification checklist

Start both apps (`npm run dev` in `server/`, `npm run dev` in `client/`). Use a fresh browser tab and keep the browser console (F12) open: it should stay free of red errors throughout.

**A. Admin: setup** (`/admin`)
1. Vendors > Add vendor "Alpha Traders" (add a phone and email). Expect a success toast and the row in the list. Edit it and change the contact person; reopen it and confirm the change stayed. Try an invalid email: expect an inline error.
2. Products > Add product (SKU `mb-foam-1`, minimum stock 5). Expect the SKU shown in capitals. Add the same SKU again: expect "SKU already exists" under the SKU field. Submit with empty fields: expect inline errors, no request.
3. Search products by name and by SKU; filter by category and status. Deactivate a product (confirm dialog), find it under "Inactive", reactivate it.

**B. Stock In** (`/admin/stock-in` or `/employee/stock-in`)
4. Receive 3 rolls x 100 m. Expect a success toast and 3 unique roll IDs. Rolls 0, -1, 1.5, or an empty vendor must show inline errors.
5. Inventory shows 3 usable rolls / 300 m for the product, and the product is highlighted as low stock (3 < 5).

**C. Cutting** (`/employee/cutting`)
6. Pick the product and a roll. Enter 35: the preview shows 65 m. Record the cut. The roll now shows 65 m and the Stock History has a CUT row.
7. Enter 0, -3 and 66: each must be refused with a message. Cut exactly 65: the roll becomes Exhausted and disappears from the cuttable list.
8. Find a roll by typing its ID and pressing Find; an unknown ID shows "not found".

**D. Dashboard numbers**
9. Employee and Admin dashboards both show: active products, available rolls (usable only), remaining metres. Admin also shows vendors, stock value and low-stock. Cross-check the metres with Admin > Inventory totals (use "All products" to include inactive).
10. Receive 2 more rolls of the low-stock product: the low-stock alert disappears at the minimum (5).

**E. History and vendors**
11. Stock History: search by roll ID / vendor / SKU, filter by type and date, page through results.
12. Vendors > View a vendor: totals, products bought and recent purchases match what you received.

**F. Responsive and states**
13. Narrow the window to about 380 px: the sidebar becomes a menu button, tables scroll sideways, forms stay usable.
14. Stop the backend and reload a page: a readable error with "Try again" appears (no blank screen). Restart and press Try again.
15. Empty states: with no data, each page shows a helpful empty message.

**Optional: Atlas check.** Open Atlas > Browse Collections > `motobond_inventory` and confirm `products`, `vendors`, `rolls` and `transactions` hold the records you created.

## Phase 4B additions (production readiness)

| Kind | Command | Database | What it proves |
|---|---|---|---|
| **CORS + log-redaction unit tests** | `node --test test/corsConfig.test.js` (also part of `npm test`) | None, no dependencies | `CLIENT_URL` allow-list behaviour (trailing slash, several origins, blocked origins never throw, no-Origin requests allowed) and that connection strings are removed from logged text. |

Deployment smoke test (run against the live Render URL after every deploy; needs no tools but a browser):

1. `GET https://<service>.onrender.com/api/health` must return `{"message":"Motobond API is running","database":"connected"}`. `"database":"connecting"` or `"disconnected"` means MongoDB is not reachable (check Atlas Network Access and `MONGO_URI`).
2. `GET /api/products`, `/api/dashboard`, `/api/low-stock`, `/api/transactions?limit=5` each return JSON with real records.
3. In the deployed frontend, the browser console shows no CORS errors and Network requests go to the Render URL, not `localhost`.
