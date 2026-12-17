# Midango admin: product, UX and code audit and improvement plan

- **Date:** 2026-12-17
- **Baseline:** `main` @ `1b77346`
- **Status:** audit only. No code has been changed. Implementation waits for the decisions in §9.

**How it was done:**
- Read the whole API: 66 files across Identity, Venues, Catalog, Bookings, Loyalty, Media, Notifications, Platform and Tournaments.
- Read the whole admin app (about 13k lines): all 32 pages, the shared components, layout, lib, theme and locales.
- Facts are cited as `file:line`. Admin paths are relative to `admin/src`; API paths are relative to `api/src/Midango.Api`.

---

## 1. Summary

The admin is in better shape than most at this stage:
- All data comes from the API. No page shows mock data.
- Arabic and English have the same 837 keys, and the compiler enforces that.
- The CSS uses logical properties, so RTL works almost everywhere.
- The two-level role model (venue roles plus Midango team roles) is enforced on both the server and the client.

The problems are spread across seven areas.

**1. Business rules for money are not settled yet.** This is the biggest risk.
- Accounting uses UTC months, while venues work in their local business day.
- Tournament entry fees are counted nowhere.
- Net can go negative.
- A month marked paid keeps a snapshot of the amount, which can drift from later changes.
- The no-show rate is worked out two different ways.

These need answers before real money flows (§3).

**2. Midango team blind spots.**
- Support cannot see a venue's bookings or details without "opening" the venue as its manager.
- There is no list of bookings across all venues.
- There is no single page for one venue.
- Every support question goes through impersonation. That is slow, and in the audit log it shows up as the team "changing" the venue.

**3. Risky actions with no confirmation.** Any one wrong click can matter:
- Team: changing a role (it signs the person out) and deactivating a member.
- Accounting: mark paid / unpaid.
- Staff: deactivate.
- Venue: unpublish, remove a photo or the logo.
- Tournaments: clear a match result.
- Customers: unblock.

**4. Inconsistent feedback.**
- Success is shown in four different ways, and some saves show nothing at all.
- Some pages have no loading indicator.
- Two pages get stuck on "Loading…" forever if `/categories` fails (Prices, Venue).
- Nothing warns you when you leave a page with unsaved edits.

**5. The Desk page, used all day, has a refresh bug.** Every 30 seconds it remounts its lists. The lists flash "Loading…", the open "Earlier" section closes, and it makes one extra API call per live tournament (`DeskPage.tsx:118-119`).

**6. Server errors appear in English to Arabic users.** `errorText` shows the API's `problem.title` as is (`lib/api.ts:112,127`).

**7. No automated tests anywhere.** The API and the admin have none, including for the accounting maths.

Recommended order (§8):
- **Phase 0:** decisions.
- **Phase 1:** safety and correctness fixes. About 3 days, almost all frontend.
- **Phase 2:** small shared building blocks.
- **Phase 3:** operator capabilities. A bookings list across all venues, a page per venue, accounting exports and statement details, and a lead pipeline.
- **Real-time (SignalR): not now** (§7).

---

## 2. What exists (architecture snapshot)

| Layer | Facts |
|---|---|
| **Auth** | Access tokens last 15 min; refresh tokens 30 days (HttpOnly cookie for the admin); acting-as-venue tokens 60 min. Policies: `Customer`, `Staff`, `PlatformOperator`, `VenueManager`, `VenueStaff` (Program.cs:62-70) |
| **Team roles** | Owner, Finance, Support and Content. A middleware checks the path prefix (Platform/OperatorAccess.cs). The nav and route guards mirror it (layout/nav.ts, app/guards.tsx) |
| **Venue roles** | VenueManager (Owner) and DeskStaff. The Desk role can run the schedule, bookings, check-ins, customers and match results. Only the manager can do setup, prices, staff, reports, and tournament create/publish/draw |
| **Data loading** | `useLoad` (32 lines): no cache, no request de-duplication, no abort, no `loading` flag. Pages reset parameters by remounting a component with a `key` |
| **Feedback** | `useToast` is a per-page hook holding one toast at a time; it is lost when the page changes. `Notice` banners. No global toast provider |
| **Components** | Button, Notice, Field, PageHeader, Pill, Dialog, ListToolbar, Pager, PeriodPicker, UploadButton, DeskActions. **No** Table, ConfirmDialog, Tile or EmptyState components |
| **Styling** | `tokens.css` (with a dark-mode block), `ui.css` (719 lines). 24 hardcoded colours, about 10 of them real dark-mode gaps. Breakpoints at 640, 900 and 1100 px. No `prefers-reduced-motion` |
| **Locales** | en/ar have 837 keys each, fully matched. `ar: Record<MessageKey,string>` makes the compiler enforce it |
| **Real-time** | None. Polling: Topbar notifications every 60 s, Today every 60 s, Desk every 30 s |
| **Payments** | Cash at the venue only (`BookingEndpoints.cs:14`). No online payments, refunds or invoices |
| **Tests** | None in `api/` or `admin/`. The admin has no test runner |

---

## 3. Business rules: as coded, and what needs a decision

### 3.1 As coded (verified)

**Booking lifecycle.** Statuses are `Confirmed`, `Cancelled` and `NoShow`, plus a `Block` kind for staff holds. Bookings on the same court can't overlap; a database exclusion constraint enforces this for `Confirmed` only.

**Customer bookings.** Up to 30 days ahead, on a 30-minute grid, inside opening hours. Refused for blocked or no-show-limited customers.

**Staff bookings.** Up to 90 days ahead, 30 to 720 minutes. An unknown phone number creates a customer account.

**Cancellation**
- Customer: allowed before the start. After the venue's free-cancellation window it is marked `LateCancellation`, which has no consequence.
- Staff: allowed until the booking ends, unless someone has checked in.
- Both release any points held for the booking.

**Check-in**
- Allowed from 60 minutes before the start until 6 hours after the end.
- Records `CashCollected = organiser share − points discount` and earns points.
- Can be undone within 15 minutes.

**No-show**
- Manual only, after the start.
- Frees the court and releases held points.
- Undoing it does **not** restore those points.
- A customer is **limited** at 2 or more no-shows in 30 days **and** 1 or more upcoming booking (all configurable). Only an operator can lift the limit.

**Loyalty**
- Earning: 1 point per SAR of cash collected, times a tier multiplier. Bronze ×1; Silver at 10 games ×1.25; Gold at 25 games ×1.5; games counted over 90 days.
- Redeeming: in steps of 100 points = SAR 10, at most 50% of what the player pays.
- **Midango owes the venue the value of the discount.**

**Accounting**
- One statement per venue per **UTC month**.
- Bookings counted: those whose start is in the month and that aren't cancelled. This includes no-shows and bookings not played yet.
- Cash: the booking's cash collected plus each match player's cash.
- Fee:
  - Fixed: the venue's monthly fee.
  - Percent: cash × the venue's percentage.
  - Default: cash × the global percentage (10%).
- Net = fee − points owed. **There is no floor, so Net can be negative.**
- Marking a month paid stores Net at that moment.

**Venue lifecycle**
1. Midango creates a draft.
2. The **venue manager publishes it on their own** once it has an address, location, hours and one active court. There is no approval step.
3. Midango can suspend it: unpublished, staff signed out.
4. Unsuspending leaves it unpublished.

**Leads.** Come from the public website form. The only state is "contacted" (`ContactedAt`). No notes, source, owner or outcome.

**Broadcasts.** Sent to every device, grouped by language, sent straight away. No audience targeting, no scheduling.

### 3.2 Unclear or inconsistent: needs a decision (not invented here)

| # | Issue | Evidence | Why it matters |
|---|---|---|---|
| D1 | **Month and day boundaries.** Accounting and Overview use UTC. Venue reports, Today and the schedule use the venue's business day, where 00:30 belongs to the night before | AccountingEndpoints.cs:39, OverviewEndpoints.cs:45, Slots.cs:68-72 | A booking at 01:00 Riyadh time on the 1st falls in the previous UTC month. Statements won't match the venue's own reports |
| D2 | **Tournament entry fees** (`TournamentTeam.CashCollected`) are not in accounting, reports or overview | No reference in those files | Is commission charged on tournament income? It's invisible today |
| D3 | **Negative Net.** When points owed exceed the fee, Midango owes the venue | AccountingEndpoints.cs:40-82 | Who pays whom? Is it settled the same month or carried over as a credit? The UI should label it "Midango owes" rather than showing a minus sign |
| D4 | **Paid snapshot.** If check-ins change after a month is marked paid (late undo, late check-in), the stored Amount and the live Net differ | :131-138 | Show the difference? Lock the month? Allow an adjustment line? |
| D5 | **"Revenue".** Today's *cash expected* ignores points discounts; *cash collected* is what was actually taken; commission is charged on cash only, and the discount is then also owed back | VenueInsightEndpoints.cs, AccountingEndpoints.cs | The dashboard must show one agreed definition. Proposal: **Gross booking value** (Total), **Cash collected**, **Midango earnings** (fees), **Points owed** |
| D6 | **No-show rate formulas differ.** Overview: no-shows / all started, non-cancelled. Venue report: no-shows / (ended confirmed + no-shows). Match-player no-shows are never counted | OverviewEndpoints.cs, ReportEndpoints.cs | The same venue can show two different rates. Pick one |
| D7 | **Fixed fees over a date range.** A fixed monthly fee has no clear value for something like "last 7 days" | Billing.cs | Proposal: show earnings only by month, or label them "fees earned (pro-rated)" |
| D8 | **Suspension does nothing to existing bookings.** Future bookings stay Confirmed, players aren't told, and tokens already issued keep working for 15 min (staff) or 60 min (acting) | OperatorEndpoints.cs:69-89 | Should suspending cancel and notify? Or only block new bookings? |
| D9 | **No venue approval.** Managers publish themselves | VenueEndpoints.cs:134 | The brief asks for "pending venue applications". Is a review step wanted, or is a lead the application? |
| D10 | **Undoing a no-show** doesn't restore released points | DeskEndpoints.cs:70 | Bug or intended? |
| D11 | **Moving a booking keeps the original price**, even if the new slot is priced differently | StaffBookingEndpoints.cs:189-222 | Intended courtesy, or should it re-price? |
| D12 | **Currency.** Stored per venue but never editable; loyalty constants assume SAR | Venue.cs, Points.cs | Fine while the platform is Saudi-only. Must be revisited before another market |
| D13 | **Late cancellations** are recorded but have no consequence | BookingEndpoints.cs:131-139 | Should they count toward the no-show limit? |
| D14 | **Fee changes apply to the past.** Statements are calculated when read, using the *current* default rate and the *current* plan of each venue. Changing either one rewrites every month not yet marked paid, including past months | AccountingEndpoints.cs:44, 69-70 | Should a month's rate be frozen when the month closes, or when it is first viewed? For now, the Settings confirmation warns about this (Phase 1) |

---

## 4. Page-by-page audit

Priority: **C**ritical / **H**igh / **M**edium / **L**ow. Effort: **S** = under ½ day, **M** = 1–3 days, **L** = more than 3 days. "BE" marks items that need backend work.

### 4.1 Midango team pages

#### Overview `/overview` (all team roles, 564 lines)

**Today:** real data from `GET /admin/overview`. Key numbers compared with the previous period, a daily trend, bookings by sport, top 5 venues, the 8 most recent bookings, platform health. Date picker with presets and a custom range; everything reloads when the period changes.

**Problems**
- Chart colours are hardcoded (`:17-18,71`).
- The recent-bookings table has no empty state (`:148-184`).
- The "leads waiting" link goes to `/leads`, which Content and Finance can't open, so they are bounced.
- Days are UTC (D1).

**Missing:** Midango earnings, outstanding settlements, active players, average booking value, utilisation, booking status breakdown, venues needing attention, recent team activity. See §5.

| Fix | Priority | Effort |
|---|---|---|
| Hide the leads link for roles without access | M | S |
| Empty state for recent bookings | L | S |
| Chart colours from tokens | L | S |
| Add metrics (§5), BE | M | M |

#### Venues `/venues` (Support, 290 lines)

**Today:** the full list with client-side search and filters, plus create, suspend/unsuspend, add manager, "open venue" (acting) and the action log.

**Problems**
- No loading state.
- No success message after creating a venue.
- The "manager added" notice never clears.
- No paging. That's fine at 60 venues.
- The action log shows raw HTTP method and path (`:240`).
- There is no way to *look at* a venue without acting as its manager.

**Missing:** a single page per venue (§4.3) with performance, courts and hours (read-only), bookings, fee plan, statements, staff and activity.

| Fix | Priority | Effort |
|---|---|---|
| Loading state, success toast | M | S |
| Readable action labels, reusing the Audit page's label table | M | S |
| Page per venue, BE | **H** | L |

#### Venue `/venue` (reached by acting; venue manager; 6 files)

**Today:** details, hours, courts, media, and publish/unpublish.

**Problems**
- If `/categories` fails, the page stays on "Loading…" forever (`:66-73`).
- It has its own copy of the toast code.
- Saving Details or Hours has no busy state.
- Unpublish and removing a photo or the logo have no confirmation.
- Nothing warns about unsaved changes.

| Fix | Priority | Effort |
|---|---|---|
| Error handling | **H** | S |
| Confirmations | **H** | S |
| Busy states | M | S |
| Unsaved-changes guard | M | S |

#### Categories `/categories` (Support)

**Today:** list, create, edit, hide, and feature icons.

**Problems**
- No loading state.
- No success message after saving.
- Icons save immediately while the rest of the form waits for Save. Two save behaviours in one dialog.
- The icon picker is announced by raw English keys.

| Fix | Priority | Effort |
|---|---|---|
| Loading state and success message | M | S |
| Label icons for screen readers, or say "saved immediately" next to the icon field | L | S |

#### All customers `/all-customers` and its detail page (Support)

**Today:** server-side search and paging (50 per page); block, unblock, lift no-show limit; points, tier and the last 50 bookings.

**Problems**
- Its own pager copy instead of the shared `Pager`.
- Search only runs on submit; elsewhere it runs as you type.
- Unblock has no confirmation.
- A block error appears behind the open dialog.
- No paging through the customer's bookings.

**Missing**
- Filters: blocked, limited, joined in a date range.
- Total spent and favourite sport (both computable).
- Manual points adjustment: needs a new ledger entry type. BE, M; only if wanted.

| Fix | Priority | Effort |
|---|---|---|
| Use the shared pager; confirm unblock; show errors inside the dialog | M | S |
| Filters and spend stats, BE | M | M |

#### Leads `/leads` (Support)

**Today:** the list with a "contacted" toggle.

**Problems**
- No success message.
- Un-marking has no confirmation.
- The top-bar bell re-fetches up to 200 leads every 60 seconds just to count them.

**Missing (BE, migration):**
- Status pipeline: New → Contacted → Qualified → Won / Lost.
- Notes.
- Follow-up date.
- Link to the venue created from the lead.
- Source (the website page is already known through `Language`; UTM is not stored).

| Fix | Priority | Effort |
|---|---|---|
| Lead pipeline, BE | M | M |
| Count endpoint for the bell | L | S |

#### App content `/app-content`, including broadcasts (Content, 789 lines)

**Today:** banners, featured venues, app versions, maintenance switch, broadcasts. Good confirmations on delete, send and maintenance.

**Problems**
- Broadcast history has no loading state and shows titles in one language only.
- Turning a banner on or off has no confirmation (acceptable).
- The file is large.

**Missing**
- A preview of the push in each language before sending (frontend only).
- Audience targeting or scheduling: BE L. Wait until marketing needs it.

| Fix | Priority | Effort |
|---|---|---|
| History loading state | M | S |
| Bilingual preview | M | S |
| Split the file | L | S |

#### Website `/website` and Legal `/legal` (Content)

**Today:** the strongest pages, with unsaved markers and "Saving…" states.

**Problems**
- Website: the public site URL falls back to `localhost:5500` (`:18`).
- Website: texts without a label show their raw key.
- Store links are read-only here; they are edited on App content, but the page doesn't say so.

| Fix | Priority | Effort |
|---|---|---|
| Set the website URL per environment | M | S |
| Point to where store links are edited | L | S |
| Live preview link | L | S |

#### Accounting `/accounting` (Finance)

**Today:** monthly statements per venue, totals per currency, change a venue's fee plan, mark paid/unpaid, client-side search, filter and sort.

**Problems**
- **Mark paid / unpaid has no confirmation and no success message.**
- There's no paid date or reference in the list.
- No breakdown of how a statement was calculated.
- A negative Net is shown as a minus number (D3).
- No export.

**Missing**
- Statement details: the bookings counted, cash per booking, and points owed per booking. BE, M.
- CSV export of the month. BE (or client-side), S.
- Settlement history per venue. BE, S.
- Payment reference or note when marking paid. BE plus migration, S.

| Fix | Priority | Effort |
|---|---|---|
| Confirm and give feedback on paid/unpaid | **H** | S |
| Statement details and CSV export, BE | **H** | M |
| Settlement history and payment reference, BE | M | S |

#### Settings `/rules` (Finance sees the commission card; Owner sees the platform rules)

**Problems**
- The commission card has no loading text.
- No confirmation before changing the platform-wide fee or rules, which affect every venue.
- No unsaved marker.

| Fix | Priority | Effort |
|---|---|---|
| Confirmation that states the impact ("changes fees for N venues on the default plan") | **H** | S |

#### Team `/team` (Owner)

**Problems**
- **Changing the role dropdown saves immediately and signs the member out, with no confirmation.**
- Deactivating has no confirmation.
- "Added" and "password reset" notices never clear.
- Temporary password fields show plain text. Acceptable for a one-time password, but add a copy button.

| Fix | Priority | Effort |
|---|---|---|
| Confirmations and toasts | **H** | S |

#### Audit `/audit` and Errors `/errors` (Owner)

**Today:** server-side paging and debounced search. Good.

**Problems**
- The audit log records method, path and status only: **no before and after values**. "Changed Smash's fee plan" doesn't say to what.
- Errors can't be grouped or marked resolved.

| Fix | Priority | Effort |
|---|---|---|
| Record a short summary of the change for sensitive actions (fee plan, role, settings, paid), BE | M | M |
| Group errors by type and path, BE | L | S |

### 4.2 Venue staff pages

| Page | Problems | Fix | Priority | Effort |
|---|---|---|---|---|
| **Desk** (front desk, used all day) | Remounts every 30 s: "Loading…" flashes, the open "Earlier" section closes, and it calls the API once per live tournament on every refresh (`:118-119,230`) | Reload in place instead of remounting; fetch tournaments once | **C** | S |
| **Schedule** | Grid cells can't be reached by keyboard (`tabIndex=-1`, `:124`); dragging is mouse-only (the panel's Move form is the keyboard route); every booking has the same colour (no difference for checked in, open match or app vs staff) | Show status by colour or icon; roving tab order on the grid | M | M |
| **Bookings** | No paging (up to 500 rows); "Cancelled" filter fixed to ±30 days; date inputs don't check that from ≤ to; chip markup copied instead of reusing ListToolbar | Date check; reuse the toolbar | M | S |
| **Customers** | Rows lead nowhere; no venue view of a customer | Venue-side customer page (own bookings only, phone masked), BE | M | M |
| **Prices** | `/categories` failing leaves the page loading forever; saving to several courts with different prices overwrites them without asking | Error handling; confirmation | **H** | S |
| **Staff** | Deactivate has no confirmation or undo; the "added" notice never clears | Confirmation; toast | **H** | S |
| **Tournament** | Publish has no confirmation; clearing a match result has no confirmation | Confirmations | **H** | S |
| **Reports** | 4th copy of the `Tile` component; date range not checked | Shared Tile | L | S |
| **Change password** | No route: staff can only change their password when forced to | Add `/account/password` to the user menu | M | S |
| **Today** | Greeting uses the browser's time, not the venue's | Use the venue time zone | L | S |

Note: match results and team check-in/withdraw are **allowed for Desk staff by the API** (TournamentEndpoints.cs:282-465). This is intended, not a permissions bug.

### 4.3 Proposed new page: one venue, seen by the Midango team (`/venues/:id`)

**Why:** the most frequent support questions are "what's happening at venue X?" and "why was I charged this?". Today the only way to answer is to impersonate the venue manager.

**Contents (all from data that already exists):**
- Header: status (draft, live or suspended) and the main actions (suspend, open as manager, add manager).
- Performance for the chosen period. Reuse the calculation in `ReportEndpoints.cs`.
- Courts and hours, read-only.
- Bookings list, filterable.
- Fee plan and the latest statements, visible only to Finance and Owner.
- Staff list.
- Activity: the existing action log.

**Backend:** `GET /admin/venues/{id}` and `GET /admin/bookings?venueId=…`. Both are read-only; checks stay on the server.

---

## 5. Gaps against the requested capabilities

✓ = can be calculated reliably now. ◐ = possible with a caveat or a small backend change. ✗ = data doesn't exist; don't show.

### A. Overview dashboard

| Metric / widget | Status | Source / note |
|---|---|---|
| Total, confirmed, cancelled and no-show bookings | ✓ | Booking.Status. Overview already returns most of these |
| Total revenue | ◐ | Show "cash collected" (D5). There are no online payments |
| Midango earnings | ◐ | Accounting formula. Fixed fees don't split across arbitrary date ranges (D7); show by month |
| Active venues / drafts / suspended | ✓ | Already returned |
| Pending venue applications | ◐ | No approval step exists (D9). Show "leads waiting" plus "drafts not yet live" |
| Active players | ✓ | Customers with at least one checked-in booking in the period (definition to confirm) |
| New registrations | ✓ | Already returned |
| Booking conversion rate | ✗ | No tracking of app views or the booking funnel. **Do not show** |
| Average booking value | ✓ | Mean booking Total for non-cancelled bookings |
| Court utilisation | ◐ | The per-venue maths exists (ReportEndpoints.cs:61-84). Cross-venue is heavier; past days use today's court count |
| Outstanding settlements | ✓ | The accounting "outstanding" total |
| Booking and revenue trends | ✓ | The daily series exists (cash in the main currency only) |
| By sport | ✓ | Exists |
| **By location** | ✗ | Venues have no city field, only latitude and longitude. Needs a `Venue.City` field (BE, S, plus data entry) |
| Top venues | ✓ | Exists |
| Status breakdown | ✓ | Status counts |
| Revenue breakdown | ✓ | App vs staff bookings; by sport |
| Recent bookings | ✓ | Exists |
| Pending actions | ✓ | Leads waiting, unpaid statements, limited customers, drafts |
| Venues needing attention | ✓ | Rules to agree, e.g. live with no bookings in 14 days, no-show rate above X, unpaid for 2+ months, draft for 30+ days |
| Recent team activity | ✓ | The audit log, Owner only |
| System health | ✓ | `/health` plus the error count for the last 24 h, Owner only |

### B. Venue management

- **Exists:** create, suspend/unsuspend, add manager, act as manager, action log.
- **Missing:**
  - A read-only page per venue (§4.3).
  - An approval step (D9).
  - Documents (no model, so skip unless needed).
  - Cancel and notify players on suspension (D8).

### C. Booking management

- **Missing:** a bookings list across all venues for the Midango team (`GET /admin/bookings`: paged, filtered by venue, status, date and phone or reference).
- Booking details, check-in state and points are all in the database.
- **Payment information:** cash only, so show "cash at venue" with the amount collected.
- **Manual booking creation:** already possible by acting as the venue. Don't duplicate it.
- **Calendar view:** the venue Schedule already is one. A calendar across all venues isn't useful. **Skip.**

### D. Customers

- **Exists:** search, paging, block, limit, points, last 50 bookings.
- **Can add:** total spent, favourite sport, filters.
- **Privacy:** venue staff see masked phone numbers; Finance and Content can't open customers at all. Keep it that way.

### E. Finance

See §4.1 Accounting, and decisions D1–D7 first.

**Add:** statement details, CSV export, settlement history, payment reference, and a "Midango owes" label for negative Net.

**Chart:** monthly earnings vs points owed over 12 months. Calculated from statements.

### F. Leads

- Pipeline statuses, notes, follow-up date and link to the converted venue (migration).
- Conversion: count leads marked Won that are linked to a venue that is now live.

### G. Content

- A bilingual preview before sending a broadcast.
- A link to preview the website.
- Everything else is adequate.

### H. Administration

- Audit change summaries (§4.1).
- **Account activity:** last sign-in per team member, which needs a `LastLoginAt` field (BE, S).
- **Security:** "sign out everywhere" already happens on role change. Show it in the UI text.

---

## 6. "Truly dynamic": checklist against today's code

| # | Requirement | Status |
|---|---|---|
| 1 | Metrics come from the API | ✓ Everywhere |
| 2 | Charts reflect real records | ✓ |
| 3 | The date filter updates all widgets | ✓ On Overview. Reports uses its own chips |
| 4 | Search hits real data | ◐ Server-side on Customers, Audit, Errors and Bookings. Client-side over full lists on Venues, Categories, Leads, Team and Accounting (fine at current sizes) |
| 5 | Filters work | ✓ |
| 6 | Paging | ◐ Customers, Audit and Errors only. Venue bookings are capped at 500 and customers at 200 without paging |
| 7 | Forms save through the API | ✓ |
| 8 | The UI updates after an action | ✓ Mostly in place or by reloading. The Desk remount is the exception |
| 9 | Consistent loading states | ✗ Four pages have none; two get stuck |
| 10 | Empty states guide the next step | ◐ Plain `<p class="empty">` text with no call to action |
| 11 | Useful error messages | ✗ Raw server titles in English; `'Request failed (N)'` |
| 12 | Notifications reflect real events | ✓ Leads waiting (team) and next bookings (venue). Not stored or read/unread; they are computed each time |
| 13 | Sensible refresh | ◐ Polling works, but `/venue/today` is fetched by up to 6 places on its own |
| 14 | No unnecessary refetching | ✗ Desk remount plus one call per tournament; the bell fetches the whole lead list |

---

## 7. Real-time (SignalR): recommendation **not now**

- **What it would give:**
  - The Desk would see new or cancelled bookings without the 30 s delay.
  - The team bell would update instantly.
- **What it costs:**
  - A hub, auth on the connection, and reconnect handling.
  - Once the API runs more than one instance, a backplane (Redis) or sticky sessions.
  - Payments are cash only, so nothing financial needs sub-second updates.
- **Instead:**
  1. Fix the Desk remount.
  2. Share `/venue/today` across components.
  3. Add a cheap `GET /admin/leads/count`.

  Polling at 30–60 s is then invisible to users.
- **Revisit when:** several desk devices work the same venue at once, or online payments arrive.

---

## 8. Improvement plan

### Phase 0: decisions (no code)
Answer D1–D13 (§3.2). D1, D2, D3, D5, D7 and D8 block the finance and dashboard work.

### Phase 1: safety and correctness (frontend only, about 3 days)

| # | Item | Pages |
|---|---|---|
| 1 | One `ConfirmDialog` used everywhere a confirmation is missing | Team, Accounting, Staff, Venue (unpublish, media), Tournament (publish, clear result), Customer unblock, Prices (overwrite), Settings (fees and rules) |
| 2 | Fix the Desk remount and the per-tournament calls | Desk |
| 3 | Fix the stuck "Loading…" when a second request fails | Prices, Venue |
| 4 | Loading states | Venues, Categories, broadcast history, commission card |
| 5 | Replace notices that never clear, and silent saves, with toasts | Venues, Team, Staff, Categories, Leads, Accounting |
| 6 | Translate API errors: map status and problem codes to message keys, with a translated fallback | `lib/api.ts` |
| 7 | Unsaved-changes guard using react-router's `useBlocker` | Settings, Venue, Website, Legal |
| 8 | Hide links a role can't open (Overview → Leads) | Overview |
| 9 | Move `/styleguide` behind sign-in, or make it dev-only | App.tsx:51 |
| 10 | Change-password page in the user menu | Shell/Topbar |
| 11 | Dark-mode shadow and focus tokens, plus `prefers-reduced-motion` | tokens.css, ui.css |
| 12 | One test of the accounting calculation (fee modes, points, negative Net) | API |

### Phase 2: shared building blocks (only where they remove existing copies, about 1 day)
- `Tile`, replacing 4 copies.
- `ConfirmDialog`, from Phase 1.
- Shared `Pager` on All customers.
- Filter chips from ListToolbar in Bookings and Reports.
- One date helper, replacing 6 inline `Intl` copies. This also fixes Topbar showing times in the browser's time zone instead of the venue's.

Skipped: a generic Table component, a data-fetching library, a form library. The current patterns are fine; add them when the pain shows.

### Phase 3: Midango team capabilities (backend and frontend, after Phase 0)

| # | Item | BE | Priority | Effort |
|---|---|---|---|---|
| 3.1 | Bookings list across all venues `GET /admin/bookings` (paged, filtered) plus a read-only booking panel | Yes | H | M |
| 3.2 | One page per venue `/venues/:id` (§4.3) | Yes | H | L |
| 3.3 | Accounting: statement details, CSV export, payment reference, settlement history, "Midango owes" label | Yes, migration | H | M |
| 3.4 | Overview: earnings, outstanding, active players, average booking value, status breakdown, pending actions, venues needing attention, recent activity and health (Owner) | Yes | M | M |
| 3.5 | Lead pipeline: status, notes, follow-up, link to venue, conversion count | Yes, migration | M | M |
| 3.6 | Audit log change summaries for sensitive actions | Yes | M | M |
| 3.7 | Suspension behaviour per D8 (and revoke access immediately if wanted) | Yes | M | M |
| 3.8 | Customer filters and spend stats | Yes | M | S |

### Phase 4: venue-side improvements

| Item | Effort |
|---|---|
| Schedule: status colours | S |
| Schedule: keyboard access | M |
| Venue view of a customer | M, BE |
| Bookings: date checks and paging | S |

### Phase 5: content (only when asked)
- Bilingual broadcast preview: S.
- Website preview link: S.
- Audience targeting and scheduling for broadcasts: L, BE. Wait for a real need.

### Deliberately not recommended
- **SignalR:** see §7.
- **Booking conversion rate:** no data.
- **Bookings calendar across all venues:** the Schedule already covers it per venue.
- **Online payments, refunds and invoices:** this is a product decision, not a dashboard task.
- **A full component library or data layer rewrite.**

---

## 9. Decisions needed from you
1. **D1:** should statements and the dashboard use **venue-local** days and months (recommended) or UTC?
2. **D2:** should tournament entry fees count toward commission?
3. **D3 / D4:** how is a negative Net settled, and what happens when a paid month changes later?
4. **D5 / D7:** confirm the revenue terms: Gross value, Cash collected, Midango earnings, Points owed. Should earnings be shown only by month?
5. **D8:** what should suspension do to future bookings?
6. **D9:** do you want a venue approval step, or are leads the "applications"?
7. **D6, D10–D13:** pick a no-show rate formula; confirm the no-show undo, move-price, currency and late-cancel rules.
8. **Scope:** which phases should go ahead, and in what order? My recommendation is Phase 1 now (no decisions needed), then 3.1, 3.2 and 3.3 once D1–D5 are answered.
