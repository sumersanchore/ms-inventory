# MS Inventory Reusable Component Registry

The A01 registration form restores pending verification from the server session and provides code entry, resend status and an email-change action. The A03 setup form links its field labels and focuses the first field rejected by validation.

The consolidated app keeps shared UI under `src/components` and its tested offline fallback under `src/app/offline`. The Sync Centre reports connectivity and offline workspace availability. Pending counts and automatic replay require validated vault integration.


Shared components live in `src/components/ui/` for primitives and `src/components/` for app components.

## Global Layout & Shell
- `AppShell` — Authenticated owner workspace frame (224px/64px sidebar + 60px top header + mobile bottom nav)
- `AppSidebar` — Expandable grouped navigation (Dashboard, Items, Inventory, Purchases, Sales, Production, Job Work, Tools, Finance, Reports, More)
- `TopNavbar` — Sidebar toggle, breadcrumbs, global search trigger, warehouse selector, quick create, network status, pending sync counter, notifications, profile menu
- `PageHeader` — Consistent title, subtitle, screen ID badge, primary & secondary actions
- `GlobalSearch` — Command palette / SKU / document / party lookup across authorized tenant scope
- `WarehouseSelector` — Active warehouse context switcher preserved via URL query & local preference
- `QuickCreateMenu` — Fast shortcuts to Quick Entry, Receive Purchase, Sell Now, Issue Material, Add Item
- `NotificationPanel` — Slide-over drawer showing real `inv.notification_delivery` alerts
- `UserProfileMenu` — Owner account info, security shortcut, logout & lock vault controls

## Data Display
- `DataTable` — TanStack Table-powered sortable, filterable, paginated compact table + mobile card fallback
- `DataTableToolbar` — Search, status/date/warehouse filter chips, column visibility, export trigger
- `StatusBadge` — Semantic status indicators (`success`, `warning`, `danger`, `primary`, `neutral`)
- `SummaryCard` / `MetricCard` — Compact tabular KPI cards with drill-through href and source scope
- `EmptyState` — Genuine empty and no-match states with primary CTA
- `LoadingSkeleton` — Accessible shimmer-free skeleton placeholders
- `ErrorState` — Error recovery banner with retry action
- `ActivityTimeline` / `DocumentHistory` — Linked audit & movement event viewer

## Forms & Transactions
- `FormField` — Accessible label, required marker, inline validation error, helper text
- `SearchableSelect` — Keyboard-navigable searchable dropdown for items, parties, warehouses, units
- `TransactionHeader` — Party/purpose, warehouse, date, reference, and source document selector
- `TransactionLineItems` — Editable multi-line grid with entered unit, base unit conversion preview, rate, discount, tax, line total
- `StockMovementPreview` — Live preview of physical/reserved/available and carrying value impact before posting
- `BarcodeScanner` — Camera (`BarcodeDetector` / fallback manual entry) + keyboard-wedge scanner input
- `BarcodeGenerator` / `QRCodeGenerator` — Real Code 128 (`jsbarcode`) and QR (`qrcode`) SVG/canvas renderers

## Offline & Sync
- `NetworkStatus` — Real `navigator.onLine` + server `/api/v1/health` heartbeat indicator
- `SyncStatusBadge` / `PendingSyncCounter` — Live count of encrypted IndexedDB outbox entries by state
- `OfflineBanner` — Contextual banner displaying screen offline mode (`Queue`, `Cached`, `Evidence`, `Mixed`, `Local`, `Online`)
- `SyncCentre` — Full drawer/panel for connection status, last sync, pending/failed/conflict queue, retry, manual sync, storage quota
- `ConflictResolutionDrawer` — Compares original command vs current server state, allows new corrected command ID or cancel

## Actions & Feedback
- `ConfirmDialog` — Accessible modal confirmation for irreversible or compensating actions
- `ToastProvider` — Non-blocking success/error/warning notifications
- `ExportMenu` — CSV / JSON / Print actions honoring active query filters
- `PrintPreview` — Clean print stylesheet wrapper for invoices, challans, POs, GRNs, labels
