# Admin dashboard — UI/UX, grids and localization review (17 Dec 2026)

Sources: a visual pass in the running admin (English and Arabic), a read-only code audit, and research on SaaS admin practice
(NN/g, Carbon, Atlassian, Polaris, GOV.UK, W3C APG/i18n, MDN Intl, rtlstyling.com). File references are relative to `admin/src`
unless they start with `api/`.

## What's wrong — by theme

### 1. Money, currency and time are wrong now that venues are in Lebanon
- Venues are created as **SAR + Asia/Riyadh** (`api/Venues/Venue.cs:14,17`; `api/Identity/AdminEndpoints.cs:36`). There is no way to change currency or time zone in the admin.
- The dashboard shows "SAR 0.00" (`api/Platform/OverviewEndpoints.cs:79` falls back to SAR) while Accounting shows "$0.00".
- Loyalty settings say "Points per SAR", "SAR off per step" (`locales/en.ts:531,538,540`, Arabic "ريال").
- Slot times assume a zone with no clock change (`api/Bookings/Slots.cs:11`, `lib/time.ts:28`). Beirut changes clocks, so times can be off by an hour around the change.
- `money()` uses `en-SA`; the date locale string is copied in 8 files.

### 2. Dashboard (Overview)
- Misleading change badges: "+435.7%" when the previous period was tiny (`OverviewPage.tsx:272`); the no-show change is a percent of a percent (should be "pts").
- Empty charts still draw axes 0–4 with flat lines (`:350`, `:528`); recent bookings has no empty state.
- Only one currency's cash is shown; other currencies disappear silently.
- "Good afternoon, Midango" as the page title, and the breadcrumb "Overview › Dashboard", say nothing useful.
- In Arabic the two charts run in opposite directions (line chart does not mirror, bar chart does); date labels overflow the card; trend arrows don't flip.
- Missing what an operator should see first: things that need action (new venue requests, unpaid statements, recent server errors, venues without photos/managers).

### 3. Grids (tables)
- **Row actions overload:** Venues has 4 buttons per row plus an expandable change log in the Status cell.
- **No row → detail page** for venues (no venue page exists), venue customers, accounting, leads, overview lists.
- **Silent truncation:** Bookings stops at 500 rows, venue customers and leads at 200 — no pager.
- **No sorting, no sticky header, no tabular figures** (amounts don't line up); several numeric columns are start-aligned because their header isn't marked numeric.
- **Tables clip between 641–900 px wide** (scroll only kicks in at ≤640 px).
- **Same pattern, built differently:** live search on some pages, a "Search" button on Customers/All customers/Bookings; Customers re-implements the pager; three different empty-state styles; three different confirmation styles; `scope="col"` missing on most tables.
- Venues shows English and Arabic names as two columns instead of the name in your language; no city, sports, courts, photos or manager columns.
- Customers' Status column is blank for normal customers.

### 4. Localization
- Server 4xx messages are English for Arabic users (about 290 of them); the venue change log and audit log show raw `DELETE /admin/venues/<id>/photos/<id> → 200`.
- **No plural rules:** Arabic is wrong for 3–10 ("آخر 7 يومًا", "{n} هاتف"); English uses "booking(s)". Arabic has six plural forms.
- Numbers and percentages aren't locale-formatted (no thousands separators, `${x}%`).
- Sentences glued from pieces (`joined` + date, "day · time", lists joined with ", ").
- Emails, phone numbers and operator names aren't direction-isolated (`<bdi>`), so they can scramble in Arabic.
- "Ctrl K" is hard-coded (wrong on Mac). Arabic mixes "Midango" and "ميدانغو".

### 5. Layout and navigation
- **Sidebar hides sections** on a ~840 px-tall screen: Platform and Administration sit below the fold with no scroll cue.
- On narrow screens (≤900 px) the sidebar becomes a row of wrapped links above the content; no drawer.
- Breadcrumbs repeat the sidebar on one-level pages and stop before detail pages.
- Back links and page subtitles are done ad hoc on each page.
- Big editors live in dialogs (category editor, tournament editor, venue photos and managers) where a page would be clearer.

## Plan

Each phase ends with type-check, lint, and a check in the browser in English and Arabic, light and dark.

**Phase A — Correctness (money, time, numbers).**
1. Venue currency and time zone: choose them when creating a venue and edit them in Venue details; default to USD / Asia/Beirut. Overview falls back to the platform's main currency, never SAR.
2. Loyalty texts take `{currency}` instead of "SAR".
3. Slot times correct across clock changes (server handles skipped/ambiguous hours; client stops shifting by a fixed offset).
4. One `locale(lang)` helper: Latin digits in Arabic, `num()`, `pct()`, `money()`, dates — used everywhere.
5. Plurals via `Intl.PluralRules` in `t()`; fix the Arabic counts.

**Phase B — Dashboard.**
1. "Needs attention" strip at the top: new venue requests, unpaid statements this month, server errors in the last 24 h, live venues missing photos or a manager — each links to a filtered list.
2. Honest change badges: absolute change when the base is small, "pts" for rates, "New" when the previous period was zero.
3. Cash per currency when more than one is in play.
4. Empty states instead of empty charts; charts mirror correctly in Arabic; labels don't overflow.
5. Title "Dashboard" with the greeting as the subtitle; no breadcrumb on one-level pages.

**Phase C — Grids.**
1. One table kit: tabular figures, end-aligned numbers, sticky header, `scope="col"`, horizontal scroll at every width, one empty/loading/error style, one pager.
2. Sortable columns on the main lists (Venues, Customers, Accounting, Bookings, Audit).
3. Server paging for Bookings, venue Customers and Leads.
4. Row actions: one primary action + a "⋯" menu for the rest.
5. Live search everywhere (same toolbar), filters kept in the URL.

**Phase D — Venue detail page and navigation.**
1. `/venues/:id`: overview (status, city, sports, courts), photos and logo, managers, this month's statement, change log in plain words. Venues list rows link to it; the list gets City, Sports, Courts and Photos columns and shows the name in the current language.
2. Readable change/audit log ("Removed a photo", "Changed the fee plan"), with the raw request under "Technical details".
3. Sidebar: compact spacing so every group fits, scroll shadow when it doesn't; a drawer below 900 px.
4. Breadcrumbs only for detail pages (Venues › Achrafieh Padel Club); `PageHeader` gets `back` and `subtitle`.
5. One confirmation style (`useConfirm`) everywhere, including unsuspend and reactivate.

**Phase E — Localization polish.**
1. API returns error codes; the admin translates them (fallback: the English text inside `<bdi>`).
2. `<bdi>` around emails, phones, names; `dir="ltr"` on email/phone inputs.
3. Whole-sentence keys instead of glued pieces; `Intl.ListFormat` for lists.
4. Shortcut hint shows ⌘K on Mac; consistent "Midango" in Arabic.

Not planned now: saved views, bulk selection, density toggle — add when lists are used heavily enough to need them.
