# UI DESIGN SYSTEM – Smart Home IoT Website

Status: DRAFT V0.1.1-dev, **PENDING USER APPROVAL**. Scope: Website (responsive desktop, tablet, mobile browser). Tokens and terminology are structured so a future Android client (DEFERRED) can map them to Material Design 3.

## 1. Design direction

- **Modern, clean, minimalist, professional Smart Home dashboard** focused on clarity and operational honesty.
- **Status honesty:** never convey status by color alone (always icon + text + color). Never show misleading success indicators (e.g., showing ON/SUCCESS before device acknowledgement).
- **Avoid:** excessive gradients, decorative animations, inconsistent card styles, fake statistics, visual clutter.
- **Localization margin:** Vietnamese strings are typically 15–30% longer than English; all controls, tabs, badges and table headers must wrap or size cleanly without clipping.

## 2. Color palette and semantic tokens

Contrast target (WEB-NFR-008): ≥ 4.5:1 for normal text, ≥ 3:1 for large text and UI components. To be verified by automated contrast tooling in Phase 1/2 (not asserted as measured here).

### 2.1 Surface and neutral tokens (CSS variables → Tailwind theme)

| Token              | Light Mode | Dark Mode | Role                                      |
| ------------------ | ---------- | --------- | ----------------------------------------- |
| `--bg-canvas`      | `#F8FAFC`  | `#0B1220` | Page background                           |
| `--bg-surface`     | `#FFFFFF`  | `#111A2C` | Cards, panels, dialogs                    |
| `--bg-muted`       | `#F1F5F9`  | `#172238` | Table zebra, secondary containers, inputs |
| `--bg-elevated`    | `#FFFFFF`  | `#1E293B` | Popovers, dropdowns, tooltips             |
| `--fg-primary`     | `#0F172A`  | `#F1F5F9` | Primary text                              |
| `--fg-secondary`   | `#475569`  | `#94A3B8` | Labels, metadata, timestamps              |
| `--fg-muted`       | `#64748B`  | `#64748B` | Placeholders, disabled text               |
| `--border-default` | `#E2E8F0`  | `#26324A` | Card and table borders                    |
| `--border-strong`  | `#CBD5E1`  | `#334155` | Input borders, dividers                   |
| `--primary`        | `#0D9488`  | `#2DD4BF` | Primary actions, active nav, focus ring   |
| `--primary-fg`     | `#FFFFFF`  | `#042F2E` | Text on primary                           |

### 2.2 Semantic colors

| Token                | Light Mode               | Dark Mode                    | Meaning                             |
| -------------------- | ------------------------ | ---------------------------- | ----------------------------------- |
| `--semantic-success` | `#15803D` (bg `#DCFCE7`) | `#4ADE80` (bg `#14532D`/30%) | ONLINE, SUCCESS, SYNCED, VALID      |
| `--semantic-warning` | `#B45309` (bg `#FEF3C7`) | `#FBBF24` (bg `#78350F`/30%) | PENDING, WARNING, STALE             |
| `--semantic-danger`  | `#B91C1C` (bg `#FEE2E2`) | `#F87171` (bg `#7F1D1D`/30%) | FAILED, TIMEOUT, CRITICAL, REJECTED |
| `--semantic-info`    | `#1D4ED8` (bg `#DBEAFE`) | `#60A5FA` (bg `#1E3A8A`/30%) | INFO, SENT, IN_PROGRESS             |
| `--semantic-neutral` | `#475569` (bg `#F1F5F9`) | `#94A3B8` (bg `#1E293B`)     | OFFLINE, OFF, UNKNOWN, EXPIRED      |

### 2.3 Chart palette (colorblind-safe)

`#0D9488` (Teal – Temperature), `#2563EB` (Blue – Humidity), `#D97706` (Amber – Motion/Warning), `#7C3AED` (Violet – Secondary series), `#DC2626` (Red – Threshold/Alert), `#64748B` (Slate – Reference/Average).

## 3. Typography

- **Font family:** `Inter`, system fallback (`-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`). Must load Latin + Vietnamese subsets; diacritics verified in Phase 1.
- **Monospace:** `JetBrains Mono` or `ui-monospace` for IDs (`commandId`, `eventId`, `faceUserId`), timestamps, JSON drawers.
- **Numeric alignment:** `font-variant-numeric: tabular-nums` on all KPI values, sensor readings, latencies and table numbers.

| Scale         | Size / Line-height | Weight | Usage                           |
| ------------- | ------------------ | ------ | ------------------------------- |
| `display`     | 30px / 36px        | 600    | KPI primary figures             |
| `h1`          | 24px / 32px        | 600    | Page titles                     |
| `h2`          | 18px / 28px        | 600    | Section headers                 |
| `h3`          | 16px / 24px        | 600    | Card titles                     |
| `body`        | 14px / 20px        | 400    | Default UI text, table cells    |
| `body-medium` | 14px / 20px        | 500    | Buttons, labels, nav items      |
| `caption`     | 12px / 16px        | 400    | Timestamps, helper text, badges |

## 4. Spacing, radius, shadows and elevation

- **Spacing:** 4 px base grid (`4, 8, 12, 16, 20, 24, 32, 40, 48`). Card padding: `16px` (mobile) / `20px` (desktop). Grid gap: `16px`.
- **Border radius:** `6px` (inputs, small buttons, badges), `8px` (buttons, alerts), `12px` (cards, dialogs, panels), `9999px` (pills, status dots).
- **Elevation:**
  - Flat/Bordered (default for cards in Light & Dark): `1px solid var(--border-default)`, subtle shadow in Light (`0 1px 2px rgba(15,23,42,0.05)`), border-only in Dark.
  - Floating (popovers, dropdowns, toasts): `0 4px 12px rgba(15,23,42,0.10)` (Light) / `0 4px 16px rgba(0,0,0,0.45)` (Dark).
  - Modal (dialogs, drawers): `0 12px 32px rgba(15,23,42,0.18)` + backdrop scrim.

## 5. Iconography

- Library: **Lucide Icons** (`lucide-react`), consistent `1.75px` stroke width.
- Sizes: `16px` (inline/badges/buttons), `20px` (sidebar/topbar), `24px` (KPI/empty states).
- Decorative icons use `aria-hidden="true"`; standalone icon buttons require `aria-label`.

## 6. Visual state matrix (mandatory, consistent across all modules)

| State     | EN label    | VI label       | Icon (Lucide)          | Semantic tone   | Rules                                                       |
| --------- | ----------- | -------------- | ---------------------- | --------------- | ----------------------------------------------------------- |
| `ONLINE`  | Online      | Trực tuyến     | `Wifi` / filled dot    | Success         | Heartbeat within threshold                                  |
| `OFFLINE` | Offline     | Ngoại tuyến    | `WifiOff` / hollow dot | Neutral/Danger  | LWT or missed heartbeats; controls disabled                 |
| `ON`      | On          | Đang bật       | `Power`                | Primary/Success | Only when `reportedState.power === 'ON'`                    |
| `OFF`     | Off         | Đang tắt       | `PowerOff`             | Neutral         | Only when `reportedState.power === 'OFF'`                   |
| `UNKNOWN` | Unknown     | Không xác định | `HelpCircle`           | Neutral         | Never rendered as OFF or LOCKED                             |
| `PENDING` | Pending     | Đang chờ       | `Loader2` (spin)       | Warning         | Command `PENDING` or `SENT`; control disabled               |
| `SUCCESS` | Success     | Thành công     | `CheckCircle2`         | Success         | Only after valid device/Pi confirmation                     |
| `FAILED`  | Failed      | Thất bại       | `XCircle`              | Danger          | Must show error reason + retry if applicable                |
| `TIMEOUT` | No response | Không phản hồi | `ClockAlert`           | Danger          | Physical outcome unknown; never claim OFF/ON                |
| `STALE`   | Stale data  | Dữ liệu cũ     | `Clock`                | Warning         | `now - lastSeen > staleSeconds * 1000`; dims value slightly |
| `WARNING` | Warning     | Cảnh báo       | `AlertTriangle`        | Warning         | Threshold breach, cooldown, hardware flag                   |

### Requested vs Reported state rule (SYS-FR-006, WEB-FR-007)

- A Device Control Card **always** displays `reportedState` as the primary current state.
- When a command is in flight (`PENDING` or `SENT`) and `desiredState !== reportedState`, the card displays a secondary line: _"Requested: ON · Waiting for device..."_ (`"Yêu cầu: Bật · Đang chờ thiết bị..."`) with a `PENDING` badge, and keeps the toggle disabled until terminal state.
- If the command ends in `FAILED` or `TIMEOUT`, the primary state remains `reportedState` (or `UNKNOWN`) and an inline alert shows the failure reason and a **Retry** button.

## 7. Core components (shadcn/ui based)

- **Buttons:** Primary, Secondary, Outline, Ghost, Destructive. Always support `loading` state (spinner + disabled) to prevent double submits. Minimum touch target `44×44px` on touch/mobile.
- **Device Card:** Header (icon, device name, connection badge), Body (reported state, requested-vs-reported banner if diverging, last communication relative + absolute tooltip), Footer (ON/OFF control or read-only notice for `DOOR_LOCK` / `VIEWER`, link to detail).
- **Sensor Card:** Label, sensor model tag (`DHT22`/`HC-SR501`), primary tabular figure + unit, quality badge (`INVALID` hides numeric value and shows "Invalid reading"), `STALE` badge + `lastSeen`.
- **Charts (Recharts):** ResponsiveContainer, subtle horizontal gridlines, interactive tooltip with exact timestamp in home timezone, gap rendering (`connectNulls={false}` so outages/invalid readings are visible as gaps), range selector (`1h`, `24h`, `7d`, `30d`).
- **Tables:** Search input, filter chips/selects, sortable headers, pagination bar (page size 10/25/50), row detail drawer for IDs/metadata, sticky header on scroll, horizontal scroll wrapper or stacked cards on narrow mobile.
- **Notifications:** Bell icon with unread count badge in topbar + full `/notifications` page; severity icon + title + relative time + read/unread dot + deep link.
- **Dialogs:** Standard modal for forms; **Destructive confirmation dialog** for face data deletion requires typing the person's `displayName` to enable the confirm button.
- **Navigation:**
  - **Sidebar:** Collapsible `256px` ↔ `64px` (icons + tooltips) on desktop; slide-over drawer on `< 768px`. Grouped into _Monitoring_ (Overview, Devices, Environment), _Security_ (Security Center, Face Recognition, Access History), _Operations_ (Automation, Notifications, Diagnostics, Logs), _System_ (Users, Settings).
  - **Topbar:** Sidebar toggle, page title / breadcrumb, global connection pill (Online / Reconnecting / Offline), Demo-data banner (when `MockDataProvider` active), notification bell, language switch (`VI`/`EN`), theme switch (`Light`/`Dark`/`System`), user menu.

## 8. Light Mode and Dark Mode

- Default: `system` (follows `prefers-color-scheme`), persisted per user (`users/{uid}.theme`) and cached in `localStorage` to avoid flash on load.
- Implemented via `.dark` class on `<html>` switching CSS variables. Charts, badges and borders must all read CSS variables so theme switching is instant and consistent.

## 9. Standard page states (WEB-FR-031)

Every data-driven view must define and render:

1. **Loading:** layout-matched Skeleton placeholders (no blank flash).
2. **Empty:** icon, clear explanation, and next action if applicable (e.g., "No measured data yet").
3. **Error:** inline/banner error with localized `messageKey` and a **Retry** button (never raw stack traces or raw Firebase errors).
4. **Offline:** persistent top banner ("Browser offline" or "Reconnecting to server"); control buttons disabled; cached values marked `STALE`.
5. **Permission Denied:** clean 403 panel explaining which role is required and a link back to Overview.

## 10. Responsive behavior (WEB-FR-032)

| Breakpoint       | Target                                  | Layout                                                                                                                       |
| ---------------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `< 768px`        | Mobile browser (tested down to `360px`) | Drawer sidebar, 1-column cards, stacked table cards or contained scroll, `44px` touch targets, zero horizontal page overflow |
| `768px – 1023px` | Tablet                                  | Collapsed sidebar (or drawer), 2-column KPI/device grid                                                                      |
| `≥ 1024px`       | Desktop                                 | Expanded collapsible sidebar, 3–4 column KPI grid, multi-column charts                                                       |

## 11. Localization (`vi` and `en`) and shared terminology

- Default locale: `vi`; switchable at runtime without reload.
- Key-only strings (`namespace.key`), ICU plurals, `Intl.DateTimeFormat` with `homes.profile.timezone` (`Asia/Ho_Chi_Minh`). CI test fails if `vi.json` and `en.json` keys diverge (WEB-FR-033).

| Key                     | EN                                                                                                                     | VI                                                                                                                                      |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `nav.overview`          | Overview                                                                                                               | Tổng quan                                                                                                                               |
| `nav.devices`           | Device Control                                                                                                         | Điều khiển thiết bị                                                                                                                     |
| `nav.environment`       | Environmental Monitoring                                                                                               | Giám sát môi trường                                                                                                                     |
| `nav.security`          | Security Center                                                                                                        | Trung tâm an ninh                                                                                                                       |
| `nav.faces`             | Face Recognition                                                                                                       | Quản lý khuôn mặt                                                                                                                       |
| `nav.access`            | Access History                                                                                                         | Lịch sử ra vào                                                                                                                          |
| `nav.users`             | User Management                                                                                                        | Quản lý người dùng                                                                                                                      |
| `nav.automation`        | Automation                                                                                                             | Tự động hóa                                                                                                                             |
| `nav.notifications`     | Notifications                                                                                                          | Thông báo                                                                                                                               |
| `nav.diagnostics`       | System Diagnostics                                                                                                     | Chẩn đoán hệ thống                                                                                                                      |
| `nav.logs`              | System Logs                                                                                                            | Nhật ký hệ thống                                                                                                                        |
| `nav.settings`          | Settings                                                                                                               | Cài đặt                                                                                                                                 |
| `role.ADMIN`            | Administrator                                                                                                          | Quản trị viên                                                                                                                           |
| `role.MEMBER`           | Member                                                                                                                 | Thành viên                                                                                                                              |
| `role.VIEWER`           | Viewer                                                                                                                 | Người xem                                                                                                                               |
| `face.privacy_notice`   | Face data is processed and stored locally on the Raspberry Pi. No face images or embeddings are uploaded to the cloud. | Dữ liệu khuôn mặt được xử lý và lưu trữ cục bộ trên Raspberry Pi. Không có ảnh khuôn mặt hay vector đặc trưng nào được tải lên đám mây. |
| `access.unknown_person` | Unrecognized person                                                                                                    | Người lạ                                                                                                                                |
| `door.no_remote_unlock` | Remote door unlocking is disabled in this version.                                                                     | Mở khóa cửa từ xa không được hỗ trợ trong phiên bản này.                                                                                |

## 12. Accessibility (WEB-NFR-001)

- WCAG 2.1 AA target: visible `2px` focus ring, full keyboard navigation (Tab, Enter, Space, Escape to close dialogs/drawers), skip-to-content link.
- `aria-live="polite"` for command status changes and toasts; `aria-live="assertive"` for critical security alerts.
- Respect `prefers-reduced-motion: reduce` (disable non-essential transitions; keep essential loading indicator static or subtle).
- Semantic HTML landmarks (`<nav>`, `<main>`, `<header>`) and proper `<label>`/`aria-describedby` bindings on all form fields.


---

## 12. V0.3.2-dev User-Directed Visual Baseline Alignment (Phase 2.1)

The following visual tokens and layout patterns were explicitly directed by the user during Phase 2.1 and are frozen as the active Website visual baseline (without altering approved functional, security, or privacy requirements):

- **Typography:** `Be Vietnam Pro` primary `font-sans` with `Plus Jakarta Sans` fallback; `14.5px` base body, `15px` item titles, `18px–24px` headings (`tracking-[-0.02em]`), and `tabular-nums` on all metrics/timestamps/IDs.
- **Color Palette (Light Mode):** Canvas `#F3F5F7`, Card Surface `#FFFFFF` (`rounded-2xl`, `shadow-[0_4px_20px_rgba(0,0,0,0.03)]`, subtle `border-gray-100/80`), Inner Tile `#F8F9FA`, Primary `#1A4D43` (deep forest teal), Secondary `#587A75` (muted sage teal), Destructive/ON Power `#C81E1E`, soft-tinted pastel icon containers (`ring-1 ring-inset`, `strokeWidth={1.75}`), soft-red destructive buttons (`bg-red-50 text-red-600`). Full Dark Mode parity preserved.
- **Shell & Scrolling:** Root `h-dvh w-full flex overflow-hidden`; fixed collapsible desktop sidebar (`~224px`) with independently scrollable nav list; fixed `h-16` pure white top header with rounded `#F3F5F7` pill controls and User Profile dropdown; independently scrollable `<main>` (`pb-24`) clearing the collapsible Floating Dev Bar (`data-testid="demo-mode-banner"`).
- **Dashboard & Controls:** 3-column Bento Grid (70% Center / 30% Right Panel on `1440px+`), `WelcomeLineArt` SVG, `SlidePowerSwitch` (`role="switch"`, keyboard accessible, `aria-busy` while `PENDING`, read-only lock variant for `Front Door Lock`), Recharts `AreaChart` (`isAnimationActive={false}`, `connectNulls={false}`), and explicitly labeled `DEMO` static camera preview assets (`public/demo-cameras/*.jpg`, zero biometric faces).
