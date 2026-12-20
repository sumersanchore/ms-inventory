# MS Inventory UI Design System

Centralized design system powered by `Plus Jakarta Sans Variable` (locally bundled via `@fontsource-variable/plus-jakarta-sans` with `font-display: swap` and automatically precached by the service worker for offline use).

Tokens live in `src/components/ui/tokens.css` and `src/components/ui/tokens.ts`.

## Color System

| Token | Hex | Usage |
|---|---|---|
| Primary Blue | `#0057A8` | Dashboard primary actions, selected navigation, focus ring |
| Secondary Blue | `#005097` | Hover/active state for primary blue controls |
| Dark Headings | `#0F172A` | Headings, stat figures, labels |
| Body Text | `#1E293B` | Body copy, table values |
| Muted Text | `#64748B` | Subtitles, metadata, table headers |
| Main Background | `#F1F5F9` | Outer application canvas |
| Cards & Panels | `#FFFFFF` | Floating sidebar, cards, modals, drawers |
| Soft Background | `#F8FAFC` | Workspace body inside rounded panel, table headers |
| Borders | `#E2E8F0` | Subtle dividers, card outlines, input borders |
| Accent Red | `#D32F2F` | Public CTAs and destructive actions |
| Red Hover | `#B71C1C` | Hover state for red CTAs and high-contrast error text |
| Dark Blue Footer | `#023969` | Public footer and isolated staff header |
| Success | `#11664D` | Confirmed, posted, available (`#ECFDF5` soft bg) |
| Warning | `#92400E` | Pending sync, hold, low stock (`#FFFBEB` soft bg) |

## Typography

- **Family:** `Plus Jakarta Sans Variable` (`font-display: swap`, offline bundled `.woff2`)
- **Heading tracking:** `-0.04em`
- **Body line height:** `1.65` (`1.6–1.75`)
- **Hero headings:** `clamp(2.5rem, 4.2vw + 1rem, 4.5rem)`, `800`
- **Section headings:** `clamp(2rem, 2.8vw + 1rem, 3.5rem)`, `800`
- **Page titles:** `clamp(1.5rem, 1vw + 1.1rem, 2rem)`, `800`
- **Card headings:** `clamp(1.125rem, 0.6vw + 0.9rem, 1.5rem)`, `700`
- **Subheadings:** `clamp(1rem, 0.25vw + 0.92rem, 1.125rem)`, `700`
- **Body text:** `clamp(0.9375rem, 0.15vw + 0.89rem, 1.0625rem)`, `500`
- **Navigation:** `14px`, `600`
- **Buttons:** `clamp(0.875rem, 0.12vw + 0.84rem, 0.9375rem)`, `600`
- **Form labels:** `13px`, `700`
- **Input fields:** `clamp(0.875rem, 0.18vw + 0.83rem, 1rem)`, `500`
- **Table headers:** `12–13px`, `700`
- **Table content:** `14px`, `500`
- **Badges:** `11–12px`, `700`
- **Statistics:** `clamp(1.5rem, 1vw + 1.1rem, 2rem)`, `800`, `tabular-nums`

## Layout & Spacing

- `8px` spacing scale throughout
- Outer application spacing: `16–20px`
- Floating white collapsible sidebar: `260px` expanded, `76px` collapsed, `24px` radius, user profile pinned at bottom
- Rounded main content panel: `24–28px` radius
- Top header: `72px` height with breadcrumbs
- Content padding: `24–32px` desktop/tablet, `20px` mobile
- Mobile bottom navigation (`< 768px`): `Home`, `Items`, `Scan`, `More` (`44px` min targets)

## Components & Interactions

- Cards: `16–18px` radius, `#E2E8F0` border, subtle shadow, up to `3px` hover lift on interactive cards
- Buttons & inputs: `12px` radius, `44–46px` height
- Lucide React outline icons in soft pastel icon containers
- Smooth `150–250ms` transitions with `prefers-reduced-motion` support
- No excessive gradients, heavy shadows, or decorative mock stats
