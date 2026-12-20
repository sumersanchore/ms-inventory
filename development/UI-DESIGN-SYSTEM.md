# MS Inventory UI Design System

The root Next.js layout ships a local Inter Variable font asset. Chromium checks cover the owner layout at 360, 1024 and 1440 px and the 44 px mobile navigation target. Per-screen responsive and accessibility reviews remain open.


Centralized semantic design tokens aligned with Zoho Inventory's clarity and operational focus, adapted for industrial inventory management.

## Color System

| Token | Hex | Usage |
|---|---|---|
| Primary Blue | `#0859B6` | Primary CTAs, active links, focus ring |
| Primary Hover | `#064B9A` | Hover state for primary buttons |
| Sidebar | `#14263D` | Left navigation background |
| Sidebar Active | `#21476F` | Active navigation item surface |
| Page Background | `#F5F7FA` | Workspace canvas |
| Surface | `#FFFFFF` | Cards, tables, forms, drawers |
| Primary Text | `#172B40` | Headings, body, numeric totals |
| Secondary Text | `#526579` | Labels, metadata, helper text |
| Border | `#E1E7EF` | Card dividers, table grid, inputs |
| Success | `#11664D` | Confirmed, posted, passed, available |
| Warning | `#A15C05` | Pending sync, low stock, hold, partial |
| Danger | `#A12222` | Error, conflict, rejected, overdue, out-of-stock |
| Information | `#0859B6` | Informational banners, cached badges |

## Typography

- **Family:** Inter with system fallback (`system-ui, -apple-system, sans-serif`)
- **Page title:** `24px`, semibold
- **Section title:** `18px`, semibold
- **Card title:** `15px`, medium
- **Body:** `14px`
- **Table:** `13px–14px`
- **Form labels:** `13px–14px`
- **Helper text:** `12px`
- **Numbers:** `tabular-nums` everywhere for quantities, stock counts, and INR currency

## Spacing & Layout

- Scale: `4px`, `8px`, `12px`, `16px`, `20px`, `24px`, `32px`
- Desktop sidebar: `224px` (collapsed: `64px`)
- Top navbar: `60px`
- Page padding: `24px` desktop, `16px` mobile
- Card padding: `16px–20px`
- Input height: `40px` desktop, `44px` mobile
- Table row height: `44px–48px`
- Border radius: `6px`
- Mobile bottom navigation (`< 768px`): `Home`, `Items`, `Scan`, `More` (`44px` minimum touch target)

## Visual Guardrails

No glassmorphism, excessive gradients, oversized cards, decorative illustrations on operational screens, or hardcoded statistics. Keep one primary action per screen header.
