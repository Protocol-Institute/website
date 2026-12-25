# Protocol Institute Website — Build Log

A build log for protocol-institute.org — how the static site was built, what infrastructure decisions were made, and where things stand. Written for contributors curious about the process and for future maintainers.

---

## Session 1: Initial Site Build

*2026-04-26*

**Tracks:** static-site, content

- **Starting point:** The Protocol Institute had no web presence. The goal was a minimal, credible static HTML site at `protocol-institute.org` — not a CMS, not a framework, just well-structured HTML/CSS/JS that any contributor could read and edit without a build step.

- **Initial commit (2026-04-26):** `index.html` with landing page — hero section, initiative categories, footer nav. Substack newsletter link. The landing page uses a sticky nav that hides on interior pages (different scroll behavior needed for a longer landing vs short interior pages).

- **Nav alignment fix (2026-04-27):** Landing page nav position was misaligned with interior pages — the sticky behavior was scoping incorrectly. Fixed by separating the landing-page nav rule from the interior nav rule. The landing nav keeps all links visible (no collapse); interior nav hides on scroll down, reveals on scroll up.

- **README and CLAUDE.md (2026-05-05):** Added contributor onboarding docs. `README.md` is public-facing (for GitHub visitors). `CLAUDE.md` is LLM-facing — explains the owner/contributor workflow, links to `Code/CLAUDE.md` for environment and key management policy. A second personal file `claude-vgr.md` tracks VGR-specific context (fork policy, PR workflow) that does not belong in the org-visible CLAUDE.md.

- **Initiative categories (2026-05-05):** Added structured initiative listings to `index.html` — four categories: Research SIGs, Publications, Events, and Infrastructure. Added *Protocols for the Long Now* collaboration under Research. The category structure is loose enough to absorb new initiatives without redesign.

- **Mobile nav fix (2026-05-05):** The landing page nav was hiding on mobile when the viewport was narrow enough to trigger the interior-nav collapse logic. Fixed by scoping the hide-on-scroll behavior to a `.interior-page` class that is not present on the landing page.

---

## Session 2: Pages Build-Out and Cloudflare Migration

*2026-05-14*

**Tracks:** static-site, cloudflare-migration, content

- **Support Us page:** `support.html` — donor contact info and partner contact info. Intentionally minimal: no payment buttons yet (those come in Phase 1c of the CF roadmap, once Stripe Payment Links are wired up). The page establishes the URL and nav slot; content will be upgraded when the donation infrastructure is ready.

- **Team page:** `team.html` — bios and photo boxes for Venkat Rao (founder) and Timber Stinson-Schroff (co-editor/co-founder). Photo boxes are placeholder boxes (no photos yet) using CSS aspect-ratio to reserve space. Timber's location was corrected to Whitehorse, Yukon in a follow-up fix — had been set to Vancouver from an earlier draft.

- **Network page:** `network.html` — a draft directory of network participants, collaborators, and affiliated individuals. Marked as draft; the authoritative member directory will be built in Phase 2 (CF Workers + D1 + PIN auth). This page is a static placeholder that establishes the URL and nav structure.

- **C3PO initiative page:** `c3po.html` — describes C3PO as a Protocol Institute initiative; explains what it is (RAG research assistant), what corpus it covers, and how it will eventually be accessible. Added entry to `projects.html`. The page intentionally does not link to the C3PO Worker endpoint yet — that comes when the Worker is deployed in Phase 2 of the C3PO roadmap.

- **Cloudflare Pages migration branch (`feat/cloudflare-migration`):** Added `wrangler.toml` (no-build static config, `pages_build_output_dir = "."`) and `MIGRATION.md`. The site is pure static HTML — no build step, so CF Pages treats the repo root as the output directory. `_redirects` already in repo root; CF Pages reads it identically to Netlify. No code changes were needed for the migration itself.

- **Migration path — personal → PI account:** The CF Pages project was created under VGR's personal CF account (the only CF account currently active). `MIGRATION.md` now includes the explicit migration path: once a Protocol Institute CF org account is created, transfer the Pages project and the `protocol-institute.org` DNS zone to it. This is a future step — the site goes live on the personal account first.

- **Branch sync strategy:** `MIGRATION.md` documents the branch relationship: `feat/cloudflare-migration` is kept up to date with `main` via periodic merges (not rebases). CF Pages deploys only from `feat/cloudflare-migration` until the migration is verified — at that point the branch is merged to `main` and CF Pages is switched to track `main`.

- **Feature roadmap:** `ROADMAP.md` — five-phase plan for CF-powered features: Phase 0 (CF Pages migration), Phase 1 (quick wins: symposium page, events calendar, donation buttons), Phase 2 (member directory — D1 + KV + R2 + PIN email auth), Phase 3 (Stripe + ETH donations), Phase 4 (SIWE — Sign-In with Ethereum), Phase 5 (Protocol Symposium system). CF resources needed: D1, KV, R2, Resend, Stripe, and optionally Dynamic.xyz or Privy for wallet auth.

- **Open questions logged in ROADMAP.md:** Which CF account currently holds the `protocol-institute.org` DNS zone (Timber's personal account or a PI org account)? This blocks Phase 0. Resend vs Mailgun for PIN emails (Phase 2). Dynamic.xyz vs Privy vs DIY ethers.js for SIWE (Phase 4). Whether PI member data should live in a unified D1 database shared between .org and .io.

---

## Session 3: Devlog System, Session Rituals, and Org Admin Infrastructure

*2026-05-14 · 14:30–18:56 PT*

**Tracks:** operations

- **Devlog system:** Added `data/devlog.json` (source of truth), `devlog_session.py` (writes ISO timestamp to `/tmp/pi_website_devlog_session_start.txt`), and `devlog_render.py` (renders `DEVLOG.md` from JSON). Backfilled Sessions 1 and 2 from git history and status log. The JSON-first approach keeps the record machine-readable and consistent with the C3PO and Protocolized devlog pattern.

- **Session rituals (added to CLAUDE.md):** Startup: timestamp → `track.py status` → read status-vgr.md → check CF migration branch divergence → check GitHub Issues #1/#2 → summarize. Wrap-up: devlog entry + devlog_render.py → status-vgr.md → CLAUDE.md updates → verify HTML in browser → git commit/push → `track.py end` → fill log-{id}.json → expenses render → Claude memory.

- **PI admin repo reference:** CLAUDE.md updated to point to `../admin/keys.md` and `../admin/security.md` for key and security policy. When CF Workers are added (Phase 1+), all PI keys will be provisioned via `../.env.keys` and registered in `../admin/keys.md` — not in `Code/.env.keys`, which is personal scope only. The admin repo (`Protocol-Institute/admin`, private) holds the expense tracker, key registry, and security policy for all PI contributors.

---

## Session 4: Timber Headshot on Team Page

*2026-05-15*

**Tracks:** content

- **Timber headshot on /team:** Replaced the placeholder photo box in `team.html` with `assets/timber.jpg` (480×600 JPEG, ~67 KB). Source was a 4284×5712 portrait, cropped to 4:5 from the top to keep the face well-positioned and resized with Lanczos. The team page now shows two of four headshots — James Langdon and Tim Beiko remain placeholders.

---

## Session 5: Network, Consulting, Symposium, Nav Redesign, Landing Page Overhaul

*2026-05-19*

**Tracks:** static-site, content

- **Network page (`network.html`):** Built out from stub. Member data lives in `protocol-institute-network/partners.md` (Markdown source of truth); page copy in `protocol-institute-network/intro.md`. Single-column card grid, alphabetical order, variable-aspect-ratio logos rendered with `max-height: 56px; width: auto` to handle rectangular and square logos consistently. Contact prefix and links configurable per-member. Google Form link for directory applications. This establishes the pattern used for consulting and symposium: per-section folders with `intro.md` (copy) and a data file (member/directory/submissions), editable in Markdown with HTML synced on request.

- **Consulting page (`consulting.html`):** Individual consultant cards with headshot, name, expertise tags (dot-separated), and contact link (mailto or external). Data in `protocol-institute-consulting/directory.md`. Four entries: Benny, Fernandez, Rao, Stinson-Schroff (alphabetical by last name). Photos: placeholders for Benny and Fernandez; live photos for Rao (external URL) and Stinson-Schroff (`assets/timber.jpg`). No Role field — expertise only. Google Form for directory applications.

- **Protocol Symposium 2026 page (`symposium-2026.html`):** Announces the September 2026 symposium with CFP for 20-min presentations (200–400 word abstracts) and 60–90 min workshops (400–600 word proposals). Submission form placeholder pending Google Form URL. Empty accepted submissions index at bottom — will be populated as program is confirmed. Data in `protocol-symposium-2026/`.

- **Nav redesign:** Replaced the inline single-row nav with a two-row stacked layout — logo/brand on top row, nav links on the bottom row separated by a hairline border. Achieved entirely in CSS using `flex-wrap: wrap` + `flex-basis: 100%` on `.nav-links`, no HTML changes across the 12 pages. Left-justified links create room for additional nav items. Compacted whitespace between nav bottom border and page title by reducing `.page-header` padding.

- **Initiatives page restructure (`projects.html`):** Removed In-House / Sponsored / Collaboration section dividers (`h2.initiative-category`). Dropped the empty Sponsored section entirely. Merged all five initiatives into a single flat `ul.project-list`. Each item now carries both a status badge (`.project-status`) and a category tag (`.project-category`) as inline pills. Worldbuilding re-tagged from Active to In Development.

- **Landing page overhaul (`index.html`):** Replaced the bespoke `.landing-nav` (right-justified links, no logo, no mobile toggle) and `.landing-footer` (inline dot-separated paragraph) with the standard `.site-nav` header and `.site-footer` used on all interior pages. The landing page now has the logo in the nav, the mobile hamburger toggle, and the same footer nav structure as every other page. Removed all `.landing-nav` and `.landing-footer` CSS. Updated the landing blurb to: *The Protocol Institute is a research, education, media, and scene-making organization dedicated to advancing protocols and protocolization worldwide.* with a link to the About page.

- **Magazine nav link:** Added Magazine → `https://protocolized.io` (opens in new tab) to the primary nav on all 12 pages, positioned after Initiatives. One perl one-liner across all HTML files.

---

## Session 6: SIG Meeting Archive, Humboldt, C3PO Live

*2026-05-19*

**Tracks:** static-site, content

- **SIG meeting archive — 78 sessions:** Added individual HTML pages for all four SIGs (`sigfpt`, `mrg`, `sigpfb`, `protfisig`) with meeting summaries sourced from Discord transcripts via c3po. Each SIG got an index page listing all sessions and individual detail pages per meeting. A second pass (2026-05-20) recovered 10 additional sessions that had been missed. The c3po pipeline began running automatically after this, committing new session pages as meetings occur.

- **Humboldt project page and lab notebook (2026-05-20):** Added `humboldt/index.html` — describes Humboldt as an AI research agent investigating the New Nature using the c3po Pinecone index. Added `humboldt-notebook/index.html` — a running research log with dated entries. Added entry to initiatives listing. Title corrected from 'research agent' to 'Artificial Researcher' to match the AI team member framing. `/humboldt-notebook.html` redirect added to preserve any hash-anchor deep links.

- **C3PO updated to live/beta:** `projects.html` status badge changed from In Development to Live · Beta. `c3po.html` Status and Technical sections rewritten present-tense: RAG assistant over 12k+ vectors, MCP server integration, Claude Sonnet backend. Corpus size updated. Direct 'Open C3PO →' link added from the initiatives listing; 'Try it →' link at top of the c3po page. The page now accurately reflects the deployed tool rather than the original forward-looking description.

---

## Session 7: HTTPS Enforcement Fix, CF Branch Sync

*2026-05-26 · ~15:05–15:20 PT*

**Tracks:** cloudflare-migration, operations

- **iPad HTTPS enforcement fix:** Site was showing 'Site not found' on iPad (and likely other iOS clients). Root cause: GitHub Pages HTTPS enforcement was not enabled in the repository settings. The site was accessible over HTTP but iOS WebKit was refusing the non-HTTPS connection. Fixed by enabling 'Enforce HTTPS' in the GitHub Pages settings. CNAME record was also confirmed correct at this time.

- **Merged main → feat/cloudflare-migration:** 17 commits, 36 files. Clean merge with no conflicts — the CF migration branch had been diverging as content work accumulated on main. The branch is kept in sync periodically so the CF Pages deploy preview tracks current content.

---

## Session 8: Pitchdeck Scaffolding

*2026-05-28*

**Tracks:** static-site

- **Pitchdeck system (`pitchdeck/`):** Built an embeddable HTML presentation system for `support.html`. Slide types implemented: cover, big-point, section, bullets, numbered, quote, big-image, table, two-column. Features: keyboard nav (arrow keys, space), PDF export via print dialog, fullscreen toggle, semantic versioning with `archive/` subfolder. Deck content is inline in `deck.html` (no fetch required). A fetch-based approach was tried first but caused loading failures when the page was embedded in an iframe — fixed by embedding content directly. Added public-facing `README.md` and renamed the technical guide to `EDITING.md`.

- **New Nature deck v0.1.0:** 11-slide placeholder deck covering the Protocol Institute's New Nature research thesis. All slide types exercised. Images are SVG placeholders — real assets to replace later. The deck is live and embedded on `/support`. Version bump workflow (editing `deck.html`, archiving old version, updating `support.html` embed) is documented in `EDITING.md` but not yet tested end-to-end.

---

## Session 9: Major Site Restructure: Clean URLs, SIG Detail Pages, Programs Rename, Nav Refactor

*2026-05-28*

**Tracks:** static-site, content

- **Clean URLs:** All pages migrated from `pagename.html` to `pagename/index.html` — so `/about.html` becomes `/about`, etc. Every internal link across the site updated. This is the standard pattern for static sites on both Netlify and CF Pages and removes the `.html` extension from all URLs.

- **SIG session detail pages:** Each SIG session became its own page at `/sigs/{sig}/{YYYY-MM-DD}-{slug}/`. SIG index pages now list sessions with short abstracts and link out to detail pages (rather than displaying full summaries inline). URL naming convention and HTML structure documented in `sigs/CONVENTIONS.md`, which also serves as the spec for the c3po automated ingestion pipeline.

- **/projects → /programs rename:** The Initiatives listing was renamed — URL changed from `/projects` to `/programs`, nav label changed from 'Initiatives' to 'Programs', page title updated. The old `/projects` URL gets a 301 redirect via `_redirects`. The page content was restructured as program bundles with track lists: Protocolized (Substack, archive, YouTube, Books, Worldbuilding), AI Infrastructure (C3PO, Humboldt), SIGs, Long Now.

- **Nav refactored to shared JS injection:** All pages previously had the full `&lt;nav&gt;` HTML duplicated inline. Replaced with a single `NAV_HTML` constant in `main.js` injected into a `&lt;header id='site-header'&gt;&lt;/header&gt;` placeholder. Active link computed from `window.location.pathname` rather than hardcoded `class='active'` per page. Magazine nav link renamed from 'Magazine' to 'Protocolized'.

- **Team page overhaul:** Added photos for James Langdon, Tim Beiko, and Rafael Fernandez. Venkat's photo localized to `assets/beings/` rather than pulling from an external URL. C3PO and Humboldt added as full team members with titles 'Corpus Orchestrator' and 'Artificial Researcher' respectively. All profile photos consolidated into `assets/beings/`.

- **'New Nature' capitalization:** 'the new nature' (lowercase) replaced with 'New Nature' (title case) throughout the site — copy, headings, and alt text. Treated as a proper noun / named research area rather than a generic description.

---

## Session 10: Network and Consulting Updates, Symposium Form, Landing Banner

*2026-05-29*

**Tracks:** static-site, content, operations

- **Network and consulting updated from Google Form data:** Added ProSoDiAC Lab (Giovanni Merlino, University of Messina) with SVG logo to the PIN network page. Added Protopolis Lab (Helena Rong, NYU Shanghai) with website link. Updated Rafael Fernandez's consulting card with full expertise list and `rafael.fyi` contact link. Logos stored in `assets/network/`. Added `fetch_form_data.py` script for pulling current Google Sheets data and `SHEETS.md` documenting the update workflow and field mappings.

- **Symposium 2026 page updates:** Wired in the Google Form for abstract submissions. Added June 14 submission deadline to the body copy and the CTA box. Removed the boxed submission-type blurbs that were creating redundant structure. The page now has a clear single CTA.

- **Symposium banner on landing page:** Added a promotional banner for the 2026 symposium to `index.html`. Currently a CSS placeholder — final artwork from the commissioned artist is pending (brief: 1520×400px at 2× retina). The slot and CSS are in place; swapping in the real image requires one file replacement.

---

## Session 11: Member Directory Phase 2 — D1 Backend, PIN Auth, Admin Tools

*2026-05-30*

**Tracks:** member-directory, cloudflare-migration

- **D1-backed member directory:** Replaced static HTML on `/members`, `/team`, and `/consulting` with dynamic pages backed by Cloudflare D1 (`pi-members` database). `/api/members` serves a filtered public listing; `/api/members/me` returns authenticated user data. Members table holds profile fields, role flags (`is_team`, `is_consultant`, `is_public`, `is_admin`), 10 event tags, and consulting fields.

- **PIN email auth flow:** Email → Resend sends 6-digit PIN → verify → 24h session cookie. Implemented across `/api/auth/send-pin` and `/api/auth/verify-pin`. Works for both new applicants (proceeds to join form) and existing members (redirects to edit page). Resend API key and domain (`protocol-institute.org`) confirmed live.

- **Join form (`/members/join`):** 3-step flow: email → PIN verification → application form. Fields: name, bio, website, city, Discord handle, 10 qualifying event checkboxes, optional consulting listing (expertise, contact, portfolio), optional team listing (job title, role description), profile photo URL. Submitted to `/api/membership/request` as a pending request for admin review.

- **Profile edit page (`/members/edit`):** Session-gated edit form. Features: photo thumbnail preview, R2 upload from computer, editable event tag checkboxes, city and Discord handle fields. Admin users see a member selector dropdown (via `/api/admin/member-list`) and can toggle `is_team`, `team_title`, `is_consultant`, `is_public` for any member.

- **Admin review panel (`/admin/members`):** Displays pending membership requests. Each card shows all submitted fields including city, Discord handle, team fields, and photo URL. Approve/reject actions with optional admin notes and slug override. `is_admin` flag added to members table (migration 007); Venkat and Timber are admins.

---

## Session 12: Architecture Review, SoP Migration Pages, Domain Redirect Plan

*2026-05-30*

**Tracks:** cloudflare-migration, member-directory, static-site, content, operations

- **Member Login/Register topbar:** Added a site-wide 'Member Login / Register' link injected above the nav on every page via `main.js`. Styled as a small uppercase link in the upper right corner. The `/members/join` page copy updated to clarify it handles both cases — existing members are routed to their edit profile, new applicants complete the join form.

- **CF Zero Trust Access for `/admin/*`:** Configured Cloudflare Access (Zero Trust free tier) to gate the admin panel at the CDN layer — unauthenticated requests never reach the page. Policy: email allowlist (Venkat + Timber), one-time PIN to email. Zero application code changes required. The existing Bearer token auth remains as a second layer. Previously, the admin page was publicly visible and the only protection was a password field sending a key from JavaScript.

- **Tag consolidation and bug fix:** `VALID_TAGS` / `TAG_COLUMNS` was duplicated across three Worker function files and two HTML inline scripts, with a silent drift: `admin/members.js` was missing `tag_protocolized_writer` from `TAG_COLUMNS`, so approving a member who applied with that tag silently dropped it from their record. Fixed by creating `functions/_shared/tags.js` (ES module, imported by all Workers) and `js/tags.js` (global for HTML pages). Adding a new event tag now requires editing one file.

- **CSP cleanup:** Removed `cdn.jsdelivr.net` from the `script-src` directive in `_headers` — it was allowlisted but never loaded. Tightening the CSP reduces the attack surface for script injection.

- **SIG mailing list plan documented:** Designed a SIG-only opt-in mailing list system using Resend Audiences + D1 subscription prefs + CF Worker for broadcast. Single sending address: `sigs@protocol-institute.org` (not yet created). Four SIG lists (sigfpt, mrg, sigpfb, protfisig). New `is_sig_host` role. Members opt in via a new Lists tab in their profile. SIG hosts compose and send via a web UI (no inbound email alias for now). Plan documented in `status-vgr.md`. Implementation blocked pending Resend sender setup and Audience creation.

- **SoP migration — new pages:** Migrated content from `summerofprotocols.com` to this site. `/symposium-2025`: archive of the 2025 Protocol Symposium (Sept 12–19, theme *Accelerating Order*) — Foundations Workshop, Protocol School, Hackathons. `/programs/protocol-school`: stub for the biennial Protocol School program with 2025 edition details and full list of 11 teaching fellows. Added Protocol School entry to `/programs`. `/workshops`: Corporate Workshops offering — virtual seminar + in-person format, Venkat/Timber facilitator split by sector, contact updated to PI email. `/license`: CC+ License page documenting the SoP23 dual-licensing model (CC BY-NC 4.0 → CC BY 4.0 on Dec 13, 2026); linked from About page. `data/alumni.json`: 70 alumni from SoP23–25 saved locally as reference for future directory work.

- **summerofprotocols.com redirect plan:** Domain migrating to Cloudflare; will redirect different paths to `protocol-institute.org` (institutional pages) and `protocolized.io` (content/research). Catch-all goes to protocolized.io. Specific path rules documented in `../admin/sop-domain-migration.md` as an ordered CF Redirect Rules list. Protocolized CLAUDE.md updated to note the incoming catch-all traffic. Implementation ready to execute once DNS zone is in CF.

---

## Session 13: Events History System, CF Cleanup, File Consolidation, SoP Ingestion

*2026-06-01*

**Tracks:** static-site, content, operations

- **Events history system:** Built a database-driven events index at `/events/`. `data/events.json` is the canonical source of truth — fetched at runtime by the index page, which sorts and renders event cards via JS. Individual event detail pages are static HTML at `/events/{slug}/`. Initial set: 7 events covering 2023–2025. 'Events' added to main nav. Events index uses a `TYPE_LABELS` map for human-readable type badges; mobile layout switches to single-column below 580px.

- **SoP event ingestion — 3 additional events:** Added three pre-existing events sourced from summerofprotocols.com: Researcher Retreat, St. Edward State Park, Seattle (August 2023); Datus and Nusas Workshop, Singapore (March 26–29, 2024); Khlongs and Subaks Workshop, CMKL University, Bangkok (April 21–25, 2025). Events.json now covers 10 events. Healdsburg location updated to 'Edge Esmeralda, Healdsburg, CA' for both Healdsburg entries. `sop-migration.md` deleted after remaining items were ported to `status.md`.

- **CF migration cleanup:** Deleted `netlify.toml`, `MIGRATION.md`, and `feat/cloudflare-migration` branch (local + remote). All docs updated to reflect Cloudflare Pages as the live host. The migration branch had been 4,854 lines behind main — an obsolete early exploration with nothing to merge.

- **File consolidation:** Merged `claude-vgr.md` into `CLAUDE.md` and `status-vgr.md` into `status.md`. Both `-vgr` files deleted. The primary maintainer now owns both files directly; the split was an artifact of the earlier multi-contributor setup. `CLAUDE.md` updated with CF Pages deployment details, governance section, and session rituals referencing the consolidated files.

---

## Session 14: Symposium 2026 Banner, Event Merges, Asset Policy

*2026-06-01*

**Tracks:** static-site, content, operations

- **Symposium 2026 banner (`nn_banner6.png`):** Replaced the CSS text placeholder on the homepage with the commissioned artwork (1208×278px PNG, teal background, 'Protocol Symposium September 21–24, 2026 / Abstracts due June 14'). Image also added to the `/symposium-2026` page header. Symposium kicker and meta description updated with confirmed dates (Sep 21–24). The banner was initially committed to git but failed to load — root cause: all `/assets/*` requests are intercepted by `functions/assets/[[path]].js` and served from R2, not from the static file tree. Fixed by uploading to R2 via `wrangler r2 object put` and removing from git.

- **Protocol Symposium 2025 event merge:** Replaced the two separate events (Protocol Foundations Workshop 2025, Protocol School 2025) with a single Protocol Symposium 2025 entry covering the full Sep 12–19 week. New detail page at `/events/protocol-symposium-2025/` covers both components as subsections. Old URLs redirect to new via `_redirects`.

- **R2 asset policy formalised:** Binary assets (PNG, JPG, WEBP) are not committed to git — they live in R2 bucket `pi-assets` and are served at `/assets/*` via `functions/assets/[[path]].js`. This was already the de facto practice (all profile photos, logos, etc. are R2-only); `.gitignore` now enforces it for `assets/*.png` and subdirectories. `inbox/` is the local staging folder (also gitignored). Upload command and workflow documented in `CLAUDE.md`.

- **ROADMAP: member pre-population added as major backlog item:** Documents the plan to bulk-import a few hundred existing community members from the PI spreadsheet into D1. Key design: `claimed` flag, invite-first approach (mass-email via Resend to route people to pre-populated profiles), admin merge endpoint as fallback. Field mapping from spreadsheet to D1 is the main open prerequisite.

---

## Session 15: Banner Refresh, Date Fix, Events Thumbnails, Nav Restructure

*2026-06-01*

**Tracks:** static-site, content, operations

- Updated `nn_banner6.png` in R2 with a revised version of the artwork. Simultaneously corrected the symposium date from Sep 21–24 to Sep 21–25 across all four occurrences: meta description, visible kicker, and both `alt` attributes in `index.html` and `symposium-2026/index.html`.

- Added Protocol Symposium 2026 to `data/events.json` as the first entry (sorts to top by `date_start: 2026-09-21`). Added a `status: "upcoming"` field and updated `events/index.html` JS to render an amber 'Upcoming' badge for entries with that status. CSS for `.event-upcoming-badge` added to `style.css` using the site's existing draft-banner amber palette.

- Uploaded `nn_artbanner.png` to R2 and wired it as the Symposium 2026 events card thumbnail — the wide banner aspect ratio is inappropriate for the card layout, so a separate square-ish art image is used there. Uploaded `symposium24.webp` and `symposium25.webp` to R2 and wired into the 2024 and 2025 events entries respectively. All three wired via `image` field in `data/events.json`.

- Top nav reduced from 7 items to 4: Programs, Events, Protocolized, About. Contact, Members, and Support Us moved to the footer. Rather than editing ~100 individual HTML files, the footer is now injected globally from `main.js` via `document.querySelector('.site-footer').innerHTML = FOOTER_HTML` — the same pattern already used for the header. The footer's existing `.site-footer` element in every page serves as the injection target. Footer links: Team, Network, Consulting, Symposium, Contact, Members, Support Us.

---

## Session 16: URL Consolidation, Programs Restructure, New SIGs, Pitchdeck Fix

*2026-06-01*

**Tracks:** static-site, content, operations

- Removed two orphaned top-level directories (`symposium-2026/` and the empty `protocol-symposium-2026/`) and established `events/protocol-symposium-2026/index.html` as the single canonical page, matching the naming convention of the 2024 and 2025 editions. The page serves the active CFP and will be updated in-place to show the program after the June 14 submission deadline, then converted to a historical archive post-event. Redirects added to `_redirects` for both old URLs. Homepage banner link and footer Symposium link updated to the canonical path.

- Removed Protocol School from the Programs index — it is a component of the Symposium, not a standalone program, and its dedicated page at `/programs/protocol-school` remains. Added a Protocol Symposium entry linking all three editions (2024, 2025, 2026 upcoming) in a single item.

- Created `sigs/drg/index.html` (Distributed Robotics Group — onchain robotics protocols, led by Anuraj R. and Rafael Fernandez) and `sigs/sigpsy/index.html` (SIGPSY — Special Interest Group in Psychohistory, long-range historical modeling, led by Venkatesh Rao and Aneesh Sathe; links worldmachines.org). Both appear in the SIG index with an amber 'Coming Soon' badge (`status-draft` CSS class added). `sigs/CONVENTIONS.md` updated with `drg` and `sigpsy` slugs so c3po's ingestion pipeline knows where to write sessions when they begin.

- The pitchdeck was throwing 'Deck error — marked is not defined' because `deck.html` loaded the marked markdown parser from `cdn.jsdelivr.net`, which is blocked by the site's `Content-Security-Policy: script-src 'self'` header (set in `_headers`). Fixed by downloading marked v15 (~40kb) into `pitchdeck/marked.min.js` and updating the script tag to load from the same origin.

---

## Session 17: Jamverse, Whitespace Compaction, Nav Member Link

*2026-06-03*

**Tracks:** static-site, content

- The placeholder 'Worldbuilding (coming soon)' item in the Protocolized section of `programs/index.html` was replaced with a named entry: **Jamverse**, described as a near-future protocol fiction extended universe, linking to `jamverse.protocolized.io`. Still marked coming soon. A TODO comment in the HTML marks it for a description update in a week or two once copy is ready.

- A broad pass over `css/style.css` reduced vertical spacing throughout: `body line-height` 1.7→1.6; `p margin-bottom` 1.4rem→1rem globally; `.page-header` padding and margin roughly halved; `.site-footer margin-top` 6rem→3.5rem; `.project-item` padding 2.5rem→1.5rem; `.team-member` padding 3rem→2rem; event, member, network, consulting, and symposium section margins all reduced 30–50%. Landing page padding and logo margin also tightened. No structural changes — all visual.

- Previously the 'Member Login / Register' link lived in a separate `.site-topbar` div rendered above the `.site-nav`, adding a full extra row. Restructured so the link is now a `.nav-member-link` inside `.site-nav`, sitting on the same flex row as the logo/brand. Since `.nav-brand` has `flex: 1`, the member link naturally aligns right. The topbar div and its CSS rules were removed. On mobile the link is hidden (`display: none`) since the footer already has a Members link. Net effect: one fewer row of chrome at the top of every page.

- Four untracked files — `sigs/mrg.html`, `sigs/protfisig.html`, `sigs/sigfpt.html`, `sigs/sigpfb.html` — were old pre-clean-URL flat files that kept reappearing. Deleted. The canonical pages live at `sigs/mrg/index.html`, etc.

---

## Session 18: Challenges Page, Nav Dropdown, Symposium Fixes

*2026-06-08*

**Tracks:** static-site, member-directory, content

- New page at `/challenges` backed by a `challenges` D1 table (migrations 008 + 009). Each challenge has title, description (server-sanitized HTML with safe links), Fibonacci planning-poker difficulty with descriptive labels (Trivial → Whitehead advance), free-text *Posed By* field, and a *Communicated By* field auto-set to the submitting member. Two-track interest voting: anonymous votes deduped via `pi_chal_voted` cookie; member votes deduped in a `challenge_votes` join table. Raw anon and member counts stored separately for reweighted scoring. Challenge value formula: `seed + A×anon² + B×member²` (A=1, B=3), sorted by value descending. Admin-only seed adjustment via PATCH `/api/challenges/:id/seed`. Venkat and Timber set to `is_admin=1`.

- Add-challenge form is collapsed by default behind a teal *▶ Add a challenge* toggle; grayed out and inactive when not logged in. After submit, form is replaced by a confirmation box with *Add another →*. Each challenge card has `id="challenge-{id}"` permalink anchor with hash-scroll after async load. Orange-rust beta badge (`#D85A30`, matching C3PO) on page heading and nav item. Challenges added to top nav (between Events and Protocolized) and to Programs page. `challenges/PLAN.md` documents planned features: individual pages, annotations system, and ingestion/clustering/auto-tagging pipeline.

- The static *Member Login / Register* nav link is now session-aware. After page load, `/api/members/me` is fetched: if authenticated, the link is replaced with a dropdown toggle showing a person-silhouette icon and the member's name (▾). Dropdown contains *Edit profile* → `/members/edit` and *Log out*. Logout hits new endpoint `POST /api/auth/logout`, which deletes the session record from D1 and clears the `HttpOnly` `pi_session` cookie server-side, then reloads. Unauthenticated link now carries `?return=&lt;current_path&gt;` so the auth flow redirects back to the originating page after login (replaces the previous hardcoded redirect to `/members/edit`).

- SIGFPT index had two future-dated stub entries (June 12 and June 26, 2026) pre-created for agenda posting. New CSS class `.meeting-upcoming` adds an amber *Scheduled* badge next to the date and mutes the entry. `sigs/CONVENTIONS.md` updated to specify the correct handling pattern for c3po's ingestion pipeline: use `meeting-upcoming` class, placeholder summary, and re-ingest after the session occurs.

- Short presentations corrected to 25 min + 5 min Q&A (was 20 min). Workshop format updated to 4 Zoom sessions over 2 days, Sept 21–22 (was 60–90 min). Word counts and form-level details stripped — let the Google Form handle them. Special Sessions line added: contact link points to `/team#venkatesh-rao` (team cards already had `id` attributes). Link to Challenges page added above the submission CTA.

---

## Session 19: Membership approvals, welcome emails, DRG blurb

*2026-06-09*

**Tracks:** member-directory, content, operations

- Reviewed 8 pending `membership_requests` records directly via D1. Six were approved (Sean Stevenson, Patrick Atwater, Giovanni Merlino, Nai-Chi Cheng, Johann Richard, Will Abramson) and inserted into `members` via `wrangler d1 execute --remote` with correct schema — fixing a pre-existing bug in the admin API where `request_consultant` was used as a column name instead of `is_team`, and adding `city`, `discord_handle`, and `owner_email` fields that the old code omitted. Two applications (Alexandra Braslasu, Javier Chavez) were rejected: Braslasu explicitly stated no prior event or SIG participation; Chavez selected `tag_sig` only with no corroborating bio or notes evidence.

- Rewrote `functions/api/admin/members.js` to send emails on approval and rejection. On approve: generates a PIN with 72-hour TTL (vs. 15 min for standard login), stores hash in `auth_pins`, sends a welcome email via Resend with the code and a link to `/members/join`. On reject: sends the standard ineligibility notice referencing the join page. New `resend_welcome` action allows retroactively sending welcome emails to already-approved members without requiring a new application. Shares all Resend infrastructure with `send-pin.js` — no new service dependency. The 8 emails from this session are pending until `RESEND_API_KEY` and `WEBSITE_ADMIN_KEY` are retrieved from CF dashboard and saved locally.

- The intro paragraph on `/members/join` previously said only 'qualifying Protocol Institute events' — too vague to set expectations accurately. Replaced with an explicit list: Summer of Protocols cohorts, Protocol School, PI symposium events, active SIG participation, Protocol Kit recipients, Protocolized contributors. The qualifying events checkbox section now notes that applications are reviewed against actual participation records, to deter applicants who select boxes without qualifying.

- Discovered that `RESEND_API_KEY` and `WEBSITE_ADMIN_KEY`, both set as CF Pages secrets in May 2026, were never saved to `../.env.keys` per the PI security policy. This blocked programmatic email sending and required retrieval from the CF dashboard. A mandatory protocol callout was added to `CLAUDE.md` and a persistent memory entry recorded, specifying that any new CF secret must be saved locally and registered in `../admin/keys.md` before the task is considered complete.

- The Distributed Robotics Group description was updated on both the SIG index and the DRG detail page with the full two-paragraph third-person blurb supplied by the team: onchain robotics / decentralized coordination framing in paragraph 1; applied research group with equal protocol design and robot-building focus in paragraph 2. The DRG page also had a stale hardcoded nav with dead `.html` links from a pre-migration era — replaced with the standard `&lt;header id="site-header"&gt;` injection pattern and a `&lt;footer class="site-footer"&gt;` element populated by `main.js`.

---

## Session 20: Programs hierarchy, nav overhaul, SIG page fixes, c3po interface plan

*2026-06-12*

**Tracks:** static-site, content, operations

- Redesigned the Programs page around a formal 4-category taxonomy. Each program item now has a left-bordered `.program-body` section with typed sub-items labeled **Tracks**, **Projects**, or **Infrastructure**. Added a taxonomy intro line explaining the three sub-categories. Key structural changes: (1) *Research* program created, bundling SIGs (tracks), Challenges (infrastructure), and solo projects; (2) *AI Infrastructure* renamed *AI Ops*; C3PO and Humboldt reclassified as Infrastructure; (3) *Events* program replaces the standalone Protocol Symposium item, listing all 10 events from `data/events.json` as Projects; (4) *Collaborations* program added with Long Now as a Track; (5) Research SIGs listed individually with descriptions rather than via the /sigs index. All items now have phrase-length descriptions and link to internal detail pages — no direct external links at program-page level.

- Five new stub detail pages created: `/worldmachines`, `/jamverse`, `/protocolized-dev`, `/longnow`, `/humboldt`. Each has a short description and a link to the external site with an `.external-badge` label. This enforces the pattern that all items on the Programs page link internally; external destinations are one click deeper. The `.external-badge` CSS class was added to `style.css`. protocolized.dev description: "AI adoption protocols for orgs".

- Main nav links updated in `js/main.js`: removed *Projects* (was a dead URL) and *Events*; added *SIGs* (links to /sigs) and *Calendar* (links to /calendar stub); moved *About* from main nav to footer as first footer link. Calendar stub page created at `/calendar/index.html` with draft banner.

- The landing page (`index.html`) previously used a special `.landing-wrapper` / `.landing-center` fullscreen layout with an animated SVG logo. Replaced with the standard `.interior-wrapper` / `.interior-main` / `.container` structure used by all other pages — injected nav, injected footer, 760px container, `page-header` h1. The animated logo is no longer used anywhere on the site.

- The c3po ingestion script was generating full HTML pages including a hardcoded stale nav (still referencing `/projects.html` and `Initiatives`), causing the DRG and other SIG pages to revert on every ingest run. Three fixes: (1) `nav_html()` and `footer_html()` now emit the empty injection placeholders (`&lt;header id="site-header"&gt;`, `&lt;footer class="site-footer"&gt;`) rather than hardcoded markup; (2) generator no longer writes legacy `sigs/{slug}.html` flat files — only `sigs/{slug}/index.html`; (3) DRG `SIG_INFO` entry updated with correct two-paragraph description using a new `description_extra` field rendered as a second `&lt;p&gt;`. The two tracked legacy flat files (`sigs/drg.html`, `sigs/sigpsy.html`) were removed from git. All six SIG `index.html` pages were regenerated clean.

- Authored `plans/website-interface.md` in the c3po repo documenting the approved division of labor: c3po's output boundary is JSON (never HTML); the website owns all rendering. The plan specifies the handoff location (`website/data/sigs/meetings/`), JSON schema, what changes in each repo, and how the pattern extends to future content areas (cogergo writeups, event summaries). The c3po `CLAUDE.md` now prominently references this plan with a one-line rule: c3po writes JSON only. `generate_sig_pages.py` is marked as pending refactor per the plan.

---

## Session 21: Calendar, SIG schedule sync, symposium improvements, banner carousel

*2026-06-13*

**Tracks:** static-site, content, operations

- Three additions to `/events/protocol-symposium-2026/index.html`: (1) new paragraph naming the *New Nature* theme with link to the Protocolized essay, and a pointer to the Challenges page for submission ideas; (2) the June 14 deadline text made bold and red (`style="color:#c0392b"`) in both the opener and the CTA box; (3) a live countdown ticker in the CTA box, updated every minute, expiring at `2026-06-15T07:00:00Z` (midnight PDT). The duplicate challenges reference in the Call for Submissions section was removed.

- Two changes to `index.html`: (1) the hardcoded symposium banner replaced with a `&lt;div id="banner-carousel"&gt;` populated at load time by an inline script that fetches `/carousel/banners.md`, parses a Markdown table of `file | weight | link | alt` rows, picks a banner by weighted random, and injects the image. Adding a new banner requires uploading to R2 and adding a row to `carousel/banners.md` — no code changes. Currently one banner. (2) "Learn more on our About page" link removed; replaced with an "Explore PI's activities" bullet list (Challenges, SIGs, Protocolized, Discord) below the banner.

- Built `/calendar/index.html` from its Coming Soon stub. The page shows a merged Google Calendar iframe in AGENDA mode displaying both the PI Community Calendar (`sigs@protocol-institute.org`, orange `#C17F24`) and the PI Institute Calendar (curated events, teal `#2A6B6B`). Above the iframe: two inline bullet items with colored dots, calendar names, and Subscribe links; a note explaining how to add events to the community calendar (invite `sigs@protocol-institute.org`, make a Discord event, contact Timber). The `_headers` CSP was missing `https://calendar.google.com` in `frame-src`, causing the iframe to be blocked — fixed by adding it.

- Three-layer system for keeping SIG meeting times accurate: **sync_sig_meetings.py** fetches the SIGs iCal feed (`sigs@protocol-institute.org/public/basic.ics`), parses VEVENT blocks and RRULEs (using `zoneinfo` for UTC conversion), and writes `data/sig-meetings.json` with per-SIG anchor date, interval, day, and UTC time. MRG is not yet on the calendar and is manually set. **Client-side JS** in `main.js` fetches the JSON on any page containing `[data-sig]` elements, computes the next meeting date by advancing from anchor, formats the schedule string including browser-local time (via `toLocaleTimeString()` — detects day-shift for UTC+12 etc.), and writes it as innerHTML. The "Next meeting on DATE" phrase is wrapped in `&lt;strong&gt;`. **HTML**: all six SIG index pages and individual SIG pages updated — `.sig-meta` now contains only the leader names; a new `&lt;p class="sig-schedule" data-sig="SLUG"&gt;` element is populated by JS. CSS: `.sig-schedule` styled as a tinted teal box (`#F0F5F3` background, `#BFCFCC` border) to make next-meeting prominent.

- Organizer names in `.sig-meta` on both the SIG index and all individual SIG pages are now hyperlinked where a profile exists: Venkatesh Rao links to `/team#venkatesh-rao` (public); Rafael Fernandez and Sachin Benny link to `/members#rafael-fernandez` and `/members#sachin-benny` respectively (PIN-gated). The remaining organizers (Patrick Nast, Kei Kreutler, Spencer Nitkey, Anuraj R., Aneesh Sathe) have no link until they are onboarded. Member cards in `members/index.html` were given `id="${m.slug}"` so hash links resolve correctly.

---

## Session 22: SIG DST fix, Programs tabs, site-wide links, member onboarding

*2026-06-14*

**Tracks:** static-site, member-directory, operations

- The prior approach stored a single `time_utc` string derived from the iCal DTSTART anchor. For meetings specified in a local timezone (e.g. 10am Pacific), this UTC time was correct for the anchor date's DST state but wrong for future occurrences across DST boundaries — a November meeting would display one hour off.Fix: `sync_sig_meetings.py` now steps the RRULE forward as a naive datetime in the source timezone, converts each occurrence to UTC individually (so DST is applied per-date), and stores 30 pre-expanded ISO 8601 timestamps per SIG in `data/sig-meetings.json`. `main.js` is reduced to a list lookup: find the first entry &ge; now, extract UTC time from the Date object directly, call `toLocaleTimeString()` for browser-local time. MRG (not yet on the SIGs calendar) handled via `MANUAL_SIGS` dict in the script.

- Added a two-tab system to `programs/index.html`. The Hierarchical View is the existing program-by-program layout unchanged. The Flattened View is generated lazily on first click by `buildFlatList()`, which walks the Hierarchical View DOM — every `.category-items li` across all programs and category groups — and renders a flat list with program name (`project-status` badge) and category type (`project-category` badge) as tags. Tab state is mirrored to the URL via `history.replaceState` using `?view=flattened`. `/projects` and `/projects/` redirect 301 to `/programs?view=flattened`. Verified isomorphism: 28 leaf items in both views.

- Two sources of nav jump identified. (1) The authenticated member dropdown replaces an `&lt;a class="nav-member-link"&gt;` with a `&lt;button class="nav-member-toggle nav-member-link"&gt;`. The button carried browser-default padding/border not reset by the shared class, making it slightly larger than the link it replaced and causing a layout shift on every authenticated page load. Fix: `.nav-member-toggle { background: none; border: none; padding: 0; }`. (2) The Challenges beta badge had `line-height: 1.5`, creating a taller box than necessary. Reduced to `line-height: 1`.

- Global `a {}` updated to show teal underline at rest with 30% opacity (`text-decoration-color: rgba(42,107,107,0.3)`) and full opacity on hover, with `text-underline-offset: 0.12em`. All existing nav exclusions (`.nav-links a`, `.footer-nav a`, `.nav-brand`, `.nav-member-link`, `.project-name-link`) already had class-level `text-decoration: none` overrides that win over the element selector — no changes needed to those. Added `text-decoration: none` to `.form-btn` (the one button-styled `&lt;a&gt;` that lacked it). Removed redundant `color: inherit; text-decoration: none` from `.member-name a`.

- Added `404.html` at repo root. Cloudflare Pages serves this automatically for unmatched routes. Standard interior-wrapper layout with injected nav/footer, terse two-line message, and a small `.error-nav` return link set to the main site sections.

- Root cause analysis: the approval Worker sometimes terminated between the `INSERT INTO members` and `sendWelcomeEmail()` calls (CF Worker transient error / cold start), leaving members approved but without a welcome email. Previously undetectable.Fix: D1 migration 013 adds `welcome_sent INTEGER DEFAULT 0` to `members`. The last line of `sendWelcomeEmail()` sets it to 1 — only reachable if both the auth_pins write and the Resend call succeeded. The `resend_welcome` action also sets it.`check_members.py` is the session startup ritual: queries pending `membership_requests` and categorises them as APPROVE (any strong qualifying tag: SIG, SoP cohort, workshop) or REVIEW (weaker tags only); checks `members WHERE welcome_sent = 0` and prints `--resend` commands; prints a summary. Run: `python3 check_members.py`.Also resolved: initial query checked `members WHERE is_public = 0` rather than `membership_requests WHERE status = 'pending'` — the two tables are distinct (requests live in membership_requests until approved). Fixed the query approach and documented in the script.

- 10 pending applications approved in bulk via the admin panel. 3 of 10 (Afeez, Anuraj, Randy) had no welcome email sent due to the Worker failure mode above — resent via the admin API. Founding members (Timber, Tim, James, Sachin, Rafael) were manually inserted before the email system existed and had never received welcome emails — sent with a custom delayed-welcome template explaining the reason. James Langdon's email corrected from `james@protocol-institute.org` (bounced) to `james@protocolized.io`; orphaned auth_pins entry for old address cleaned up. Aneesh Sathe's slug corrected from `mail` (derived from email prefix) to `aneesh-sathe`. Note: Resend API calls from local Python urllib are blocked by Cloudflare bot detection on resend.com — use subprocess + curl instead.

- Join page: intro split into two paragraphs; eligibility paragraph gains closing sentence linking to the Members page. Added bold spam-guidance paragraph (PIN instant, approval days-to-a-week, sender address, check spam, mark not-spam) followed by an unbolded Discord #bugs-and-tests fallback. Email hint under input simplified to 'We'll send you a 6-digit code to log on.'Welcome email template: 'Welcome!' added to first paragraph; new paragraph before sign-off mentions Challenges as a members-only feature and asks recipients to mark not-spam if it landed there.

---

## Session 23: Member tier system, CRM auto-approve, symposium voting

*2026-06-14*

**Tracks:** static-site, member-directory, operations

- Replaced the flat `is_team`/`is_consultant` flag model with a three-tier hierarchy: **team**, **community_lead**, **member**. New columns `tier TEXT DEFAULT 'member'` and `community_lead_title TEXT` added to `members`. All `is_team=1` records backfilled to `tier='team'`. Aneesh Sathe corrected from team to `community_lead / SIG Host`; Patrick Nast, Rafael Fernandez, Sachin Benny, Anuraj R. also promoted to community_lead. `is_team` and `is_consultant` flags retained for backward compatibility but `tier` is now the authoritative classification.Team badge: white on filled teal. SIG Host badge: white on deep crimson (#8A1F2E). Members page filters: All / Team / Community Leads / Consultants / event tags. /team and /consulting deleted and redirected (301) to /members?filter=team and /members?filter=consultant. Filter blurbs show contextual descriptions per filter. URL param `?filter=X` is bookmarkable.

- Team and Consultant filtered views render styled card boxes (border, background, padding) with 96px profile photos. All member photos previously stored as external URLs (aneesh, anuraj, kaliya, amber) were downloaded and uploaded to R2 as `beings/slug.ext`, then `photo_r2_key` updated in D1. All photos now served via the R2 proxy — no external image dependencies remain. Consultants without photos are silently excluded from the consultant card view; Afeez Oladimeji remains excluded until he adds a photo. Consultant cards show expertise chips and contact/portfolio links. Members page is alphabetically sorted (name ASC) across all views.

- 165 CRM contacts (email + affiliation string) imported into new `crm_contacts` table. On every join form submission, `/api/membership/request` queries `crm_contacts` for the email; if matched, the member record is created immediately (CRM affiliation tags merged with form tags), the request is marked approved, and a welcome email is sent — bypassing the admin queue entirely. Falls back gracefully to pending review if the CRM check errors.Affiliation → tag mapping: SoP23/24/25, 2025 Protocol School, 2025 Foundations Workshop (→ tag_symposium_25), Protocolized Writer, Guest Speaker (→ tag_guest_speaker). Two new event tags added to `members`, `membership_requests`, join form, and members filter bar.Shared modules extracted: `functions/_shared/welcome.js` (PIN generation, Resend call, welcome_sent flag update) and `functions/_shared/session.js` (pi_session cookie validator). Previously duplicated inline in multiple handlers.check_members.py: new section 0 exports members, membership_requests, and crm_contacts to `backups/pi-members-YYYY-MM-DD.json` on every startup run. Directory gitignored.

- Admin panel at `/admin/members` gained a second tab: **Member Directory**. Loads all members via `GET /api/admin/members?view=all` (ADMIN_KEY gated). Each row is click-to-expand, opening an inline edit form with all profile fields (name, bio, website, city, discord, photo_r2_key), role fields (tier, community_lead_title, team_title), flag checkboxes (is_consultant, is_public, is_admin, welcome_sent), and all event tag checkboxes. Save calls new `PATCH /api/admin/members` endpoint which builds a whitelisted `UPDATE members SET … WHERE email = ?`. The approval tab is unchanged.

- New page at `/events/protocol-symposium-2026/submissions/` (currently gated to `is_admin=1`; opens to all members when voting launches). 36 proposals imported from the call-for-abstracts CSV: 27 talks + 3 workshops shortlisted; Ashton Keys (5 submissions) and Varun Adibhatla (1) not shortlisted. Missing titles for early submissions extracted from abstract text or set manually (Nathan Schneider: "Virtues for a Protocol Society").Voting model: each member gets a budget of 30 votes (50 for team). Allocating *n* votes to a proposal contributes *tier_weight × √n* to its aggregate score (team=3×, community_lead=2×, member=1×). Scores computed in SQL via a single correlated GROUP BY with SQRT(). Budget bar shows votes remaining, Total Effective Weight (Σ√n across all allocations), and ratio of votes cast. Voting closes June 30 UTC — the API rejects saves after the deadline and the UI disables inputs.Three workshop detail pages generated statically from D1 data, each with full abstract, organizer bios, audience, takeaways, and activities. All pages share the same is_admin session gate.Comment system (migration 017): any logged-in member can post comments on any shortlisted proposal. `symposium_comments` table stores member_email, member_name, body. Comments are loaded on-demand per card; count badge updates after posting. Intended for suggestions to speakers/organizers.

- All six SIG index pages updated: organizer names in `.sig-meta` now link to `/members#slug` for members in the directory. Kei Kreutler (MRG) and Spencer Nitkey (ProtFiSIG) still not linked — not yet in the member directory.New stub page `/consulting/policies/` documenting consulting network eligibility, conduct standards, and removal policy. Linked from the consultant checkbox note on the join form.

---

## Session 24: Symposium 2026: Submissions Pipeline, Special Sessions, Inline Editing

*2026-06-15*

**Tracks:** static-site, member-directory, content

- Submission deadline (June 14) passed. Symposium page updated: call-for-submissions section replaced with post-deadline blurb, countdown ticker removed, form link removed. Two new banner images (newnature_dates_1333x1000 and newnature_dates_1000x1000) resized to WebP via Pillow (1440×1080 at 500KB for banners, 400×400 at 66KB for events index thumbnail) and uploaded to R2 as `nn_dates_banner.webp` and `nn_dates_square.webp`. Carousel config and events.json updated. The old `nn_banner6.png` had the deadline text baked in — new images are date-only.

- Final Google Form export (57 rows) processed via Python/openpyxl: Ayse Demir duplicate removed (same abstract, two email addresses 1 min apart — kept outlook.com); titles manually extracted for 6 early submissions where the Title of talk column was blank (submitted before the field was added to the form); track names normalised (SIGP4B→SIGPfB, SIGFIC→ProtFiSIG, etc.). 55 proposals inserted into `symposium_proposals` via `db/seed_proposals.sql`. 47-address email list exported to inbox for personal outreach. Varun Adibhatla and Ashton Keys' proposals pre-marked `is_shortlisted=0` (preserved from prior session).Migration 018 added `session TEXT DEFAULT 'General'` to symposium_proposals. Migration 019 added `type='interactive'` to the CHECK constraint via table recreation (positional SELECT * column-order bug hit; fixed with UPDATE swap). Migration 020 created `symposium_sessions` table (slug, name, owner_email, date, start_time, end_time, description, agenda).

- Four special sessions defined: Memory (MRG-track talks), Protocol Fiction (Spencer Nitkey entry, split — see below), Psychohistory (Aneesh Sathe, Sean Stevenson, Florian Lohse), Southeast Asia (Samuel Chua as owner). Each has a page at `/events/protocol-symposium-2026/sessions/{slug}/` fetching session metadata and proposals from D1 in parallel. GET/PATCH `/api/symposium/sessions/:slug` handles metadata; session owners and admins see an 'Edit session details' form for description and agenda (date/time fields hidden — to be added via backend later). Draft banner auto-hides when description and agenda are both filled.Session colors applied to proposal cards: Memory #EBF2FF, Protocol Fiction #F5EEFF, Psychohistory #FEF9EC, Southeast Asia #E8F5EE. Double-class specificity in style.css beats inline .proposal-card rules. Submissions index gains a Session filter dropdown and alphabetical sort by first name.

- Spencer Nitkey's original submission was a special session proposal disguising 3 separate items within the abstract paragraphs. Split into: (1) *Myth-Making in New Nature* — talk by Liz Maher (lizmaherland@gmail.com), (2) *Story-Shaping in New Nature* — talk by Spencer Nitkey, (3) *Creating New Genres for New Nature* — interactive component by Spencer + Sachin Benny. Migration 019 added 'interactive' as a valid type via table recreation. All three tagged session='Protocol Fiction', is_shortlisted=1. Original ID 31 deleted.

- PATCH `/api/symposium/proposals/:id`: owners (speaker_email/organizer_email match) can update title and abstract; admins can update all 19 fields. GET on same endpoint returns full row (admin only) for form pre-fill.On session pages and submissions index: proposal owners see a red 'You own this item — edit details' button that reveals an inline title+abstract form. Admins see the same button as a link to `/events/protocol-symposium-2026/submissions/edit-proposal.html?id=N` — the admin proposals form in edit mode, which pre-fills all fields and PATCHes on submit. Form was moved from `/admin/proposals.html` to this path to avoid requiring Cloudflare Zero Trust authentication in addition to the site's own is_admin check.

- Welcome email previously sent a PIN, but navigating to the login page to enter it would first trigger a new-PIN request on step 1, invalidating the welcome-email PIN. Fixed by removing the PIN from welcome.js entirely — the email now just says 'approved, go to /members/join and request a code.'Pre-approval gate: `send-pin.js` (join flow) now checks `membership_requests` before issuing a PIN. If the email has a pending application and no members row, returns 400 with 'Your application is being reviewed' — the user sees this inline on step 1 and never reaches the PIN entry step.

- Samuel Chua (samuelthechua@gmail.com) added directly to `members` table (tier=member, welcome_sent=1, pre-approved). Stub talk proposal 'Seapunk Worlds' created with abstract 'An overview talk about protocols research and exploration in Southeast Asia', session=Southeast Asia, is_shortlisted=1. Samuel set as owner_email on the southeast-asia symposium_sessions row, giving him the red edit button for both the session metadata and his own talk.

- A duplicate member account was created with email vgururao@gmail.com (slug 'vgururao') while trying to associate Venkat's personal email with the Humboldt AI agent profile. Resolved: duplicate member record and its active auth_pin session deleted; existing Humboldt profile (humboldt@protocol-institute.org) updated to owner_email=vgururao@gmail.com; Humboldt's proposal speaker_email left as vgururao@gmail.com (manageable via admin account's is_admin flag until humboldt@protocol-institute.org is set up as a full member).

- Added `VOTE_START = 2026-06-18T07:00:00Z` (midnight PDT Wednesday) alongside the existing `VOTE_DEADLINE`. `votingOpen` now requires both conditions; a new `votingPending` flag drives button text ('Voting not yet open') and the budget-bar sub-label ('Voting opens Wednesday, June 18.'). All proposal cards and the full UI display normally; only the vote inputs and Save button are disabled.

---

## Session 25: Pre-invite hardening, voting window, Draft Agenda, proposal cleanup

*2026-06-15*

**Tracks:** member-directory, static-site

- 49 symposium proposer emails inserted into `crm_contacts` with affiliation '2026 Symposium', excluding Ashton Keys. Anika Meier (co-organizer) added separately. D1 migration 021 adds `tag_symposium_26` column to `members` and `membership_requests`. `EVENT_TAGS`, `CRM_TAG_MAP`, `js/tags.js`, and the join form checkbox were all updated. Proposers who sign up at /members/join will be auto-approved and tagged.

- Four bugs found in audit and fixed before inviting proposers: (1) `proposals/[id].js` owner check was case-sensitive — server used raw DB email, client lowercased; affected Sean Stevenson, Kei Kreutler, Kaliya Young, Florian Lohse. Fixed with `LOWER(TRIM())` on comparison. (2) Patrick Atwater's email stored with trailing space in DB — normalized. (3) Vote budget was 30/50 (member/team split); changed to flat 50 for everyone, tier multiplier (1×/2×/3×) is the only differentiation. (4) Non-authenticated visitors saw 'Voting not yet open' gate message — now shows a login link instead.

- Voting window changed to June 17, 7 AM PDT → June 20, 7 AM PDT (72 hours). VOTE_START/DEADLINE updated in `votes.js` (server-side enforcement) and `submissions/index.html` (client-side display). 'Accepted Submissions' page retitled 'Draft Agenda' (title, h1, meta). Countdown boxes added: a prominent yellow-background box on the main symposium page (shows time-to-open, time-to-close with 'Vote now' link, or 'Voting closed'), and a smaller inline bar on the Draft Agenda page. Both refresh every 30s.

- Main symposium page restructured: removed theme blurb and subheadings; lead text is now just the submissions-closed paragraph. Banner image reduced to 380px (half content width), centered. Countdown box moved to top, image to middle, blurb to bottom. Box background changed from teal-tinted white to light yellow (#FFF8E7) for better contrast; 'View draft agenda' CTA always inside the box.

- Added `timeZoneName: 'short'` to the `toLocaleTimeString` call in `main.js`. SIG pages now show e.g. '17:00 WEST your local time' instead of '17:00 your local time', allowing users to self-diagnose timezone mismatches. Prompted by a Portugal (WEST) user reporting 1-hour offset — root cause was likely OS timezone set to WET instead of WEST, not a code bug.

- Three talks moved from Memory special session back to General: Venkatesh Rao ('Artisanal Bots'), Stanislav Lvovsky ('Provenance Against Fluency'), Daniel Schmidt ('Don't Cross the Lines'). Memory session now has 5 real proposals. Six proposals deleted entirely: 5 from Ashton Keys (all tracks) and 1 from Varun Adibhatla. 55 proposals remain, all shortlisted.

---

## Session 26: Workshop pages live from D1; admin email editing; session audit

*2026-06-15*

**Tracks:** member-directory, static-site

- Two workshop detail pages were missing entirely (proposals 75 — Beyond the Artwork, and 79 — Protocolize Your Book), causing 404s on their submission links. Both were created. Separately, all 5 workshop pages had two compounding bugs: (1) the auth gate checked `is_admin` rather than any authenticated member, blocking logged-in non-admin proposers; (2) pages were static HTML generated once from D1, so owner edits via the inline editor on the submissions page were never reflected. Fixed both: gate now checks `data.member` only, and all 5 pages were rewritten to fetch `/api/symposium/proposals/:id` on every load and render dynamically. A lightweight `renderText()` function handles `**bold**` and `- bullet` markdown in the raw proposal data. The proposals GET endpoint was relaxed from admin-only to any authenticated member to support this.

- Email was the `TEXT PRIMARY KEY` in the `members` schema and was used as the PATCH lookup key in both the admin UI and API, making it impossible to edit. Switched the admin member editor to use `slug` (UNIQUE NOT NULL, stable) as the lookup key throughout: frontend keyed on `data-slug`, API changed to `WHERE slug = ?`, and `email` added to `EDITABLE_FIELDS`. Email input added to the edit form. Separately, the member Edit Profile page now shows email as a read-only field with a note directing members to contact an admin to change it.

- Audited all 4 special session pages (Memory, Protocol Fiction, Psychohistory, Southeast Asia) and the submissions index for correct member gating, owner edit wiring, and live edit reflection. All were correct except the Memory session: its `startSessionEdit()` function referenced `meta-date`, `meta-start`, `meta-end`, `edit-date`, `edit-start`, `edit-end` — DOM elements that were removed in an earlier refactor. Clicking the edit button threw a TypeError silently. Removed the three stale lines; the other 3 session pages already had the corrected version.

- James Langdon's member record email was updated directly in D1 from `james@protocolized.io` to `editor@protocolized.io`. He subsequently signed up via the join form with `editor@protocolized.io` and the request was approved via the admin panel. The approval's `INSERT OR IGNORE INTO members` correctly detected the existing record and skipped insertion, preserving his team-level member record. Resend API key is stored but is send-only restricted; bounce status for the old `james@` welcome email must be checked in the Resend dashboard.

---

## Session 27: Login flow overhaul: pending state, mobile nav, touch targets

*2026-06-15*

**Tracks:** member-directory, static-site

- The `humboldt` member record's email was `humboldt@protocol-institute.org` (a non-existent address). Logging in as `vgururao@gmail.com` (the owner email) caused `/api/members/me` to return 404, dropping the user into the apply form. D1 was updated directly: `UPDATE members SET email = 'vgururao@gmail.com', owner_email = NULL WHERE slug = 'humboldt'`. A stale `membership_requests` row created when Venkat went through the apply flow to diagnose the bug was also deleted. `humboldt@protocol-institute.org` has never existed; when it is created it can be set as the email again.

- The pending check in `request.js` filtered on `status = 'pending'` only. If a user submitted, was auto-approved (changing status to 'approved'), then submitted again, the check passed, the second `INSERT INTO membership_requests` hit a PRIMARY KEY conflict, the Worker crashed, and CF returned a 500 HTML page. `res.json()` on that HTML threw 'Unexpected token &lt;' as the visible error. Fixed: the check now queries for any existing row (any status) and returns a status-specific JSON 409 message. Also wrapped `res.json()` in try/catch in the join page so a future Worker crash shows 'Server error. Please try again.' instead of a raw parse exception.

- `/api/members/me` previously returned 404 for any email with a valid session but no member row. It now checks `membership_requests` first: if a pending row exists, it returns `{ pending: true, email }` with status 200. 404 is reserved for emails with no member record and no pending application. This is the pivot that makes all the pending-state UI work without extra API endpoints.

- Major rewrite of the join page logic. (1) On page load, checks for an existing session: approved member → redirect, pending → skip to pending state, no session → show step 1 as before. (2) After PIN verify, the same three-way dispatch replaces the old binary check. (3) After apply submit: `auto_approved: true` → 'Your email was on the pre-approved list…' welcome state with member directory link; pending → pending state (same UI as the returning-visitor case). (4) Pending state: grey box with email address and Log out button — no apply form shown. (5) Log out button in pending state uses the same `doLogout` helper as the nav.

- The Edit Profile page previously contained a full Email → Verify → Edit wizard, duplicating the join page's auth logic. This was confusing for existing members who were not logged in (they saw a login wizard inside what should be a profile editor). Removed steps 1 and 2 entirely. The page now shows only the edit form. On load it calls `/api/members/me`: if the response is not a full member record (unauthenticated, pending, or 404), it immediately redirects to `/members/join?return=/members/edit`. The nav's Edit Profile link only appears for approved members, so pending users are never pointed here.

- Nav session check updated to handle three states: (1) approved member — name + dropdown with Edit Profile and Log out (unchanged); (2) pending — 'Pending Approval' label + Log out only, no Edit Profile; (3) not authenticated — login link (unchanged). On mobile (≤768px), the desktop auth element was `display:none` with nothing replacing it — logged-out users had no login link and logged-in users had no profile menu. Fixed by adding a `nav-mobile-auth` list item as the last item in the hamburger menu, separated by a border, populated with the same three states. A shared `doLogout` helper is used by both desktop and mobile logout buttons. All `/members/join` anchors without a `return=` param are now updated with `?return=&lt;current-path&gt;` in a single `querySelectorAll` pass, covering both the nav link and all in-page gate links.

- On mobile (17px base font), form elements were below the 44px touch-target minimum. Buttons: `padding: 0.7em → 0.9em` vertical (~39px → ~45px). Inputs: `padding: 0.6rem → 0.75rem` vertical and `font-size: 0.95rem → 1rem` (~40px → ~45px; also prevents iOS auto-zoom which triggers below 16px effective font size). Checkboxes: box size 15px → 20px with 0.3rem row padding on the label. All overrides applied in a `@media (max-width: 768px)` block to leave desktop layout unchanged.

- Added `docs/authentication.md` documenting the full auth system: member states, the join/apply/edit flows, D1 table schemas, API endpoint reference, nav behaviour per state, mobile behaviour, security notes, and a section of known limitations and future improvements (rate limiting on send-pin, session revocation on email change, no active-session list, fixed TTL, CSRF).

- Two gaps in the edit profile page. (1) The photo upload section was shown to all members even though regular member photos appear nowhere on the site. Fixed: `photo-field-group` now starts hidden and is revealed only when `is_team || is_consultant` (or always for admins). (2) Regular members had no self-service path to the consulting directory. Fixed: a 'List me in the PI Consulting Network' checkbox appears for non-consultant members; checking it expands the consulting fields and photo section; on Save, `is_consultant = 1` is written and the opt-in toggle collapses. `is_consultant` moved to `SELF_EDITABLE` in `update.js` — consistent with the stated 'approved by default' policy. Admins retain override via `ADMIN_EDITABLE`. After save, UI updates in-place without a reload.

- D1 update: `is_team = 1`, `tier = 'team'`, `team_title = 'Book Editor'`, `photo_r2_key = 'jennadixon.webp'`. Photo uploaded from inbox to R2 bucket `pi-assets` as `jennadixon.webp` (WebP). She now appears in the team view at `/members` with her photo.

---

## Session 28: Symposium nav polish: comments, edit buttons, dynamic sessions

*2026-06-15*

**Tracks:** member-directory, static-site

- Added the expandable comments section (toggle → lazy-load → compose/post) to every view where a proposal appears: the Draft Agenda index page already had it; added it to all 5 workshop detail pages and all 4 special session pages. Each card shows `Comments (N) ▾`; first expand fetches `/api/symposium/comments?proposal_id=`; count updates after posting. Workshop detail pages required a separate `toggleComments / loadComments / submitComment` implementation (single-proposal scope, no shared IDs). Session pages share the index-page pattern (per-proposal IDs passed as arguments).

- Workshop titles on the Draft Agenda index are now links to their detail pages (inheriting title colour, underline on hover); the redundant 'Workshop details →' footer link removed. The `saveEdit` function updated to preserve the anchor after inline title edits. All workshop detail pages and all session pages received a '← Draft Agenda' back link at the top of the authenticated view, and the label on workshop pages was updated from the stale '← Accepted Submissions'.

- Workshop detail pages previously had no edit affordance once you navigated there from the index. Added: the page now calls `/api/members/me` first to resolve email and isAdmin; after the proposal renders, admin gets a red link to `edit-proposal.html?id=PROPOSAL_ID` (full form, all fields) and non-admin organiser gets an inline title/abstract form. The bar is dynamically populated via `innerHTML` after auth resolves so there is only one element in the HTML. Session pages similarly got an 'Edit details' button above the title; admin → link to full form, session owner → inline form. The edit button and form are positioned above the `page-header / h1` (inside `main-view`) so they appear at the top of the authenticated view rather than after the body content.

- The session-level edit form previously only offered 'About this session' and 'Agenda'. Added a 'Title' (name) field. Backend: `name` added to the allowed PATCH fields in `sessions/[slug].js`. On page load, `sess.name` (returned by the GET endpoint) is now applied to `#session-title`, fixing a bug where the hardcoded HTML h1 silently overrode any saved name on every reload. After save, the h1 is updated in-place. The PATCH handler now also fetches the old name before writing; if the name changed, it runs `UPDATE symposium_proposals SET session = new WHERE session = old` — cascading the rename to all affected proposals automatically. Prior to this fix, renaming a session left proposals pointing at the old name, breaking the filter.

- The Draft Agenda page had a hardcoded `&lt;select&gt;` and `SESSION_SLUGS` map that listed 'Memory', 'Protocol Fiction', 'Psychohistory', 'Southeast Asia'. These would fall out of sync any time a session was renamed. Replaced with: a new public endpoint `GET /api/symposium/sessions` (`functions/api/symposium/sessions/index.js`) that returns `[{slug, name}]` ordered alphabetically; the page now fetches this in parallel with proposals after auth, builds `SESSION_SLUGS` from the response, and appends `&lt;option&gt;` elements to the dropdown dynamically. The hardcoded values are gone.

- The workshop 'Beyond the Artwork' had a doubled 'b' in its directory slug and D1 record. Fixed: `git mv` to rename the directory, login return URL in the HTML corrected, D1 updated via `UPDATE symposium_proposals SET slug = 'beyond-...' WHERE id = 75`. The index page generates workshop links from `p.slug` via the API so no other file changes were needed.

- Three sessions were renamed (Memory → 'The Art of Memory', Protocol Fiction → 'Worldbuilding in New Nature', Psychohistory → 'Inventing Psychohistory') before the cascade fix was in place. 11 proposals (5+3+3) still had the old names and therefore matched nothing in the dropdown. Fixed with three direct D1 UPDATE statements. Going forward the PATCH cascade ensures this stays in sync automatically.

---

## Session 29: Voting UX Overhaul + Program Rename

*2026-06-16*

**Tracks:** member-directory, static-site

- Each voter now sees only their own contribution: *Your interest weight* (tier × √n) and *Your votes* input. Admins additionally see *Total interest weight* and *Total votes* per card. proposals.js adds total_votes to the aggregate query. The previous design showed the aggregate score to all voters, which would have been gameable signal during the voting window.

- Added `is_early_voter INTEGER DEFAULT 0` to members. Members with this flag can cast votes before VOTE_START. Both the votes API and the frontend gate on `canVote = (votingOpen || isEarlyVoter) &amp;&amp; before deadline`. venkat@protocol-institute.org, timber@protocol-institute.org, and hi@timbeiko.com seeded as early voters. Tim Beiko also promoted to is_admin=1.

- Added an All tab (all 55 proposals, alphabetical by first name) as the default starting view for easy vote distribution. The separate Interactive tab was removed; interactive proposals now appear in the Talks tab with a *· Interactive* italic tag on the track line. The type field is preserved in the DB.

- The submissions directory was renamed to program via `git mv`, preserving history. Page title changed to &ldquo;Draft Program&rdquo;. All internal links across session pages, workshop pages, edit-proposal, and the symposium index CTA updated. Redirect added: `/events/protocol-symposium-2026/submissions → /program`. Slug will remain /program after voting ends; title will drop &ldquo;Draft&rdquo;.

- Budget bar restructured: Save / Distribute Evenly / Clear Votes buttons in a right-aligned column; meta (Your total interest weight + bold deadline) stacked left; Sort by radio row inside the sticky area. Budget raised 50→55 to match proposal count. Distribute Evenly fills floor(budget/n) per proposal (exactly 1 each at 55/55). All controls disabled when voting is closed.

- Each session page hardcoded `const SESSION = 'Memory'` (or 'Protocol Fiction', 'Psychohistory') to filter proposals. After Session 28 renames, proposal session fields cascaded correctly but these constants were never updated, so no talks appeared. Fixed by removing the constant and filtering on `sess.name` from the live API response, making future renames safe.

- Three issues found via Playwright at 390px: (1) Sticky bar 362px tall (43% of viewport) — compact button padding at ≤600px brings it to 265px. (2) Progress bar orphaned on its own flex row — hidden on mobile since the text label already conveys the count. (3) Deadline line not bold — DM Sans only loads weights 300/400/500, so `&lt;strong&gt;` (700) had no matching face; fixed with explicit `font-weight:600` CSS rule.

---

## Session 30: Nav overhaul, page simplifications, early voter backfill, member dates

*2026-06-16*

**Tracks:** static-site, member-directory, operations

- The /calendar page (Google Calendar iframe) and /events page (event history list from events.json) were merged into a single /events page with a tabbed submenu — Calendar first and default, Events History on click. Nav updated from “Calendar” to “Events”; /calendar and /calendar/ redirect to /events. Active-link detection in main.js now highlights “Events” for all /events/* subpages.

- A “More ▾” dropdown added as the last nav item, containing: About, Network, Symposium, Contact, Members, Support Us — previously footer-only links. Desktop: positioned dropdown, opens on click, closes on outside click, teal highlight when current page is one of the items. Mobile: toggle hidden, items always shown inline as stacked nav entries. CSS scoped to .nav-more-* classes.

- About page rewritten by editor with bracket notation for links. All 8 anchors resolved: Protocolized, Substack, Programs, Events, Team, Community Leads, Discord, Support Us. A 180×180px logo block (logo-static.png with light border) inserted between paragraphs 1 and 2 as a visual break. Stale hardcoded footer replaced with injected footer.

- Join page intro rewritten to one concise paragraph. Eligibility detail (SoP cohorts, Protocol School, SIGs, Protocol Kit, Protocolized) moved to a footnote linked by a * superscript, using a hairline top border, 0.8rem muted text, and a back-link. The old dense bold approval-timing paragraph was removed. Stale hardcoded footer replaced.

- Old support page (pitch deck iframe) saved as support/index.html.bak. New page has a concise intro, 8-item list of support mechanisms (books, Substack, ticketed events, consultant hire, partner orgs, research projects, grassroots drives, grant funding), and a contact close. All bracket links resolved. List item labels styled teal+500 weight via scoped style block — DM Sans only loads weights 300/400/500 so browser bold maps to 500 with little contrast.

- Projects sections added to four SIG pages: YakRobot Protocols (yakrobot.com) under DRG; World Machines (/worldmachines) under SIGPSY; Jamverse (/jamverse) under ProtFiSIG; protocolized.dev (/protocolized-dev) under SIGPfB. YakRobot Protocols also added to Programs page under Research → Projects. Jamverse “coming soon” badge removed.

- Shortlisted symposium proposals carry speaker_email, organizer_email, and co_organizer_email. Cross-referencing all three fields yielded 51 unique proposer emails, all in the CRM pre-approval list. All 20 registered proposers now have is_early_voter=1 (16 updated via D1; 4 including Venkat/Timber/Tim already set). The remaining 31 will get is_early_voter=1 automatically on registration: request.js now queries symposium_proposals for a matching email in any of the three fields with is_shortlisted=1.

- Two new TEXT fields added to members: member_since (signup date, YYYY-MM-DD) and membership_expires (signup + 1 year). Set at member creation in both the CRM auto-approve path (request.js) and admin manual approval (admin/members.js). 36 existing members backfilled from created_at. Fields are informational only; expiration enforcement, renewal logic, and notification emails are documented as a backlog item in ROADMAP.md. A provisional status line added to both the join page (Step 3) and edit profile page: “Membership status is currently free, and based on ongoing qualifying contributions to PI activities.”

---

## Session 31: Voting analytics admin dashboard

*2026-06-17*

**Tracks:** member-directory, operations

- New table `symposium_vote_saves(member_email PK, save_count INTEGER, last_saved_at TEXT)` tracks how many times each voter has clicked the Save Votes button. votes.js previously DELETE+INSERT on each save with no audit trail; now also UPSERTs to this table (increment save_count, update last_saved_at). Save counts before this deploy are 0 — historical vote totals are accurate from symposium_votes.

- New CF Pages Function returns real-time stats aggregated from D1: total_members, total_voters, ratio, total_votes_cast at the top level; per-registrant rows with name, email, registered_at, save_count, votes_placed, proposals_touched, and an is_indifferent flag (true when max_vote &le; 1 and votes_placed &gt; 0 — signals the voter spread at most 1 vote per proposal, the quadratic voting analog of indifference). Auth: must have a valid pi_session cookie with is_admin = 1 in D1.

- New admin page at /admin/symposium-analytics (CF Access gated via the /admin/* policy). Four stat cards at top: Voters, Members, Participation %, Total Votes Cast. Registrant table ordered newest-first: Name, Email, Registered (full timestamp), Saves, Votes Placed, Proposals Touched, Distribution badge (Indifferent / Engaged / No vote). Page auto-refreshes every 30 seconds with a visible countdown. Entirely server-driven — no cron, no laptop required; every load queries live D1 via the analytics endpoint.

---

## Session 32: Voting launch and UX polish

*2026-06-17*

**Tracks:** member-directory, operations, static-site

- Moved `VOTE_START` from `2026-06-17T14:00:00Z` (7 AM PDT, early-voter-only window) to `2026-06-17T00:00:00Z` in all three files: the backend CF Function (`functions/api/symposium/votes.js`), the program page JS, and the symposium page JS. The early-voter gate was effectively bypassed once VOTE_START passed; this change ensures the backend also allows all members rather than returning 403. `VOTE_DEADLINE` simultaneously updated from `2026-06-20T14:00:00Z` to `2026-06-21T00:00:00Z` (Saturday June 20, midnight UTC) across all files.

- Added a prominent **Symposium Voting Open** button (teal, links to `/events/protocol-symposium-2026/program/`) with a *(members only)* sub-label and a live countdown ticker (*Voting closes in X days, Y hours*) above the banner carousel on `index.html`. The banner link itself was also updated to go directly to `/program/` rather than the intermediate symposium page.

- All voting deadline/countdown displays now share a consistent style: `color:#B91C1C; font-weight:700`, larger font-size than before. Applied to: homepage countdown ticker (`.symposium-vote-countdown`), symposium page countdown time and sub-text (`.vote-countdown-time`, `.vote-countdown-sub`), program page mini clock (`.vote-clock-mini`), and the deadline-line span in the sticky bar (`#deadline-line`).

- The All/Talks/Workshops tab row was moved inside the sticky budget bar so it stays visible while scrolling. A voting strategy hint was added below the sort radio buttons. For team and community-lead members a tier-multiplier note is shown (*Your votes count 3×/2× a regular member's in the final tally*); weight displays show plain √n to all members — the tier multiplier is applied server-side in aggregate scoring only. Discovered and fixed a bug where `updateBudget()` was computing effective weight as Σ√n (missing tier multiplier) — then reverted per-display to plain √n per product decision.

- Workshop proposals now display a filled teal **Workshop** badge (class `.type-badge--workshop`) below the title, visible in both the All and Workshops tabs. The SIG track/alignment label (the `proposal-track` field) was suppressed from all cards to reduce confusion with special sessions — only the *Interactive* tag is preserved for interactive proposals. Special-session proposals show an outlined teal **Special Session** chip alongside the session link, with 'special session' removed from the anchor text (now reads e.g. *Psychohistory →*).

- Added a new `.sig-projects` block between the blurb and Meeting Archive on four SIG index pages: SIGPfB → protocolized.dev; DRG → YakRobot Protocols (external); SIGPSY → World Machines; ProtFiSIG → Jamverse. New CSS in `style.css`. These links were planned but never added to the HTML in prior sessions.

- Kei Kreutler and Spencer Nitkey promoted to `community_lead` tier with `community_lead_title = 'SIG Host'` (the title drives the red badge on member cards). Josh Davis joined as `protocolinstitute@j0xh.com`, set to `team` tier with `is_team=1`, `team_title='Protocol Coordinator Emeritus'`, and `photo_r2_key='logo-static.png'` (the same PI logo placeholder used for C3PO and Humboldt). Jamverse 'Coming soon' banner removed.

---

## Session 33: SIG about pages and managed-page system

*2026-06-18*

**Tracks:** static-site, member-directory, cloudflare-migration

- Each SIG now has a `/sigs/{sig}/about/` page: `sigs/{sig}/about/index.html` is a static shell that loads content from D1 via `managed-page.js`. The MRG page already existed (created in a prior session); this session added `sigfpt`, `sigpfb`, `protfisig`, `drg`, and `sigpsy`. All 5 new pages were seeded with placeholder markdown (title + existing description text) to D1 via `python3 scripts/import_page.py --all-sigs`. Each SIG index page fetches `/api/pages/sigs/{sig}/about` at load time and displays the first non-heading paragraph as a snippet with a 'More about X →' link.

- New shared JS module at `js/managed-page.js`. Requires a `PAGE_KEY` global before loading. On init, fetches content from `/api/pages/{PAGE_KEY}` and renders it via marked.js (CDN lazy-loaded; falls back to inline plain renderer if CDN fails). Admins and SIG hosts see an Edit Bar with an Edit button. Clicking Edit loads EasyMDE (CDN lazy-loaded) and mounts the rich editor. Save POSTs JSON to `/api/pages/{PAGE_KEY}`. Shell HTML must contain: `page-loading`, `page-content`, `page-body`, `edit-bar`, `edit-btn`, `page-editor`, `editor-mount`, `save-btn`, `cancel-btn`.

- New CF Pages Function. GET is public: returns `managed_pages` row if `is_published = 1`, otherwise 404. POST (auth-gated): upserts content; authorization checks `is_admin` or (`is_sig_host` + `sig_host_slugs` contains the first path segment). Important: CF WAF blocks HTTP PUT on Cloudflare Pages sites, returning an HTML error page — the endpoint must export `onRequestPost`. Both `onRequestPost` and `onRequestPut` are exported (PUT kept for robustness but the client always uses POST). The handler wraps all logic in try/catch to return a JSON error body rather than letting CF generate an opaque HTML 500.

- Added `is_sig_host INTEGER NOT NULL DEFAULT 0` and `sig_host_slugs TEXT` to the `members` table. `sig_host_slugs` stores a JSON array of SIG slug strings (e.g. `["mrg","sigfpt"]`). These fields are queried by both `checkEditPermission()` on the client side (via `/api/members/me`) and `canEdit()` in the pages API. Missing this migration caused the first save attempt to return a D1_ERROR 500. Kei Kreutler and Spencer Nitkey were each set to `is_sig_host=1` with appropriate `sig_host_slugs`.

- The `_headers` Content-Security-Policy was extended in multiple passes to allow all jsDelivr resources used by `managed-page.js`: `script-src` (EasyMDE + marked.js), `style-src` (EasyMDE CSS), `font-src` (Font Awesome glyphs bundled as `data:` URIs in EasyMDE's CSS), `connect-src` (source map requests). Also added `blob:` to `img-src` for drag-and-drop image upload support in EasyMDE.

- Switched the rich editor from Toast UI (which silently failed to render) to EasyMDE v2 (jsDelivr CDN). EasyMDE loads successfully: the CodeMirror editing area renders formatted markdown, the status bar shows line/word counts, and toolbar buttons are functionally correct (formatting applies on click). However, the **Font Awesome icon glyphs in the toolbar are invisible** — the button outlines and hover states are visible but the icons are not. The `injectEditorStyles()` function currently has the wrong selector (`.editor-toolbar a` instead of `.editor-toolbar button`); even the correct selector with `color: #1A1A1A !important` did not make the icons visible. Investigation continues next session. Textarea fallback is available if EasyMDE fails to construct.

---

## Session 34: Voting Close and Results Compilation

*2026-06-20*

**Tracks:** member-directory, operations

- The symposium voting window (Jun 17–20) closed automatically at `2026-06-21T00:00:00Z` via the `VOTE_DEADLINE` constant in `functions/api/symposium/votes.js` and the program page JS. Final participation: **48 unique voters**, **2,291 total votes cast** across 55 shortlisted proposals. Top result: Kei Kreutler “Interior Computing” (score 64.6, 29 voters). Full ranked results saved to `data/symposium-2026-results.csv`.

- The `/admin/symposium-analytics` page gained a two-tab layout: **Voters** (existing registrant table) and **Proposals** (new). The Proposals tab fetches `/api/symposium/proposals` alongside the existing analytics call — this endpoint already returns tier-weighted quadratic scores, raw vote totals, and voter counts for all shortlisted proposals. Results are ranked descending by weighted score. A **Download CSV** button generates a fresh CSV client-side from the loaded data.

- Final results snapshot exported from D1 via `wrangler d1 execute --json` piped through a Python CSV writer. 55 rows (one per proposal), columns: Rank, Title, Speaker/Organizer, Type, Session, Weighted Score, Total Votes, Voters. Committed to `data/` as a permanent record of the final voting outcome.

---

## Session 35: Post-Voting Cleanup: Preliminary Program Goes Public

*2026-06-22*

**Tracks:** static-site, operations

- Voting has closed; all voting affordances removed from three surfaces: the **landing page** ("Symposium Voting Open" CTA → simple "Preliminary Program" link), the **symposium main page** (`/events/protocol-symposium-2026/`, voting countdown widget + script removed), and the **program page** (`/events/protocol-symposium-2026/program/`, budget bar, vote inputs, sort-by-votes, distribute/clear/save buttons, countdown clock, and blurb all removed). The program page was gated to PI members during voting; it is now publicly visible to all visitors.

- The `GET /api/symposium/proposals` endpoint previously required a valid member session (returned 401 otherwise). It now fetches all shortlisted proposals unconditionally and returns them to unauthenticated callers. Authenticated members additionally receive `my_votes`, `budget`, `tier`, and `is_admin` for backward compatibility with the admin analytics dashboard, which passes credentials and relies on these fields. The admin analytics page at `/admin/symposium-analytics` is unaffected.

- The program page retitled "Program (Preliminary)". New blurb: registration opens August 21; comments open for suggestions to speakers/workshop organizers. Members see a comment compose textarea; non-members see a login prompt. Proposal owners and admins retain inline editing. Admin-only aggregate score/vote display removed from proposal cards (now admin-dashboard-only). A "← Symposium main page" back link and a New Nature theme preview talk link (protocolized.io/features/new-nature) added above the proposal list.

- A "Key Dates" section added to `/events/protocol-symposium-2026/` as a two-column definition list: Jul 15 special session details due, Aug 21 registration opens, Sept 15 materials due, Sept 21–22 workshops, Sept 23–25 main program, Oct 18 final papers/essays due for proceedings volume.

- New PIN member: Princeton Human-Computer Interaction Lab (Andrés Monroy-Hernández, Associate Professor). Submitted via Google Form 2026-06-22. Lab logo pulled from GitHub avatar URL, uploaded to R2 at `network/princeton-hci.png`, and wired into the network card. Work description: "Decentralization through Protocolization."

---

## Session 36: SIG Calendar Subscriptions, Program Anchors, Project Themes

*2026-07-06*

**Tracks:** static-site, content, operations

- Each SIG now has a dedicated `.ics` file at `/calendar/sigs/{slug}.ics` (six files: sigfpt, mrg, sigpfb, protfisig, drg, sigpsy). Each file is a valid RFC 5545 iCalendar with a `VEVENT` carrying an `RRULE:FREQ=WEEKLY;INTERVAL=N;BYDAY=XX` that represents the full recurring series — not a single instance. The files are generated by `sync_sig_meetings.py`, which already maintained `data/sig-meetings.json`; a new `write_ics_files()` function at the end of `main()` derives `DTSTART` from the first occurrence in the occurrences list and writes the files to `calendar/sigs/`. Motivation: the embedded Google Calendar iframe only exposes a single-instance &ldquo;Add to calendar&rdquo; action; users who clicked it were getting one meeting, not the series. The .ics approach allows any calendar client (Apple, Google, Outlook) to subscribe to the full recurring series in one click.

- The `calendar/index.html` subscribe link was retitled &ldquo;Subscribe (all 6 SIGs as recurring series)&rdquo; to distinguish it from the per-SIG .ics option. A `cal-note` paragraph below the embedded iframe now explains the two options: the all-SIGs Google Calendar subscribe link, and individual per-SIG .ics links (six inline links by SIG name). The note also explains why clicking embedded calendar events only adds a single instance. The `main.js` `fmt()` function was updated to inject `.sig-cal-links` with both options alongside each SIG&rsquo;s schedule block on SIG index pages.

- Each proposal card on the JS-rendered program page (`/events/protocol-symposium-2026/program/`) now has an addressable anchor (`id=&ldquo;p-{id}&rdquo;`). A chain-link SVG icon renders next to each proposal title; clicking it updates the URL hash via `history.pushState`, copies the direct link to the clipboard, and briefly displays a &ldquo;Copied!&rdquo; fade-out label. On page load, `scrollToHash()` runs after `renderAll()` to scroll to any incoming hash. The icon is muted gray at rest and turns teal on hover. No backend changes — purely front-end, since proposals are already fetched by ID.

- D1 migration `027_projects_themes.sql` adds a `themes TEXT` column (JSON array) to the `projects` table, applied to live D1 via wrangler. The `projects/submit/` form replaced the admin-facing `program` dropdown (which encoded internal classification) with a &ldquo;Relevant Themes&rdquo; checkbox panel listing all six SIGs plus &ldquo;Solo Project&rdquo;. This is a semantic self-declaration by the submitter, not an administrative category. The `functions/api/projects.js` POST handler validates theme values against a server-side `VALID_THEMES` set before storing as JSON; the GET handler parses and returns themes as an array. The projects index page (`projects/index.html`) renders theme tags using `.project-theme-tag` (teal, small-caps, bordered) in place of the program badge when themes are present; projects without themes fall back to the old program badge.

- Two existing projects received D1 updates. Project id=9 (Legible Action, Venkatesh Rao) was set to `status=&lsquo;approved&rsquo;` and tagged `themes=[&ldquo;sigfpt&rdquo;]` — it was previously in pending state despite being a live artifact. Project id=8 (Cognitive Ergonomics) was tagged `themes=[&ldquo;mrg&rdquo;,&ldquo;solo&rdquo;]`. Both now appear on the public projects index with SIG-labeled theme badges. This seeds the projects index with two visible entries using the new schema before further submissions arrive.

- The six SIG index pages were updated with new meeting entries from the June 26, 2026 session round. SIGFPT gained a crossover session with the robotics group covering yakrobot protocol demonstration, power-budget computation formalization, and blockchain-based Groth16 verifier contracts for robot protocols. The other SIG pages received analogous session content. Meeting counts updated in section headings. These updates are generated by `sync_sig_meetings.py` and were staged during this session.

---

## Session 37: Calendar Overhaul and the c3po PR Protocol

*2026-07-08*

**Tracks:** static-site, content

- Session 36 shipped a per-SIG recurring `.ics` series file, but there was no way to add a single upcoming occurrence directly to a calendar app — only the whole series. `js/main.js`'s `fmt()` function (which populates the `[data-sig]` schedule blocks on `/sigs`) now also computes a Google Calendar `action=TEMPLATE` link for the next occurrence, using the exact UTC start time from `data/sig-meetings.json` and a fixed 1-hour duration (matching `DURATION:PT1H` in the `.ics` series files). Each SIG's schedule block now shows three links: “Add this meeting to your calendar” (single next event, interactive), “Add series (.ics)” (full recurring series, download), and “Subscribe to full PI Community Calendar” (all SIGs). The distinction is intentional: individual-event add is an interactive one-click action for someone dropping into a single meeting, series add is an explicit file download for someone subscribing long-term.

- The SIG schedule text previously read “...on Discord voice channel.” with no link at all — a naked reference to an unspecified channel. A `SIG_CHANNELS` map was added to `main.js` keyed by SIG slug, with real Discord voice-channel IDs and display names sourced from c3po's `config/discord_channels.json` channel registry (the canonical source c3po's Discord bot already uses for guild structure). The schedule text now links to `https://discord.com/channels/{guild_id}/{channel_id}` with the channel name as anchor text (e.g. `#formal-protocol-theory`), consistent across all 6 SIGs.

- 12 links across 6 SIG index pages and 6 session detail pages (sigfpt × 5, sigpfb × 2, protfisig × 2, each appearing once on the index summary and once on the detail page) used the literal domain `www.youtube.com` as anchor text for session-recording links — indistinguishable from a raw pasted URL. Anchor text changed to “Session livestream (YouTube)” via a scoped `perl` substitution matching only `youtube.com/watch` hrefs, leaving other “Links discussed” resource links (arxiv, github, etc.) on their existing domain-as-anchor convention, which reads fine for citation-style external references. `sigs/CONVENTIONS.md` gained a new rule documenting this distinction, so future c3po ingestion generates correct anchor text for session recordings without a follow-up cleanup pass.

- The Calendar tab on `/events` previously embedded a Google Calendar iframe, which only supported adding a single instance of a recurring event and couldn't be filtered or sorted meaningfully. It's replaced with a native list, JS-rendered from the same structured data that already drives `/sigs` and the `.ics` files: `data/events.json` (Institute-level events — symposia, workshops, conferences, filtered to those not yet ended) merged with each SIG's next occurrence from `data/sig-meetings.json`, sorted chronologically. Every row gets a direct “Add single event to calendar” link (a Google Calendar `action=TEMPLATE` link, single-instance for SIG meetings, all-day/multi-day for Institute events) plus a Details link to the full page; SIG rows additionally get “Download event series (.ics)”. Visual design went through two iterations based on feedback: first pass reused the History tab's thumbnail-card layout (too sprawling, with placeholder image boxes for SIG rows that have no image); second pass introduced dedicated `.cal-row`/`.cal-when`/`.cal-title` etc. styles — date/time bold on the left as the focal element (matching how a calendar reads), title with the Details link beside it, type badge under the date/time, single-line-clamped description, links row — fit into 2–3 text-height rows with no images. The two Google Calendar subscribe links (community, institute) sit above the list rather than buried at the bottom; only the “how to add an event to the community calendar” note stays at the bottom. Removed the now-orphaned `calendar/index.html` — `_redirects` already sent `/calendar` → `/events`, so that file was unreachable and had drifted out of sync with the live page.

- Mid-session, a c3po daemon cycle pushed a full regeneration of all 6 `sigs/*/index.html` files directly to this repo's working tree (not yet committed at the time it was caught). The regeneration silently stripped the `&lt;a href&gt;` wrapper from essentially every meeting-title across all 6 SIGs (~100 entries, including ones whose detail pages already existed) because `generate_sig_pages.py` runs after `update_sig_pages.py` injects those links and had no awareness they were there — every regen reset them to plain text. It also reverted this session's own manual “Session livestream (YouTube)” anchor-text fix in 3 files, and had published two fabricated past-tense summaries for meetings that hadn't happened yet (SIGFPT “Formal Modeling of Stigmergy” dated 2026-07-10, DRG “EIP-8126 Discussion” dated 2026-07-09 — both future-dated at the time), because Discord threads are created ahead of a session to post the agenda and c3po's ingestion had no gate against summarizing an agenda-only thread as if the meeting had concluded. Caught before commit: the working-tree changes were identified as external (all 6 files touched at an identical timestamp, unrelated to any tool call in this session), left uncommitted, and `main` was never polluted. c3po has since been patched: it now opens a PR (branch prefix `c3po/...`) against this repo instead of pushing straight to `main`, waits 7 days after a meeting's date before treating it as complete, and special-cases YouTube links in its generator so manual anchor-text fixes survive regeneration. The resulting fix PR ([#5](https://github.com/Protocol-Institute/website/pull/5)) was reviewed — every restored link target verified to resolve to an existing detail-page directory, YouTube anchor text confirmed untouched, session counts cross-checked against added/removed `&lt;li&gt;` entries — and merged. `CLAUDE.md` now documents this as a standing protocol: check `gh pr list` for open c3po PRs at the start of every session, with a checklist of what a correct c3po PR must satisfy, so a future regression is caught the same way rather than silently landing.

---

## Session 38: SIGs/Events Calendar-Link Deduplication

*2026-07-08*

**Tracks:** static-site

- Session 37 added three calendar-action links (single-event add, series `.ics` download, community-calendar subscribe) directly into each SIG's `/sigs` schedule block — but the same session also rebuilt `/events`'s Calendar tab to show exactly the same three actions for the same next occurrence, via the same underlying `data/sig-meetings.json`. The two blocks had drifted into duplicating each other rather than one linking to the other. `js/main.js`'s `fmt()` (populates `[data-sig]` blocks on `/sigs`) now drops the three inline links entirely and ends with a single sentence: “Next meeting on DATE, view calendar entry” — the phrase links to `/events#sig-&lt;slug&gt;`. All calendar-action links (add single event, add series, subscribe) now live in exactly one place, the `/events` Calendar tab; `/sigs` is now purely a pointer to that entry, not a second copy of the actions.

- For the `/sigs` → `/events` link to land on the right row, each row rendered by `loadUpcoming()` in `events/index.html` now carries a stable `id`: `sig-&lt;slug&gt;` for SIG rows (stable across weeks — always means “this SIG's next occurrence”, not tied to a specific date), `event-&lt;id&gt;` for Institute events (the event's slug from `data/events.json`). Because the list is populated asynchronously after a `fetch`, the browser's native fragment-jump (which fires once at initial parse, before the fetch resolves) can't be relied on — added an explicit check after the list renders: if `window.location.hash` matches a rendered row's id, `scrollIntoView({block:'center'})` is called manually. This pattern (async-rendered list + manual post-render hash scroll) is the one to reuse for any future JS-rendered list that needs deep-linkable rows.

- Deleted alongside the `fmt()` simplification — the class was only ever referenced by the inline-links `&lt;span&gt;` that `fmt()` no longer emits.

---

## Session 39: Blank-Line Bloat Cleanup + c3po Auto-Push Pipeline Diagnosed

*2026-07-24*

**Tracks:** static-site, operations

- Each SIG index page (`sigs/{sigfpt,mrg,sigpfb,protfisig,drg,sigpsy}/index.html`) had roughly 2,672 blank lines sitting between the meeting-list's closing `&lt;/ul&gt;` and the `sig-cta` div. Verified with a small script that the entire span was pure whitespace — no buried content — before stripping each down to a single blank line. Notably, 1,351 of those blank lines per file were already present in the *committed* `main` baseline (a pre-existing generator artifact, not something introduced this session); the remaining ~1,326 were added when two new meeting entries (DRG#03 — EIP-8126 Robot Verification Discussion, and ProtFiSIG's Jamverse writing-exercise session, both dated 2026-07-09) were regenerated locally on disk. Total diff: 8,104 lines removed, 274 inserted, across the 6 files plus the two new session detail-page directories.

- The new DRG#03/ProtFiSIG content wasn't sitting uncommitted by accident — it revealed a real gap in the PR-only pipeline set up in Session 37/38 (PR [#5](https://github.com/Protocol-Institute/website/pull/5)). c3po's daemon (`bin/daemon.py` in the sibling `c3po` repo, 30-minute cycle) always regenerates `sigs/*/index.html` directly on disk in this working tree — that part runs every cycle, unconditionally, writing straight to the filesystem with no git awareness. Separately, a weekly step (`push_website_if_changed()`, gated to run at most once every 7 days) is supposed to stash those changes, rebuild a dedicated `c3po/auto-sig-pages` branch from `origin/main`, and open/update a PR. That weekly step has failed on *every* attempt since 2026-07-09 — confirmed in `daemon.log` for 07-09, 07-16, and 07-24 — with `fatal: pathspec ':(prefix:0)sigs.html' did not match any files`. `WEBSITE_PATHS` in `daemon.py` still listed a top-level `sigs.html` file that hasn't existed since the site restructured to `sigs/index.html` (Session 9, months ago); `generate_sig_pages.py` itself already guards against this and skips gracefully, but `daemon.py`'s git-staging path didn't. The stale pathspec kills the first `git stash push -u -- sigs/ sigs.html monitoring.html` call, the whole flow raises, and the exception handler's recovery is just a bare `git checkout main` — no branch, no PR, and (since the stash itself partially succeeds before the pathspec error surfaces) an orphaned `git stash` entry left behind each time. Three such stashes now sit in this repo's local clone (07-09, 07-16, 07-24), all based on the same stale commit. Net effect: no automated c3po PR has actually landed since #5 on 2026-07-08 — new SIG content has only reached `main` when a human noticed the dirty working tree and committed it by hand, exactly as happened this session.

- Opened [c3po#1](https://github.com/Protocol-Institute/c3po/pull/1) in `Protocol-Institute/c3po` removing the stale `sigs.html` entry from `WEBSITE_PATHS` — a one-line fix. Not merged yet as of this session. `bin/daily_sync.sh` (an older, unscheduled script in the same repo) has the same stale reference and does a direct commit+push rather than opening a PR, but it isn't wired into launchd (only `daemon.py` is) so it was left out of scope rather than fixed speculatively. Until the fix merges and a subsequent weekly cycle is confirmed to actually open a website PR, the automated pipeline can't be trusted — `CLAUDE.md`'s session-start checklist now includes a `git status` check for this exact symptom (dirty `sigs/*/index.html` with no corresponding open PR).

- PR [#1](https://github.com/Protocol-Institute/website/pull/1) ("Fix nav position jump between landing and interior pages", opened 2026-04-27 from the `vgururao` fork) targeted a `.landing-nav` CSS class that no longer exists — the landing and interior nav were consolidated into a single shared `.site-nav` (injected from `js/main.js`) back in Session 9. Closed with an explanatory comment rather than merged.

---

## Session 40: Research (Challenges + Projects) Unification; Symposium Session Pages Fixed to Public

*2026-08-08*

**Tracks:** static-site, member-directory, content

- The four special-session pages under `/events/protocol-symposium-2026/sessions/` (memory, psychohistory, southeast-asia, protocol-fiction) required a logged-in member session before rendering *any* content — `/api/members/me` returns 401 for anonymous visitors, and the page's fetch chain rejected on any non-`ok` response, triggering a full-page "Member access required" gate. The underlying `/api/symposium/sessions/:slug` and `/api/symposium/proposals` endpoints were already public; only the client-side gating logic was wrong. Fixed to treat an anonymous response as "no member" rather than an error, matching the pattern already used on the Draft Program page. Edit affordances (session-details edit bar, per-proposal edit button) were already correctly conditioned on owner/admin and needed no change; comment-posting is now gated on login with a visible prompt, comment-viewing behavior unchanged.

- Investigating the request to link Projects and Challenges surfaced that the existing D1-backed project-submission feature (`projects/submit/` → `POST /api/projects` → admin approval → `GET /api/projects`) was fully functional end-to-end but completely unreachable: `_redirects` still 301'd `/projects` and `/projects/` to `/programs?view=flattened`, a rule added when the *old* flat Initiatives page lived at that path, before the site restructured to `/programs` months ago. When the project-submission feature was later built and given the same URL, nobody removed the stale redirect — so the listing page rendered correctly whenever tested directly, but no real visitor could ever reach it. Separately, the Programs page had accumulated its own hand-authored, parallel notion of "projects" (Jamverse, Cognitive Ergonomics, protocolized.dev, World Machines, YakRobot Protocols, plus institutional infrastructure like C3PO/Humboldt all mixed into one "Projects" sub-category per program) with zero connection to the D1 table — 7 of the 8 existing D1 project rows were themselves just Venkat manually re-entering that same static list into the database by hand, not real submissions.

- Merged Challenges and Projects into a single page at `/research` (nav label "Research", replacing "Challenges") with two tab views — Challenges (default) and Projects — sharing `js/research.js` for the value formula (`seed + 1×anon² + 3×member²`, unchanged from the original challenges formula) and the watching (👀) button mechanics, so both entity types are scored and voted on identically rather than risking two formulas drifting apart. Each challenge card now lists its responding projects; each project card lists the challenges it responds to — both directions read from a new `project_challenges` many-to-many join table (migration 028), which is deliberately editable at any time from the project's own detail page rather than submission-time-only, since either a project or a relevant challenge can postdate the other. `/challenges` and `/projects` (the old list pages) were deleted outright as fully superseded; `_redirects` now sends both into `/research`, which also finally fixes the stale-redirect bug described above.

- Migration 028 replaced the projects table's overloaded `program` (admin-only, never exposed in the submit form) / `sub_program` / `themes` (a multi-select that conflated "which SIG" with a `solo` pseudo-tag) with a single `sig_slug` column — one of the 6 SIG slugs, or `NULL` for independent. Old columns were left in place unused rather than dropped, since dropping columns cleanly across existing rows isn't worth the risk on a live D1 table for a purely cosmetic cleanup. Added `anon_interesting`/`member_interesting`/`seed_interesting` to `projects` plus a `project_votes` table, mirroring `challenges`/`challenge_votes` exactly (same member-dedup-by-email, same anon-dedup-by-cookie pattern, new cookie name `pi_proj_voted`). New `project_team` table implements self-declared team membership: any logged-in member who isn't already the lead can request to join (status `pending`); only the project's `lead_slug` or an admin can approve, at which point the member's name becomes a public credit next to "Lead:". New endpoints: `POST /api/projects/:slug/watching`, `POST /api/projects/:slug/team`, `POST`/`DELETE /api/projects/:slug/team/:member_slug/approve`, `POST`/`DELETE /api/projects/:slug/challenges`.

- Deleted 3 of the 8 existing `projects` rows (c3po, humboldt, and a nonsensical "Challenges Index" self-reference) — these are institutional infrastructure that now lives solely on `/programs`, never duplicated into the member-project system. Backfilled `sig_slug` on the 5 real projects kept (jamverse→protfisig, protocolized-dev→sigpfb, worldmachines→sigpsy, cognitive-ergonomics→mrg, the one organic member submission→sigfpt), using existing `sub_program`/`themes` values and a Session-30 status.md note as evidence. `programs/index.html` had its Research→Projects and Protocolized→Projects sub-categories deleted entirely (5 items, all now member/team-led and living solely in `/research`), keeping the Programs page's remaining content — SIGs, institutional infrastructure (C3PO, Humboldt, the new "Research index" link), Events, and the Long Now track — mutually exclusive with the member-project index by construction, not just by convention. Added YakRobot Protocols as a proper project (lead: Anuraj R., confirmed by Venkat after the initial pass flagged it as unresolvable without a lead decision) and corrected two lead misattributions Venkat caught post-session: Jamverse's real lead is Sachin Benny and World Machines' is Aneesh Sathe, not Venkat — both had been created as admin/Venkat-owned stub entries in the original 2026-06-09 backfill, before those SIG members were onboarded as PI members.

- Session-start housekeeping found the same known pattern as Session 39: c3po's daemon regenerates `sigs/*/index.html` locally every 30 minutes but its weekly website-PR step is still not confirmed working (c3po#1 fix not yet merged), so 5 new SIG session entries (DRG#04 A2A protocol integration, ProtFiSIG sci-fi/Mrs. Brown, SIGFPT formal methods pt.2, SIGPfB drone warfare journalism, SIGPSY Oracle v2.0) were sitting as uncommitted local changes rather than arriving via PR. Reviewed against the c3po PR checklist (link targets exist, no <7-day premature summaries, session counts match, YouTube anchor text intact) and committed by hand. The recurring whitespace-bloat regen artifact (Session 39 also hit this) was worse this cycle — roughly 300 lines/file across all 6 SIGs, including `mrg`, which had received no new content at all — stripped back down to baseline levels before committing.

---

## Session 41: c3po Pipeline Audit + Fixes; SIG Calendar Gains First Non-SIG Entry

*2026-08-10*

**Tracks:** operations, content

- c3po#1 (merged 2026-07-24) genuinely fixed the stale `sigs.html` pathspec bug, but the very next weekly push attempt (2026-08-07 daemon.log) hit a *different* fatal error: `git add` refusing to stage `monitoring.html` because this repo's `.gitignore` excludes it (deliberately, since 2026-06-03 &mdash; it's a local-convenience dashboard copy, never meant to be deployed). `git add` on an explicitly-named ignored path is fatal, not a silent skip, so the whole push flow aborted before a PR could open. Net effect: zero c3po website PRs landed between #5 (2026-07-08) and this session &mdash; the pathspec fix bought exactly one bug's worth of runway before the next one blocked the same flow. Opened [c3po#2](https://github.com/Protocol-Institute/c3po/pull/2) dropping `monitoring.html` from `WEBSITE_PATHS`; not yet merged.

- The recurring "stray blank lines on every regen" issue tracked since Session 39 turned out to have a precise, single-line cause: `_patch_meeting_archive()`'s replace pattern stopped matching at a zero-width lookahead (`(?=\s*&lt;div class="sig-cta"&gt;)`) rather than consuming that whitespace as part of the match. A lookahead never eats characters, so the regex engine's earliest satisfying position was immediately after `&lt;/ul&gt;`, leaving the existing blank-line whitespace before the `sig-cta` div completely untouched &mdash; then the replacement string appended its own fresh `\n\n` on top of it. Since this patch runs unconditionally for all 6 SIGs on every 30-minute daemon cycle regardless of whether meeting data changed, the leak was constant: roughly 2 lines/cycle/file, compounding to ~800 leaked lines/file by this session (up from "4 lines" when Session 39 first spotted it one cycle later). Fix moves `\s*` out of the lookahead into the consumed match; verified idempotent (repeated runs produce byte-identical output) against synthetic input covering both the normal-archive and empty-archive cases, and against all 6 real current SIG pages. Opened [c3po#3](https://github.com/Protocol-Institute/c3po/pull/3); not yet merged.

- Because the push-flow bug above meant no PR had landed since 07-08, the VM's daemon (`c3po-vm.exe.xyz`, migrated there 2026-08-01) had been silently regenerating `sigs/*/index.html` locally every 30 minutes with nowhere for the results to go &mdash; content just accumulated as uncommitted changes in its working tree, mirroring the Session 39 incident exactly. Pulled the accumulated diff directly from the VM via scp, reviewed by hand against the standing c3po-PR checklist (link targets resolve, no premature past-tense summaries for meetings &lt;7 days old, anchor-text conventions, section counts match), and committed the reviewed result directly to `main` (`549b9d6`): 2 new sessions (SIGPfB, SIGPSY), 3 meeting-title entries promoted from plain text to linked detail pages, 1 session-recording summary appended to an existing page, ~800 lines/file of blank-line bloat stripped from 6 index pages (confirmed zero real content diff for 3 of them &mdash; the VM's clone was simply stale, missing manual commits already on `main`). One SIGFPT entry (3 days old, full past-tense summary despite the daemon's own log showing it deferred pending the 7-day cooling-off window) was deliberately dropped from the commit rather than landed early. Reset the VM's website clone to clean `origin/main` afterward so the next daemon cycle starts fresh.

- Added the "Stigmergy Workshop coordination call" (a 5-week, weekly, 30-minute contributor series for the stigsim simulator, running Aug 14&ndash;Sept 18 ahead of the Symposium's Stigmergy Workshop) as the Calendar tab's first entry that isn't one of the 6 standing SIGs &mdash; correcting an earlier same-session misread of "leave unmapped" as a soft no-op rather than full exclusion. Wiring it in surfaced two real, previously-invisible bugs in `sync_sig_meetings.py`, both now fixed generically (not just special-cased for this one event): `RRULE`'s `UNTIL` was never parsed, so any time-boxed series would generate 30 fabricated future occurrences stretching past its real end date &mdash; this was already silently wrong for `protfisig`'s genuine 2027-01-01 `UNTIL`, and separately let an already-ended stale `sigpfb` calendar duplicate risk winning the "first match" race against the real active series depending on iCal fetch ordering. And event `DURATION` was hardcoded to 1 hour everywhere (both `.ics` output and the "add to calendar" Google Calendar link) instead of derived from the source event's actual `DTSTART`/`DTEND`. `js/sig-meta.js`'s `PI_SIGS` gained two new optional override fields, `detailHref` and `typeLabel`, so `events/index.html` can point a non-SIG entry at real content and label it distinctly, instead of the hardcoded `/sigs/&lt;slug&gt;/` + "SIG" badge every entry got before. This is a stopgap, not a redesign &mdash; flagged in-code and in `status.md` as design debt: the whole pipeline (sync script, `PI_SIGS`, Calendar-tab rendering) still assumes "calendar entry" means "one of 6 standing SIGs" almost everywhere, worth a real fix (a `type` field, non-derived link targets, non-Discord-channel locations) if more one-off call types show up. Verified end-to-end in a local browser session: Calendar tab sorts/renders the new row correctly, Details/title links resolve to the real workshop page, `.ics` downloads, 30-minute duration flows through to the calendar link, and the 6 standing SIGs (both `/events` and `/sigs`) show no regression.

---

## Session 42: Symposium Program: Full Scheduling System; c3po Still Stuck

*2026-08-17*

**Tracks:** content, static-site, operations

- Session 41's two c3po fix PRs ([c3po#2](https://github.com/Protocol-Institute/c3po/pull/2), dropping gitignored `monitoring.html` from the push flow; [c3po#3](https://github.com/Protocol-Institute/c3po/pull/3), the blank-line-leak regex fix) were still unmerged. Checked the VM's `daemon.log` directly: the weekly website-PR check ran 2026-08-14 06:24 UTC and failed with the identical `git add`/gitignore error c3po#2 targets &mdash; unsurprising since the fix was never merged into what the daemon actually runs. Next attempt won't fire until ~2026-08-21 (7-day gate). The VM's `sigs/` working tree has re-accumulated ~1,961 lines of real, uncommitted SIG content across 6 pages in the meantime, same pattern as Session 41. Also found a new, previously unlogged error: every 30-minute cycle now throws `fetch_discord_links failed (rc=1)` / `enrich_discord_links failed (rc=1)`, unrelated to the push-flow bug. Venkat is merging the two c3po PRs in a separate agent session rather than through this repo.

- Three migrations built the scheduling system incrementally as requirements came in. 029 added `scheduled_date`/`scheduled_time_utc` to `symposium_proposals`, populated from the scheduling spreadsheet (a separate Google Sheet from the abstracts-submission form, with a fixed 30-minute UTC slot grid across Sept 23&ndash;25) by cross-referencing 55 shortlisted proposals against it by speaker name. The 4 special sessions (Memory, Worldbuilding in New Nature, Psychohistory, Southeast Asia) deliberately did *not* get individual per-talk slots: Venkat's direction was that multiple items inside one session share a single time block, with the exact running order left free-form for the session host to set &mdash; so 020's previously-unused `symposium_sessions.date/start_time/end_time` columns got populated instead, and the program page falls back to a session's block time for any item that doesn't have its own `scheduled_date`. The one exception: Psychohistory's 3 confirmed talks got explicit individual sub-times (19:30/20:00/20:30) by direct instruction, arbitrarily ordered but placed to cover the full 2-hour block, leaving the last 30 minutes as unscheduled discussion time. 030 added `scheduled_end_time_utc` for the one item whose duration isn't the default 30 minutes: the Closing Session, remapped to the full 1.5-hour reserved plenary block. 031 added `registration_url` plus a new `symposium_workshop_sessions` table (proposal_id, seq, date, start_time, end_time, note) for the 5 workshops, which self-schedule 4&ndash;5 repeated windows across Sept 21&ndash;22 rather than fitting the single-slot model at all &mdash; a structurally different shape from everything else, hence the separate table rather than overloading the same columns.

- Cross-referencing the schedule against D1 surfaced two people scheduled in the spreadsheet with no matching proposal at all: Robert Peake and a second Venkatesh Rao talk. Both turned out to be real, already-submitted abstracts sitting in the separate Google Form response sheet, never migrated in &mdash; pulled directly from there and inserted (`talk-robert-protocols-for-co-cognition`, `talk-venkatesh-blygger-ai-native-decentralized`), deduping Robert's abstract which had been submitted twice with identical content. A third gap, the PFSIG "Magazine Launch" slot, had no corresponding submission at all &mdash; created as an explicit placeholder (`Monstrous Times Magazine Launch`, owner Sachin Benny, abstract TBD) rather than left silently absent, per the standing rule that a session block's leftover time only gets a placeholder row when it names a concrete agenda item, not for generic "interactive/discussion" filler. A fourth new item, the "David/Timber/Venkat protocol studies panel" from the spreadsheet, had never been represented as a proposal at all since it isn't a submission; added directly as a talk-type row (co_speakers, no single owner) slotted immediately after David Lang's talk. The Opening and Closing items already existed but were renamed/reassigned: Opening &rarr; "Welcome Session" (host Timber, co-host Venkat), Closing Session remapped to the full plenary block (owner Venkat, co-host Timber) &mdash; both already had the *other* person as `co_speakers` before the edit, so swapping the primary speaker without touching co_speakers briefly left each row listing the same person twice; caught and corrected.

- Rewrote `/program`'s render logic from a flat alphabetical list to day-grouped chronological order, with an explicit "Not yet scheduled" bucket at the end so gaps stay visible rather than silently missing. Each item's effective sort date/time resolves in priority order: its own `scheduled_date`/`time`, then its special session's shared block, then (for workshops specifically) the earliest of its own `workshop_sessions` rows &mdash; the last fallback was missing in the first pass and caused all 5 workshops to fall into "Not yet scheduled" despite having real Sept 21&ndash;22 session times, since workshops use a separate data source than the General-grid `scheduled_date` column; caught via user testing and fixed by anchoring each workshop to its first session. Added a viewer-local time label next to every UTC time, computed client-side via `Intl.DateTimeFormat` off the stored UTC values &mdash; no new data, no timezone database, just letting the browser do the conversion. Descriptions are now fully collapsed by default (previously a 4-line clamp) so the page reads as a compact title list, with a per-item "Show description" toggle; this applies uniformly across talks, workshops, and interactive items since they share one render function.

- Both the `/program` workshop listing and each workshop's own detail page now show sequentially labeled sessions ("Session 1", "Session 2", ...) with UTC + local time, and a prominent "Register for this workshop" button linking each workshop's own registration form (pulled from the scheduling spreadsheet's separate Workshops tab). AI Kitcraft has 5 sessions where the other 4 workshops have 4 &mdash; one of its sessions is explicitly marked "(Optional)" in the source spreadsheet, rendered as-is rather than force-fit to a uniform count. Implementing this surfaced a real, pre-existing bug unrelated to anything built this session: `GET /api/symposium/proposals/:id` was hard-gated to admins only (per its own code comment), so all 5 workshop detail pages had been silently blocking every anonymous visitor with a "members only" wall since they were built, even though the underlying data was always meant to be public (the list endpoint it's drawn from has been public throughout). Split GET (now public) from PATCH (still owner/admin-gated), matching the precedent already set by `sessions/[slug].js`; also fixed the workshop pages' own client-side fetch chain, which independently hard-failed to the same gate on any non-member session instead of degrading to anonymous view &mdash; the same anon-gating bug class fixed for the SIG session pages in Session 40. Also dropped the workshop detail pages' "Notes" section, which rendered `p.comments` (internal admin context, not public-facing).

- Removed "Preliminary" from the Program page's title, meta description, h1, and both intro blurbs (symposium landing page and `/program` itself) now that the schedule is substantially filled in, and added "The event will be fully virtual" to both blurbs, which hadn't been stated anywhere on the site before. Separately: one push this session (commit `8c28305`) built successfully on Cloudflare's automatic GitHub-integration path, briefly showed as "Active" in `wrangler pages deployment list`, then flipped to "Failure" a few minutes later with no visible cause (no build step exists for this repo). Recovered by running `npx wrangler pages deploy .` directly, which bypasses that path entirely and succeeded immediately. Logged in status.md as something to watch for recurrence, since the cause wasn't diagnosed.

---

## Session 43: Symposium Landing + Program Pages Merged; Sub-Session Clustering Designed

*2026-08-17*

**Tracks:** content, static-site

- The site previously split the symposium into two pages linked to each other: a short landing page at `/events/protocol-symposium-2026/` (blurb, key dates, a link to the program) and the actual program listing at `/events/protocol-symposium-2026/program/`. Merged them into the landing URL: kept the landing page's title and kicker, folded both pages' intro blurbs into three paragraphs (virtual/registration, theme, UTC-time legend), dropped the Key Dates panel, shrank the banner image (max-width 380px → 220px), added a placeholder “Register” button (`href="#"` — no registration flow exists yet), and inlined the full tabbed program listing (All/Talks/Workshops, session filter, schedule cards, comments, admin/owner inline edit) below the fold, unchanged in behavior from the standalone page it replaced. The standalone `program/index.html` was deleted; `_redirects` gained an exact-path (non-wildcard) redirect from `/events/protocol-symposium-2026/program` to the merged page, so `program/edit-proposal.html` and the five `program/workshops/*` detail pages — which live in the same directory but weren't part of the merge — continue to resolve normally. The homepage's separate “Symposium — Preliminary Program” text button was removed outright; the only symposium link left on the homepage is the existing banner carousel (data-driven from `carousel/banners.md`), repointed from the old `/program/` path to the merged page directly rather than relying on the new redirect. Nine other stale “← Draft Program”/“← Draft Agenda” back-links across the four special-session pages, five workshop detail pages, and the admin edit-proposal form were updated to point at the merged page with current wording; each special-session page also lost a now-redundant duplicate link at its own foot. Verified in-browser locally: homepage and merged page both render correctly; full proposal-list rendering needs the live API so wasn't checked against a local static server.

- Long-standing TODO (flagged since Session 42): break the ~46 Wed–Fri General-session items into named 4–5-talk sub-sessions rather than one long chronological list, while leaving the 4 special sessions untouched. Pulling the live schedule from `/api/symposium/proposals` showed the existing time grid already falls into clean 2-hour boundaries (15:00/17:00/19:00 UTC, then a special-session slot, then 21:30 UTC) on all three days without needing day-specific adjustment. Landed on a `Track I` / `Track II` numbering scheme — `I-A`, `I-B`, … chronologically through the whole event (letter `I` skipped to avoid confusion with the numeral), plus a second parallel `II-A`/`II-B` track to carry the 8 still-unscheduled General talks as two 4-talk sessions run concurrently against two chosen Track I boundaries, since Track I's boundaries are already at their 4–5-talk target and can't absorb more without a genuine parallel track. Named every sub-session thematically by reading actual abstracts (e.g. “Trust & Governance,” “Capture & Divergence,” “Minds Under Pressure”), with the two bookend sessions left as plain “Opening”/“Closing.” Built a static local-only preview (`_draft-schedule.html` at the repo root, untracked) rendering the full day → session-block → card structure, including a two-column desktop layout for the double-tracked slots, to review before touching the schema. Paused there: Nathan Schneider's Friday 15:00 talk ends up alone in its own single-talk session block — fallout from the Southeast Asia special session eating the rest of that boundary's window — and needs a different grouping approach before this gets built into the real page. Nothing here touched D1 or the deployed site; the design (boundary grid, track scheme, session names) carries over to next session even though the exact grouping logic needs rework.

---

## Session 44: Track II Parallel Schedule; Program Tab Routing; Special-Session Cleanup

*2026-08-18*

**Tracks:** content, static-site

- Session 43's paused plan to cluster the Wed–Fri General-session talks into named, coded sub-sessions (`I-A`, `I-B`, …) was abandoned rather than revisited — the schedule keeps the plain continuous day-grouped chronological rendering it already had, and the never-committed draft mock (`_draft-schedule.html`) was deleted. In its place, the 8 General-session talks that had no slot (Aayush Sharma, Amber Case, Jim Fournier, Mike Travers, Nicholas Fett, Nicolás Madoery, Stanislav Lvovsky, Surya Kramer) were scheduled as a second track, in 30-minute slots from 19:00 UTC, running in parallel with the two 2.5h “afternoon” special sessions: Worldbuilding in New Nature (Thursday) and The Art of Memory (Friday), 4 talks each. Migration 032 adds `schedule_track` to `symposium_proposals` — `'ii'` marks a parallel-track item, `NULL` is normal single-track scheduling. Kept deliberately distinct from the pre-existing `track` column, which is an unrelated topical SIG/track category on the submission form; reusing that name would have collided semantically and in the data. None of the 8 speakers confirmed these specific times — Venkat had originally planned individual outreach; that follow-up is still open.

- Client-side only, no schema beyond the `schedule_track` column: `buildTrack2Map()` groups Track II items by which special session's date/time block they fall inside (matched against `symposium_sessions.date/start_time/end_time`, already fetched for the special-session badges/links). `withParallelBlocks()` collapses a special session's own items plus its paired Track II items into one placeholder in the day's sorted list, rendered by `renderParallelBlock()` as a small tab widget — two buttons (the special session's name, and “Track II”), one visible panel at a time, no side-by-side columns (ruled out early as unusable on mobile). A “Two-track portion ends” divider (horizontal rule with centered label) closes out each widget so the return to a single continuous track reads clearly, and Track II cards get a neutral gray (`proposal-card--track2`, `#EFEDE9`) distinct from both the default card and the four special-session pastel colors.

- The three-way All/Talks/Workshops tab switcher (built Session 42) had no per-tab URLs — every view lived at the same address. “All” is now suppressed from the tab bar (Talks is the default view) but still renders at `/all` for direct navigation; Talks and Workshops became real, shareable routes at `/talks` and `/workshops`. Implemented via `_redirects` 200-status rewrites back to the same `index.html`, with the page reading `location.pathname` on load to pick the default tab and `history.pushState` keeping in-tab clicks fast (no full reload); a `popstate` listener handles back/forward. Hit a real Cloudflare Pages quirk along the way: pointing the rewrite's destination at the literal `.../index.html` filename chained into CF Pages' own clean-URL canonicalization, which 308-redirected the rewritten request straight back to the bare symposium URL instead of serving content in place — fixed by pointing the rewrite at the directory's clean URL (`/events/protocol-symposium-2026/`) instead, verified live on the deployed site before moving on. Register button now reads “Register (coming soon)” and is visually disabled (gray, non-interactive) until a real registration flow exists.

- Not a regression from any single change, but one this session's own tab-routing work made visible: the All/Talks/Workshops panels all rendered on every page load regardless of which tab was active, and since a proposal can appear in more than one panel (every talk is in both All and Talks, for instance), each proposal's DOM ids (`p-&lt;id&gt;`, `abs-&lt;id&gt;`, comment and edit-form ids, and the Track II widget's `par-&lt;slug&gt;-a/-b` ids) were duplicated across panels. `getElementById` always resolves to whichever copy comes first in the DOM — usually a hidden one — so clicking “Show description,” opening comments, editing, or switching to the Track II tab silently mutated content the user couldn't see, while the visible copy never changed. Root-caused via a user report (“clicking to expand the extended description doesn't work”) that turned out to also explain an earlier-reported symptom (“Track II shows random other talks”) — same bug, two visible effects. Fixed by rendering only the currently active tab's panel, re-rendered on each switch via `activateTab()`; `scrollToHash()` was updated to activate the correct tab first (by looking up the hashed proposal's `type`) so a `#p-&lt;id&gt;` deep link to a workshop still resolves even though Talks is now the default tab.

- Liz Maher withdrew her Worldbuilding in New Nature talk (“Myth-Making in New Nature”) — deleted the proposal and, because D1 enforces a foreign key from `symposium_votes` to `symposium_proposals`, its 21 associated votes first (both backed up to `backups/` before deletion); no other schedule change was needed since it's a shared-block special-session item, not an individually timed slot. That left three of the four special sessions with unfilled block time (Inventing Psychohistory, Worldbuilding in New Nature, Southeast Asia — The Art of Memory was already fully booked): estimated the surplus using the same 30-minute-per-talk convention as the General grid and Track II, then added one “&lt;Session&gt;: Discussion” placeholder item to each, sized to that surplus and scheduled at the *end* of the block (e.g. Psychohistory's discussion sits at 21:00–21:30, after its three real talks) rather than spanning the whole block. Also gave every previously-untimed real talk in Worldbuilding (3) and Southeast Asia (1) an explicit 30-minute `scheduled_time_utc`/`scheduled_end_time_utc` slot — they'd been relying on the session's shared block-start fallback with no individual order — so each of these three sessions now reads as one clean, gapless sequence ending in its discussion slot, while the page copy still notes the order is host-adjustable. Backfilled `symposium_sessions.owner_email` for the two sessions that had none on file, matching the existing Southeast Asia/Samuel Chua pattern: Aneesh Sathe for Inventing Psychohistory, Sachin Benny for Worldbuilding in New Nature — both pulled from their existing talk submissions in the same sessions, and used as the discussion placeholders' speaker.

---

## Session 45: c3po PR Flow Confirmed Fixed; Symposium Registration Audit; Workshop Host Schema Expanded

*2026-09-01*

**Tracks:** operations, member-directory, static-site

- c3po#2 (drop gitignored `monitoring.html` from `WEBSITE_PATHS`) and c3po#3 (blank-line-leak fix in `_patch_meeting_archive()`) both merged in the c3po repo on 2026-08-17, but hadn't been confirmed to actually produce a website PR yet as of Session 44. This session found and reviewed [website PR #7](https://github.com/Protocol-Institute/website/pull/7): opened 2026-08-21, self-updating each 30-minute daemon cycle through 2026-08-28 (the daemon regenerates the branch in place rather than opening a new PR per cycle), carrying 6 new SIG meeting entries across SIGFPT/SIGPFB/SIGPSY. Verified against the standing c3po-PR checklist — every new `meeting-title` link resolved to a directory added in the same PR, each SIG's “Meeting Archive — N sessions” count matched exactly the number of entries added, no summary was dated less than 7 days out, and `git log` on the touched `sigs/*/index.html` files showed no website-side work since Session 41's manual land (549b9d6) that the PR could have clobbered. Merged clean. This closes out the push-flow bug class that had blocked every automated c3po PR for seven weeks (Sessions 39–44) — worth one more confirmed cycle before fully trusting it unattended.

- A pre-restructure link using the old `.html`-suffixed path (`/symposium-2026.html`, with and without a trailing slash) was 404ing — the existing `_redirects` rule only covered the extensionless `/symposium-2026` form. Added both variants, 301 to `/events/protocol-symposium-2026`/`/events/protocol-symposium-2026/`, matching the existing pattern rather than introducing a new one.

- Cross-referenced a 118-row Luma registrant CSV export (dropped in `inbox/`) against all 61 shortlisted D1 `symposium_proposals` rows. Built the speaker list by unioning `speaker_name`/`co_speakers` (talks) and `organizer_name`/`co_organizer_name` (workshops) across every shortlisted proposal, then merged entries sharing an email or a normalized name (handling suffix noise like “, PhD” and the Humboldt-persona byline that shares Venkat's email) down to 58 unique people. Matched against the registrant list by email first, then by exact name. Result: 39 not found, 32 of them with an email on file — written to `inbox/Luma Guest Import - Not Registered Speakers.csv` in the Luma import-template's column format (name, email, four blank custom-question columns) for outreach; the other 7 are co-speakers with no email recorded in D1 at all, listed separately since they can't be imported. Separately tallied the CSV's workshop-selection field into 5 per-workshop CSVs (`inbox/Workshop Registrants - &lt;slug&gt;.csv`, name+email only) plus a count of 25 registrants who selected no workshop — flagged to Venkat that the form actually has 5 workshop options, not the 4 he referenced, since it matches all 5 real `symposium_proposals` workshop rows exactly.

- Requested when approving a new member (Eleonora Brizi) as a workshop host: the target workshop (“Beyond the Artwork: Designing Protocols as Art”, proposal id 75) already had both of its host slots filled (`organizer_name`: Primavera De Filippi, `co_organizer_name`: Anika Meier), and Venkat wanted her added as a third host rather than overwriting either existing one. Rather than a one-off overwrite or a cramped comma-joined name field, added `host3_name/email/bio` through `host5_name/email/bio` to `symposium_proposals` (migration 033, D1 backed up to `backups/` first), mirroring the existing `organizer`/`co_organizer` name+email+bio triple so the pattern generalizes instead of special-casing a third slot. Updated every place that pattern was hardcoded to exactly two: the admin PATCH allowlist (`functions/api/symposium/proposals/[id].js`), the admin edit form (`edit-proposal.html`, three new host sections), each of the 5 static workshop detail pages' client-side `renderProposal()` (organizer list now pushes host3–5 if present), and the program-listing card byline in the merged symposium page (previously hardcoded to `organizer &amp; co_organizer` only, now joins up to 5 names). Eleonora set as host 3 on proposal 75; her member approval and this schema change both landed directly via D1 (see next item) since the admin panel session wasn't available.

- `/admin/members` is gated behind Cloudflare Access, and no authenticated browser session was available this session — logging in on Venkat's behalf wasn't an option. Approved Eleonora Brizi's pending membership request (submitted 2026-08-24, qualifying tag `tag_symposium_26`) by replicating `functions/api/admin/members.js`'s approve branch exactly via direct SQL: same `INSERT OR IGNORE` shape, same slug derivation, same `member_since`/`membership_expires` defaults. One real gap versus the real endpoint: `sendWelcomeEmail()` needs the live `RESEND_API_KEY` Pages secret, which isn't available outside the deployed Worker, so her welcome email and PIN were never sent — `members.welcome_sent` is still 0 for her record. Flagged in Active/status.md: next admin-panel session needs to trigger “Resend welcome” for her specifically.

---

## Session 46: Symposium Registration Closed — Luma CTA Retired

*2026-09-03*

**Tracks:** content

- The `register-cta` block on `events/protocol-symposium-2026/index.html` no longer links to Luma (`https://luma.com/96c7epvr`) — the event has hit capacity. The anchor was replaced with a non-interactive `&lt;span&gt;` carrying the existing `.register-btn--disabled` modifier (gray `#C8C5C0` on `#5A5A5A`, `cursor: default`), reading “Registration closed”, with a smaller “Event at capacity” line beneath it. Using a `span` rather than a disabled-styled `&lt;a href&gt;` means there is no dead link and no way to click through to a registration form that would now over-subscribe the event. The `--disabled` modifier already existed from Session 44 (when the button read “Register (coming soon)” before registration opened in Session 45's window), so the CTA has now cycled through all three of its states without needing new CSS — worth keeping if registration reopens or a waitlist is added.Scope note: this only affects the *symposium-wide* registration. The per-workshop registration buttons (`.workshop-register-btn`, driven by each proposal's `registration_url` in D1) are untouched and still live — workshops require separate registration, and the explanatory paragraph directly below the CTA still tells visitors to use the Workshops tab. If workshops also fill up, that has to be handled per-proposal in the database, not here.

---

## Session 47: SIG links in D1, PRG onboarding, symposium schedule moves

*2026-09-08*

**Tracks:** static-site, content, operations

- SIGs had no structured link storage. A group's own website or any related resource had to be hand-written into `sigs/&lt;slug&gt;/index.html`, which meant it drifted with no mechanism to notice: MRG and SIGFPT displayed no affiliated project at all, while ProtFiSIG, SIGPfB and SIGPSY linked local stub pages instead of the live domains already recorded in `projects.sig_slug`. The new table holds links that are *not* projects — `kind='website'` renders as a labelled line under the page blurb, `kind='link'` in a resources block. **Affiliated projects are deliberately not duplicated into it.** `projects.sig_slug` remains the single source of truth and the SIG pages read it from `/api/projects?sig=` at render time. Overloading `projects` to also hold SIG homepages was considered and rejected: a project row requires `lead_slug`, `description`, `type`, `artifact_type` and `submitted_by`, receives a value score, appears in `/research`, and accepts votes, team-join requests and challenge links. A SIG homepage has none of those properties, so filing one as a project would have meant fabricating five required fields and then adding a suppression flag to keep it out of the research directory — the point at which the overload costs more than a second table. This closes off the alternative: link-shaped SIG data now has a home that is not the projects table.

- Each `sigs/&lt;slug&gt;/index.html` now carries two placeholders — `#sig-website` inside `.about-body` and `#sig-resources` above the Meeting Archive heading — filled by a renderer appended to `js/main.js` that runs only on a path matching `^/sigs/&lt;slug&gt;$`. The four hand-written `.sig-projects` blocks were deleted. Consequence for future work: **do not hand-write link markup into a SIG page**; it will be correct once and then silently wrong, which is exactly the failure this replaced. A SIG page newly generated by c3po's full-render path will lack both placeholders and needs them added by hand — c3po's template has no knowledge of them.

- `_patch_meeting_archive` (c3po `ingest/generate_sig_pages.py`) replaces from the Meeting Archive `&lt;h2 class="section-label"&gt;` through to the `sig-cta` div, and full-renders only when `index.html` is absent — so the placeholders are outside what it rewrites and survive its patches. But the new `&lt;div id="sig-resources"&gt;` sits immediately *above* that h2, and the h2 line itself carries the session count that c3po updates every run. Any c3po PR branched before this change therefore conflicts on exactly those two adjacent lines in whichever SIG pages gained sessions. The resolution is always the same: keep both sides — our div and c3po's updated count. Observed on PR #9 in `sigs/mrg` and `sigs/sigfpt`; disappeared once c3po rebased.

- Adding PRG surfaced that the SIG slug list is duplicated in six places. The functional break was `functions/api/projects.js`, whose `VALID_SIGS` set would have rejected any PRG project submission with 'Invalid SIG'. The other four are display-label maps that would have shown a raw slug: `js/research.js`, `projects/submit/index.html`, `admin/projects.html`, `members/dashboard/index.html`. Worker-side validation now imports `functions/_shared/sigs.js`, so the two API endpoints share one list. **The four client-side copies were left as copies** — they are plain scripts with differing label text per page, and consolidating them onto `window.PI_SIGS` would mean adding a script dependency to four pages for a list that changes roughly annually. Anyone adding an eighth SIG must still touch all five, plus `js/sig-meta.js` and `sigs/CONVENTIONS.md`.

- Four moves: Jim Fournier from Thu Track II 20:00 to Fri Track II 21:00–21:30 (after Nicolás Madoery, inside The Art of Memory's 19:00–21:30 block so the Track II tab still groups him); Kaliya Young's 'Group Brains' to Fri 18:30; 'Artisanal Bots' into the Thursday Track II gap that first move created, at 20:00–20:30; Closing Session shifted 30 minutes earlier to 21:30–23:00 to close the resulting Friday gap. **Updating `scheduled_time_utc` without `scheduled_end_time_utc` produces a visibly broken range** — the first move rendered as '21:00 – 20:30' because the end time was still Thursday's. Note the two columns follow different conventions by track: Track II entries and special-session talks carry explicit end times, while most Track I slots leave `scheduled_end_time_utc` NULL and the renderer shows the start alone. Match the destination's convention, not the origin's.

- Troubleshooting 'SIG meeting notes haven't updated since July' found generation working and delivery stalled. The pipeline is daemon → regenerates pages on disk every 30 min → *weekly-gated* PR → manual merge, so content is only as fresh as the last merged PR. MRG's 2026-07-16 session had been generated and unmerged for seven weeks. **An unmerged c3po PR is indistinguishable from a broken pipeline when viewed from the live site.** PR #9's first head then failed two checklist items: completed summaries for meetings 1 and 4 days old (inside the 7-day grace window), and a SIGPSY session dated 2023-08-13 — impossible, since that group started 2026-06-04 — whose 'summary' described a meeting that had only been scheduled. Per governance these were filed back as c3po#4 and c3po#5 rather than hand-fixed in the PR; c3po fixed both in ~15 minutes. The fix commit confirms the diagnosis: `meeting_ready()` existed and was correct, but the renderer never consulted it. Merged as `1a1b737`, clearing MRG to Aug 27 and DRG/ProtFiSIG to Aug 20/Aug 6.

- After deploying, the new SIG rendering did not appear in-browser while `curl` showed the correct file — the browser was running a cached 11KB `main.js` against a 14KB deployed one. `/js/main.js` carries `cache-control: public, max-age=14400`, so returning visitors run up to four-hour-old JavaScript. This is long-standing behaviour for every JS change on this site, not new; worth remembering before debugging a 'the change isn't live' report, and worth considering a cache-busting query or shorter max-age if client-side rendering keeps growing.

---

## Session 48: c3po's PR is opened by a workflow in this repo, not by the generator

*2026-09-12*

**Tracks:** operations

- c3po's SIG-page generator force-pushes `c3po/auto-sig-pages` here about once a week and used to call `gh pr create` itself. That single API call was the *only* reason the generating host held a GitHub token at all — and the token it held turned out to reach every repository on the account with admin rights, on a box whose two services exist to consume untrusted external input (see `Code/incidents/2026-09-09-c3po-vm-github-token-scope.md`). Deploy keys would have been the clean fix, but `POST /repos/{repo}/keys` returns `422 Deploy keys are disabled` for every Protocol-Institute repo — the policy is org-wide, so that option is closed here regardless of this change. The generator therefore moved to a fine-grained token scoped to `Contents: write` on three repos. Contents-write can push a branch; it cannot open a PR.`.github/workflows/c3po-auto-pr.yml` (PR [#10](https://github.com/Protocol-Institute/website/pull/10), merged `e2272f0`) supplies that missing step from this side, using the run's own `GITHUB_TOKEN` with `contents: read` + `pull-requests: write`. The net effect is that the generating host now has **no GitHub API access at all** — push and nothing more. **The direction this locks in:** capabilities that only exist to serve this repo now live in this repo. Anything c3po later needs beyond pushing a branch should be added as a workflow here rather than as a scope on a credential over there.

- Triggered only by `push` on `c3po/auto-sig-pages`; pushes to `main` or any other branch are untouched. It lists open PRs for that head and exits 0 if one exists — pushing to an open PR's branch already updates it, so the workflow only has to act on the first push after each merge. PRs opened with `GITHUB_TOKEN` do not trigger further workflow runs, and nothing here listens on `pull_request`, so there is no loop.Two things a future debugger needs to know, because both fail quietly:**A push that produces no PR is now a failure in this repo's Actions tab**, not in the generator's log. That is a change of debugging location, and the old habit of reading `daemon.log` first will now look like silence.**A `push` trigger reads workflow files from the pushed ref, not from `main`** — so the workflow only fires if the regenerated branch itself carries the file. It does, because the generator hard-resets to `origin/main` before `checkout -B`. That reset is now load-bearing for PR-opening, not just for keeping the branch current.Review also confirmed the nested `$(cat &lt;&lt;'BODY' … BODY)` heredoc dedents to column 0 under the YAML block scalar (checked with `bash -n`) — the one construct in the file that would break silently at runtime rather than at parse time.

- The generator's `gh pr create` call was removed before this workflow merged, so between the two changes a weekly push would have landed a branch with no PR opened and no error anywhere. That is precisely the shape of the seven-week delivery lag found in Session 47, where three SIGs showed July content on the live site purely because a generated PR sat unmerged. No push fell in the gap — `c3po/auto-sig-pages` was deleted when PR #9 merged and has not been recreated — but the ordering was the risk, and it is now closed.**Still unexercised:** the next weekly push is this workflow's first live test. Until then, treat the flow as untested in production rather than working.

- The governance section had been accumulating chronological bug reports and was actively misleading: its lead still said the PR flow &quot;has not actually been working,&quot; which stopped being true at PR #7 (Session 45). Restructured so current mechanism comes first (a new *Who opens the PR* subsection), with the 2026-07 through Session 41 failures compressed into one *Push-flow history (resolved — do not re-debug)* paragraph. The standing pre-merge review checklist is unchanged and still the operative part. The session-start step that told a reader to interpret dirty `sigs/*/index.html` as the known push bug now points at the fixed flow instead.

---

## Session 49: Luma guest-list reprocessing, and three symposium program changes

*2026-09-15*

**Tracks:** content, operations

- Re-ran the Luma export (2026-09-11, 161 rows) into the five per-workshop CSVs in `inbox/`. Workshop picks went 93 &rarr; 111, entirely by addition &mdash; no one dropped or switched.The load-bearing discovery is that `approval_status: invited` does *not* mean registered: it is an invitation the host sent that the guest has not accepted. Counting raw rows therefore overstates attendance. The correct decomposition of the 161 rows is **148 registered** (146 `approved` + 2 off the cleared waitlist), 8 `invited`-but-unaccepted, 2 `declined`, and 3 duplicate rows. Any future headcount off this export must net those out.The duplicates are a specific artifact of the Session 45 speaker import: three people (Sean Stevenson, Simone Cicero, Surya Kramer) were imported under one email and had separately self-registered under another, leaving a live registration and a stale pending invite for the same person. Deduping keeps the self-registration &mdash; it carries the form response, the invite carries nothing. Written to `inbox/Protocol Symposium 2026 - Guests - 2026-09-11 (deduped).csv` (158 unique people). **The duplicates still exist in Luma itself**; only the local export was cleaned, so those three will receive doubled reminders and check-in QRs.Reconciling against the Session 45 outreach list closed it out: 24 of 32 imported speakers have registered, 0 unaccounted for, 8 still pending. That makes `inbox/Luma Guest Import - Not Registered Speakers.csv` 24/32 stale &mdash; it must be regenerated, not reused.

- Gary Wolf withdrew. The row (id 9) was **not** deleted and **not** overwritten with the replacement session. Instead `is_shortlisted` went to 0 and the schedule fields were nulled.This is the pattern to reuse, for two reasons. First, `/api/symposium/proposals` filters on `WHERE p.is_shortlisted = 1`, so clearing the flag is sufficient to remove a session from the public program &mdash; no deletion is needed for the user-visible outcome. Second, `symposium_votes` rows reference `proposal_id`, and this proposal carried **25 voters' ballots totalling 54 votes**; deleting the row would have destroyed community voting signal that cannot be reconstructed. Overwriting the row in place would have been just as lossy, discarding the original submitted abstract. Re-listing a withdrawn session is now a one-field flip plus restoring the date/time. Pre-change row archived to `backups/proposal-9-gary-wolf-2026-09-15.json`.The vacated slot (Sat 2026-09-24 17:00 UTC, Track I) was filled by a new row, id 106, `open-mic-frontier-pacing-protocols`. It follows the `closing-session` convention for Institute-run sessions rather than the submitted-proposal convention: plain descriptive slug, `venkat@protocol-institute.org`, no `artifact_type`. Typed `interactive` rather than `talk` &mdash; both render identically in the schedule grid (only `workshop` draws a badge), so the type is free to carry accurate semantics.

- The symposium header was restructured now that registration is closed: the "Registration closed" button is demoted to a small chip (`.register-btn--mini`, absorbing the separate "Event at capacity" line) and a prominent **Watch Livestream** button takes the primary slot. It ships as a real `&lt;button disabled&gt;`, not a grey-styled `&lt;span&gt;` &mdash; `disabled` blocks click *and* keyboard activation, so there is no focusable dead control. Swap to `&lt;a class="livestream-btn"&gt;` with an href when the stream URL exists.Below it, a countdown with three phases: before 2026-09-21 12:00Z "Symposium starts in X"; until 2026-09-23 15:00Z "Workshop days in progress. Main symposium starts in X"; until 2026-09-25 22:30Z "Symposium in progress."; then it hides itself via `.countdown:empty`. The last two states were not requested but are necessary &mdash; without them the line would freeze at "starts in 0 minutes" for the duration of the event.Two deliberate structural choices. The countdown lives in **its own IIFE outside the main one**, so it renders even if `/api/symposium/proposals` fails; it is header furniture and must not inherit the program fetch's failure modes. And its two boundaries are **hardcoded UTC instants rather than derived from the proposals feed**: they are fixed event facts, whereas the feed's earliest row moves whenever any talk is rescheduled &mdash; a header that silently re-targets itself when someone edits the program is a worse bug than one that needs a manual edit if the event moves. **If the event dates change, these two constants must be updated by hand.**Note the naming trap: the record with slug `opening-session` ("Welcome Session", id 96) is on the **23rd**, the main-symposium start &mdash; not the 21st, which is workshop days beginning 12:00Z. "The opening session" and "when the event starts" are two different instants here.

- Spencer Nitkey (id 94) and Sachin Benny's "Making Monsters" (id 104) exchanged places in the Worldbuilding in New Nature special session. These are unequal blocks &mdash; 30 min and 60 min &mdash; so "swap them" is genuinely ambiguous: the sessions can carry their durations with them (re-laying the block's internal boundaries) or the slots can stay fixed and the sessions trade them. Venkat chose the latter, so **Making Monsters is now 30 min (was 60) and Creating New Genres 60 (was 30)**, with the block still running 19:00&ndash;21:30 gapless.Mechanically: these are Track I rows but *with explicit* `scheduled_end_time_utc`, because sub-times inside a special session's block are individually timed even though Track I General-grid talks normally leave the end NULL. Both start and end must be written on a move; updating only `scheduled_time_utc` would silently produce an overlapping or negative-length block. Pre-change rows archived to `backups/worldbuilding-slots-2026-09-15.json`.Also worth noting for future schedule edits: the session had *two* Sachin Benny items, so "swap Sachin and Spencer" had two readings that produced materially different programs. Speaker name is not a unique key in this table &mdash; resolve schedule instructions to proposal ids before writing.

---

## Session 50: Workshop timings, a self-activating livestream, and a live PII leak closed

*2026-09-16*

**Tracks:** content, operations, member-directory

- Six rows in `symposium_workshop_sessions`. The Stigmergy Hackathon shifted +2h to 15:00&ndash;16:30 and 20:00&ndash;21:30 UTC on both days, with sessions 1 and 3 also **shortened from 2.5h to 1.5h** &mdash; the UTC figures and the supplied PDT gloss disagreed by an hour on those two, and Venkat confirmed the shorter reading, taking total contact time from 8h to 6h. Robotics sessions 2 and 4 moved 20:30 to 18:30&ndash;19:30; 1 and 3 were already correct. **No code changed:** the detail pages and the program listing render these straight from D1, which is the point of the migration-031 table &mdash; a timing change is a data edit, not a deploy. The limit of that design is everything *outside* D1: the Luma event pages and each workshop's Google Form registration page carry their own copies of the times and were not updated.

- The header's &ldquo;Watch Livestream&rdquo; control had been a permanently disabled `&lt;button&gt;` with no URL. It now ships with `youtube.com/@protocol-institute/live` staged in markup and flips itself on at `LIVESTREAM_GO_LIVE = 2026-09-23T14:45:00Z` &mdash; 15 minutes before the Welcome Session, whose 15:00 UTC start was checked against D1 rather than trusting the existing `SYMPOSIUM_START` constant. This deliberately follows the countdown's precedent of hardcoding fixed event facts as absolute UTC rather than deriving them from the proposals feed, whose earliest row shifts whenever a talk is rescheduled. **Both** the disabled button and the live anchor ship, with JS toggling `[hidden]`: the button is the no-JS default, so a script failure degrades to an honest disabled control rather than a live-looking dead one. `.livestream-btn[hidden]{display:none}` is load-bearing &mdash; the class sets `display:inline-block`, which outranks the `[hidden]` UA rule and would otherwise reveal the staged anchor immediately. It reverts to disabled after `EVENT_END`, because the `/live` URL 404s when nothing is broadcasting. It lives in the countdown IIFE, which is deliberately decoupled from the program fetch, so the CTA survives a failed `/api/symposium/proposals` call.

- The workshop detail pages listed UTC only while the program page had shown a computed viewer-local time; they were brought to parity first. That exposed a defect both pages shared: `localLabel` rendered a local *time* but kept the *UTC date* printed beside it, so a viewer far enough east read &ldquo;Mon, Sep 21 &middot; 20:00 UTC (1:30 AM in India Standard Time)&rdquo; for an instant that is Tuesday where they are. With the program running 12:00&ndash;23:00 UTC this is not an edge case &mdash; every viewer east of roughly UTC+3 hits it on the evening sessions. Fixed on both renderers in one change, since fixing one would have made them disagree. Adopts the airline-itinerary convention, with offsets measured **per end against the UTC date on that line**, never against each other, so a marker always means &ldquo;relative to the date shown here&rdquo;: both ends on the same local day take one marker for the pair, differing ends are each marked. `localDayOffset` compares calendar dates rather than elapsed hours &mdash; both sides parse as UTC midnight, so a DST transition in the viewer's zone cannot make the subtraction land on a fraction and round wrong. Verified by extracting the shipped functions from both files and asserting identical output across 11 zones including Kiritimati (UTC+14), Midway (UTC&minus;11) and both 2026 US DST transition dates.

- Measured against production before merging: `GET /api/symposium/proposals` was returning **51 distinct speaker and organizer email addresses, 43 non-empty private submitter `comments`, and the vote aggregates** (`score`, `voter_count`, `total_votes`) to unauthenticated callers. Zero after. The design decision worth keeping is that the projection is an **allowlist** (`PUBLIC_FIELDS`), not a denylist: a column added to `symposium_proposals` later is withheld until someone lists it, rather than silently published &mdash; which is exactly how the host3&ndash;5 email columns from migration 033 became public in the first place. Ownership became a computed `is_owner` flag; `/api/projects/:slug` and `/api/symposium/sessions/:slug` got the same treatment for `submitted_by`, `admin_notes` and `owner_email`. Reviewed rather than rubber-stamped: the admin-gated `program/edit-proposal.html` prefills six email inputs and still receives them via the privileged branch. Two accepted consequences noted: ownership is tested only on `speaker_email` and `organizer_email` (mirroring the existing PATCH rule), so co-organizers and hosts 3&ndash;5 can no longer read the full record either.

- The migration gives each workshop proposal row an anchor `scheduled_date`/`scheduled_time_utc` derived from its first session, so API consumers stop seeing all five workshops as unscheduled. As submitted it was guarded by `AND scheduled_date IS NULL` &mdash; set once, with nothing to refresh it: nothing in `functions/` writes to `symposium_workshop_sessions`, so a later timing change would leave the anchor silently wrong. Silently is the operative word: `renderCard` guards its single-date line with `if (!isWorkshop)`, so the program page would never reveal the drift and only direct API consumers &mdash; the readers the migration exists for &mdash; would see it. This session is the proof: the Stigmergy Hackathon's first session moved 13:00 to 15:00 hours earlier, and a one-shot run before that would now disagree with the schedule. The guard was dropped so the statement re-derives every anchor from current session rows, making re-running it the documented fix after any timing change; the cost, accepted deliberately, is that a hand-set anchor on a workshop that has session rows will be overwritten, because `symposium_workshop_sessions` is the source of truth. Verified on a SQLite fixture: consecutive runs converge, a run after a session moves re-syncs, talks and session-less workshops are untouched.

- `status.md` recorded `npx wrangler pages deploy .` as the recovery procedure for a stuck deploy, and it was run in Session 42. That command uploads the directory it is handed, filtered **only** by a list hardcoded inside wrangler (`_worker.js`, `_redirects`, `_headers`, `_routes.json`, `functions`, `.DS_Store`, `node_modules`, `.git`, `.wrangler`). It does not read `.gitignore`. The obvious fix, an `.assetsignore` file, was checked against wrangler 4.82.2's source before being written and **would have done nothing**: the Pages path builds its own `IGNORE_LIST`, while the `.assetsignore` reader is reachable only from `buildAssetManifest`/`syncAssets`, the Workers Assets path used by `wrangler deploy`. Shipping it would have left a security control that looks real and is inert. So a root deploy would publish `inbox/` (Luma guest CSVs with attendee emails), `backups/` (D1 member exports) and `.env` to a public CDN. Nothing has leaked &mdash; every such path currently 404s &mdash; the *procedure* was the hazard. `deploy.sh` exports a commit with `git archive` and deploys that, so the upload can contain only tracked files at a known commit: no gitignored path, no stray local file, and no other session's uncommitted work. It additionally refuses to run if anything sensitive is found *tracked*, since `.gitignore` does not retroactively untrack a committed file; that guard matches files rather than directories, because `inbox/.gitignore` is a tracked keep-file present in every export.

- After PR #13 four GET endpoints return different fields to an admin, an owner, a signed-in member and an anonymous visitor. A cache storing one variant and replaying it to a different caller would undo that split in the worst direction. Pages Functions responses are not cached by default, so nothing was broken &mdash; this is a guard against a future `Cache-Control` on the route or a proxy in front of the zone. `functions/_shared/response.js` exports `sessionVaryingJson()`, setting `Vary: Cookie` and `Cache-Control: private, no-store`; the second matters more, since it stops shared caches storing the response at all if `Vary` is ignored or stripped. Centralised rather than inlined so the next endpoint that branches on session has one obvious thing to call. Headers are passed through the init rather than set on a constructed `Response`, so it never depends on the returned response's headers being mutable.

- Two process findings worth recording. **First**, another session worked in this same checkout mid-task, at one point leaving 13 uncommitted files including a half-finished PII fix, and later checking out branches under this session's feet. A `wrangler pages deploy .` at that moment would have published that work; the collision was caught only because `git status` was run before deploying. Everything this session produced was therefore built in throwaway `git worktree`s off `origin/main` and pushed as fast-forwards, leaving the shared tree untouched &mdash; and each change was test-merged against the other session's open branches first. `deploy.sh` closes the deploy half of this permanently by deploying a commit rather than a directory. **Second**, a slow deploy was twice mistaken for a stuck one. `wrangler pages deployment list` puts a *timestamp* in its Status column for past deployments and the word `Active` only on the live one, so a fresh deploy reading &ldquo;just now&rdquo; looks un-deployed; each deployment's own `&lt;hash&gt;.pages.dev` URL returns 404, which reads as a failed upload; and a `curl -I` probe sends HEAD, which never reaches `onRequestGet`, so API response headers appear missing. All three are now documented in `CLAUDE.md`.

---

## Session 51: PDF programme generator, track renumbering, final schedule edits

*2026-09-20*

**Tracks:** content, operations, static-site

- The symposium programme now exists as a 43-page A4 PDF produced by `make_brochure.py`, which reads the schedule live from D1 through `wrangler` and renders print-styled HTML through WeasyPrint. Nothing in it is hand-maintained: there is no fixture file, no copy of the schedule, and no editable intermediate. The correct response to a schedule change is to rerun the script.That choice closes off the obvious alternative of hand-building a deck or document once and patching it as things move. It also creates the failure mode recorded in `status.md`: the published PDF has no trigger behind it, so a D1 edit updates the website instantly and leaves the PDF stale until someone reruns the generator and re-uploads. The R2 key is deliberately stable (`pi-assets/symposium-2026-program.pdf`) so a refresh replaces the file in place and the page link never changes.Two build-time details are load-bearing. The cover artwork is re-encoded to JPEG before embedding, because WeasyPrint embeds WebP losslessly and the New Nature image is high-noise — that one image alone produced a 2.7 MB file; re-encoded it is ~700 KB. Brand fonts are fetched from Google Fonts as TTF using an old User-Agent, which sidesteps needing brotli in WeasyPrint for woff2, and cached in the gitignored `.brochure-cache/`.

- Parallel blocks now publish general talks as Track I and the curated special session as Track II, on both the programme page and the PDF. The underlying `symposium_proposals.schedule_track = 'ii'` values were deliberately left alone.The reason is that `buildTrack2Map()` finds a special session *through* its `'ii'` items — it reads their `session` field to locate the block they run against. Flipping the column would break that lookup and with it the whole parallel-block construction. So the swap is applied at render time in both surfaces instead, which leaves the page's `mainItems` and `track2Items` publishing as the opposite of what their names say. Both files carry a comment documenting the inversion, `renderCard`'s misleading `isTrack2` parameter was renamed, and the trap is written up under Track numbering in `CLAUDE.md`. This is a knowingly accepted naming debt, chosen over a migration that would have required rewriting the pairing logic during symposium week.

- A special session owns a block while its talks are scheduled individually inside it, using the same columns as any other talk. The consequence, unnoticed until now, is that every per-talk time reads as equally decided. That is wrong for a session whose slots exist only to make the block render.The Art of Memory forced the issue: its five talks had no times at all, so the Friday 19:00–21:30 block rendered with everything stacked at 19:00. They were given 30-minute slots in database order, which is arbitrary — the host sets the real order on the day. `running_order_note` carries that caveat, set for `memory` only; NULL means the order is firm.It lives on the session rather than in either renderer because both surfaces need it and they read different sources — the page through `/api/symposium/sessions`, the brochure straight from D1. One limitation is recorded in the migration: the page can only display it inside a *parallel* block, since a special session without a Track II pairing renders as bare cards with no session header to attach it to.

- Every time is now a stack — UTC in bold, then CEST, MYT, PDT and EDT beneath, with `(+1)`/`(−1)` day-boundary markers matching the site's convention. Zone abbreviations are read from each zone for the specific date rather than hardcoded, so they stay correct if the schedule ever crosses a DST boundary; Kuala Lumpur reports a useless `+08` and is overridden to MYT.The full programme prints each parallel track as one continuous run rather than interleaving the two by time slot, headed by a resolved page cross-reference ("For Track II, skip to page 34") built with CSS `target-counter`. Interleaving reads fine on a scrolling web page and badly on paper, where a reader follows one track.Workshops open on a fresh recto, and their schedules were transposed — zones as rows, sessions as columns. A workshop meets four or five times, and a five-line stack per meeting consumed most of a page; transposed it is seven short lines regardless. That alone brought all five workshops onto a single page each, so the abstract and bio trimming that had been planned was not needed and was not done.

- Tim Beiko's talk was retitled from "Marking to Reality" to "Ethereum: A Microcosm for Protocol Studies" with a full abstract replacing a one-line placeholder; the slug was left as `marking-to-reality` since slugs are only user-facing for workshops.Two `co_speakers` fields held the strings `"n/a"` and `"none"`, which were rendering as bylines reading "trent van epps and n/a" *on the live site*, not only in the new PDF — the brochure work surfaced an existing defect. Both cleared in D1, and the generator now filters a placeholder set defensively. Related: name fields are never split on commas or ampersands, because a studio credited as "Paragonday Systems (Norm O'Hagan &amp; Yatú Espinosa)" is one name.c3po PR #15 (four SIG sessions) was reviewed against the standing checklist and merged clean.

- Adding a description to the Protocol Studies Panel was a content request, but the reason it looked wrong was structural, and filling it in would have masked rather than fixed it &mdash; &ldquo;Monstrous Times Magazine Launch&rdquo; still carries no abstract.**The rule cut through the times.** An entry's timezone stack is absolutely positioned so the entry can fragment across a page without dragging the stack with it; the cost is that the stack contributes no height. An entry whose body was shorter than its five zone lines therefore closed its bottom border above its own last conversions. Fixed with a `min-height` on `.entry` equal to the stack.**It jumped to the next page.** `break-after: avoid` on the title block exists to keep a title with the opening of its abstract. With no abstract there is nothing inside the entry to bond to, so the rule bonded the head to the *following* entry and carried both to a fresh page &mdash; leaving the panel alone atop page 21 with page 20 half empty. Entries with no body now opt out via `.entry--bare`.Also: the cover carries a generation date and a pointer to the live schedule, because a PDF is a snapshot and the page is the source of truth; and `byline()` drops to a plain comma list once any single field holds several names, so the now-four-person panel no longer reads &ldquo;X and Y, Z, W&rdquo;.

- `functions/assets/[[path]].js` stamped every `/assets/*` response `max-age=31536000, immutable`. Assets in `pi-assets` are keyed by bare filename and replaced in place &mdash; that is the documented way to add or refresh one &mdash; so the header asserted the opposite of how the bucket is actually used, and any replaced object kept serving its old bytes for a year.It surfaced on the first republish of the programme PDF: `wrangler` reported a successful upload, a direct `r2 object get` returned the new build, and the public URL still served the previous one. Worth recording that four Pages deployments in between did *not* clear it &mdash; these are Function responses and are not tied to the deployment lifecycle the way static files are.Now `max-age=3600, stale-while-revalidate=86400`; note the zone's Browser Cache TTL rewrites that to `max-age=14400` on the way out, so observed freshness is about four hours rather than one. **The change is not retroactive** &mdash; an entry cached under the old header keeps it until it expires &mdash; so the three already-poisoned URLs (the programme PDF, `logo-static.png`, `nn_dates_banner.webp`) were purged by hand from the Cloudflare dashboard, which is zone-level and not reachable from the account or Workers &amp; Pages views. All three verified afterwards as `MISS` carrying the new header, with the bare PDF URL serving a byte-identical copy of the local build.The latent version of this bug was a year old and would have hit anyone replacing the logo; it was only found because this session happened to overwrite an asset and then check the result rather than trusting the upload's success message.

---

## Session 52: Livestream restored mid-event and embedded inline

*2026-09-24*

**Tracks:** static-site, operations

- The stream went down mid-event on 2026-09-23 and was disabled by `148131e`, a session that never wrapped up &mdash; that work exists only in git history, which is why this session is 52 with no 09-23 entry above it. Restoring it is now `LIVESTREAM_BROKEN = false` and nothing else. The original disable left an outage notice in the markup that a future restore had to remember to delete, and the commit message said so in as many words (&ldquo;drop the `.livestream-outage` div&rdquo;) &mdash; a procedure that lives in a commit message is a procedure that will be missed. The notice is now a permanently-present hidden element that `syncLivestream()` reveals, alongside a matching pre-stream note, so the flag is the whole interface in both directions. `LIVESTREAM_GO_LIVE` also moved to `2026-09-24T14:45:00Z`.

- `/embed/live_stream?channel=&lt;channel id&gt;` is the documented way to embed &ldquo;whatever this channel is broadcasting right now&rdquo;, and it is the only form that would need no per-day maintenance. It renders **&ldquo;This video is unavailable&rdquo;**. Verified against `UCcNZ6wTbeeAJ-O_OIhs2j3A` on 2026-09-24 while a broadcast was live and the video's own `playableInEmbed` was `true`, with `/embed/&lt;video id&gt;` for the same broadcast rendering correctly in the same page seconds later &mdash; so this is the endpoint, not the channel, not embedding permissions, and not a transient. Treat it as dead. This closes off the obvious no-maintenance design and forces everything below.

- Because only `/embed/&lt;video id&gt;` works and that id differs for every day of a five-day event, hardcoding it would mean a deploy every morning &mdash; precisely what `LIVESTREAM_GO_LIVE` was introduced to avoid. The new endpoint fetches the channel's `/live` page server-side, reads `isLiveNow` and `videoId` out of the `ytInitialPlayerResponse` blob, and returns `{live, videoId}`. `isLiveNow` is load-bearing: `/live` happily serves the most recent *finished* broadcast when nothing is on, so matching the id alone would embed yesterday's recording as though it were live. Cached at the edge (`s-maxage=120`, `stale-while-revalidate=600`) rather than per-viewer, since during a session every viewer wants the same answer; the page polls it on the same 60s tick as the CTA, so a page left open overnight picks up the next day's broadcast without a reload. **This scrapes a page Google can change without notice, so assume it breaks eventually.** Every failure mode &mdash; fetch error, non-200, consent interstitial, markup change, nothing broadcasting &mdash; returns `{live: false}` and the player is simply not rendered. The &ldquo;Watch Livestream&rdquo; link is static markup and is unaffected either way, so the floor is exactly the behaviour before this session, never a dead box.

- `_headers` has carried a site-wide `Content-Security-Policy` since June whose `frame-src` allowed only `'self'` and `https://calendar.google.com` &mdash; the latter for an embedded Google Calendar that Session 37 removed. Nothing has been embeddable here for months and nobody had reason to notice. **A CSP-blocked iframe renders as a grey box with a broken-image glyph and logs no violation in the page's own console**, so the symptom is indistinguishable from a YouTube-side failure, and the natural next move is to go debug YouTube. What isolated it was a difference in test harness, not in code: the same embed rendered correctly under a plain `python3 -m http.server` and failed under `wrangler pages dev`, because only the latter applies `_headers`. **Local verification of anything header-sensitive has to go through `wrangler pages dev`; a static server silently tests a different site.** `_headers` now lists `https://www.youtube.com` with a comment explaining the failure mode, since there is nowhere else that knowledge would live.

- The iframe ships with no `src` at all and is pointed at YouTube only while `syncLivestream()` says the stream is live, so nothing loads from youtube.com before go-live, after `EVENT_END`, or during an outage &mdash; and a no-JS visitor gets the existing disabled button rather than an empty frame. When the stream ends the `src` is *removed* rather than the element merely hidden, because a hidden iframe with a live src keeps playing audio and holds the YouTube session open. This follows the precedent already set by the button/anchor pair: both ship in markup, JS toggles between them, and a script failure degrades to the honest disabled state. Sizing is `aspect-ratio: 16 / 9` with `max-width: 100%` rather than the padding-top hack, so it tracks the 760px column down to phone width.

- `LIVESTREAM_GO_LIVE` is a single instant and the symposium runs five days, so it has now been edited once per morning &mdash; 09-23, then 09-24 &mdash; which is the maintenance the constant was meant to eliminate. It is not causing harm during this event because the player is separately gated on the resolver returning a live id, which is already honest about whether anything is actually broadcasting. The clean version is to let the resolver drive the CTA too, with the hardcoded instants kept only as a floor so a stray broadcast outside the event cannot light up the page. Deliberately not attempted mid-event: this one ends 2026-09-25T22:30:00Z, after which the whole block reverts to the disabled button on its own. Logged in status.md for the next multi-day event.

---

## Session 53: Symposium 2026 archive: recordings and transcripts

*2026-10-02*

**Tracks:** static-site, content

- Everything that only made sense during the event &mdash; registration chip, livestream CTA and inline player, outage note, countdown IIFE, workshop registration buttons &mdash; is removed from `events/protocol-symposium-2026/index.html` rather than hidden behind flags. The page keeps its D1-driven program (tabs, parallel blocks, comments) and gains recordings. `functions/api/symposium/livestream.js` stays deployed but unused, kept for the next live event; CLAUDE.md's Livestream player section is retained as reference for that.

- `data/symposium-2026-recordings.json` maps `proposal_id` &rarr; `video_id` with optional `start`/`end` seconds for uploads covering several items (the Opening Talk video holds three). Chosen over a D1 column because the mapping is curated editorial data that changes a handful of times, wants review in diffs, and would otherwise need a migration plus an addition to the proposals API allowlist. The program page fetches it directly and degrades to no videos if it fails; the generator reads the same file, so there is one source of truth. Matching is manual by design: upload titles drift from D1 titles.

- `make_recordings.py` writes one committed page per item at `recordings/&lt;slug&gt;/` (existing D1 slugs, some stale-looking, kept for stability). Static output rather than a `?slug=` template so transcripts are indexable and have no runtime dependency on D1 or YouTube. Transcripts are YouTube `en-orig` auto-captions cleaned mechanically only (no LLM polish, at Venkat's choice) &mdash; the page labels them unedited; hand edits would be overwritten on regeneration. Caption downloads are rate-limited (429), so the script caches in `.recordings-cache/`, retries, and writes a transcript-less page rather than failing.

- The program page renders a thumbnail button that becomes the iframe on click, so ~40 cards do not each open a YouTube connection on load. Transcript timestamps reset the iframe `src` with `?start=` instead of using the IFrame API, which would require adding youtube.com to `script-src`. CSP change limited to `img-src https://i.ytimg.com`; `frame-src www.youtube.com` was already present from the livestream work.

- The weighted banner carousel (`carousel/banners.md` + inline loader) is gone from `index.html` and its config deleted &mdash; recoverable from git if a future event wants it. The home page is the Session 20 interior layout with an added explore-list link to the symposium archive.

- PR #16 (six SIG sessions) passed the review checklist and was merged. Review surfaced literal `**markdown**` and heading-only insight bullets &mdash; present on main since July, so not a regression of this PR. Root cause traced to `sync_meeting_notes.py` keeping only top-level `- **` lines and both page renderers HTML-escaping markdown; filed as c3po#7 per the PR-only rule rather than hand-fixed.

---

## Session 54: Programs data model, two realms, host-editable SIG pages

*2026-10-03*

**Tracks:** member-directory, static-site, content

- &ldquo;Program&rdquo; had four unrelated meanings (hand-written `/programs` umbrellas, dead `projects.program`/`sub_program`/`themes` columns, the single `sig_slug`, and three separate event stores). Migration 037 replaces them with `areas` &gt; `programs` &gt; `editions`, with projects tagging programs many-to-many through `project_programs` (optionally pinned to one edition). Programs are many-to-many with areas, one marked primary. The key decision is separating a program (the lasting thing: the Symposium, a workshop, a course) from its *editions* (dated runs). That dissolved the &ldquo;is it an event or a workshop?&rdquo; question: event, workshop and course are kinds of program that have editions. `part_of_edition_id` nests runs (a workshop run inside Symposium 2026, the Symposium inside a SoP year); `host_context` names someone else&rsquo;s event (Edge City, Devconnect). Full rationale in `programs/PLAN.md`.

- Areas carry `realm` (research|admin); programs inherit it from their primary area; projects carry their own, because an admin project (symposium logistics) can still tag a research program. Admin-realm projects (the two websites) never appear on `/research`; they live on `/operations` (not in nav, noindex) and in separate &ldquo;Operations&rdquo; sections. Rule for placing things: an artifact someone builds = project; something others attach to = program; an outlet that carries work = a `program_links` row of kind `channel`. Who holds admin on which external account is deliberately *not* in the public DB.

- Projects publish on creation (no review). Areas and programs are created only by admins (new `/admin` Programs tab), who assign hosts in `program_hosts` &mdash; which replaces `members.is_sig_host`/`sig_host_slugs` everywhere (they were unset in production). Hosts edit their programs at `/programs/edit`, reached from a &ldquo;Programs you host&rdquo; dashboard section. Research-realm programs are `affiliation_policy='open'` (migration 039): any member&rsquo;s tag applies at once and a host removes misfits; admin-realm programs stay moderated. All authority checks go through `functions/_shared/programs.js` so the planned volunteer task board (`tasks/PLAN.md`) can grow it into one `authorityFor(node)` resolver.

- Everything above a SIG page&rsquo;s meeting archive now renders from `/api/programs/&lt;slug&gt;` into generic placeholders (`#sig-blurb`, `#sig-byline`, `#sig-about-link`, `#sig-website`, `#sig-resources`); the HTML keeps fallbacks. Verified first that c3po&rsquo;s `_patch_meeting_archive` only rewrites the archive block, so host edits can&rsquo;t be clobbered. The blurb is now `programs.description` (seeded from the static HTML) rather than the About page&rsquo;s first paragraph. EasyMDE (whose toolbar icons never rendered) is replaced by a plain textarea with preview and image upload; rendered markdown is sanitized with DOMPurify because hosts are not admins and the CSP allows inline script. PRG got its About page.

- `/members/profile?slug=` is the first per-member page (lead/team links previously pointed at a nonexistent `/members/&lt;slug&gt;`). `/programs/program?slug=` renders any program without its own page, rolling up projects from nested runs. `/events/book-writing-month-2026` is the first page built on the model: an open program whose book index is just its edition&rsquo;s tagged projects, with a deep link that preselects the edition. Five hand-built project stubs became 301s; C3PO, Humboldt and Long Now became database projects.

- `/api/pages/upload-image` accepted any logged-in member and SVG files. Uploads are served same-origin through the `/assets/` proxy, so an SVG was stored XSS on protocol-institute.org. Now restricted to the page&rsquo;s editors, SVG rejected.

- HTML revalidates on every load but `/js/*` is cached `max-age=14400`. The first deploy broke SIG website links for cached visitors (old `main.js` calling the removed `/api/sigs/links`) and would have broken `/research` (new HTML calling helpers absent from cached `research.js`). Fixed with a temporary read-only alias and `?v=54` tokens; the rule is now in CLAUDE.md. Cleanup migration 040 (drop dead columns, `sig_links`, the alias, legacy host flags) is deferred until the cache window has passed.

---

## Session 55: One editor per program, Intelligence Media SIG, Research Roadmap design

*2026-10-03*

**Tracks:** static-site, member-directory, content, operations

- PR #17 was c3po's fix for [c3po#7](https://github.com/Protocol-Institute/c3po/issues/7): insight bullets now render `**bold**` and `*em*` as `&lt;strong&gt;`/`&lt;em&gt;` on all seven SIG pages, with heading-only bullets folded into their content. It passed every checklist item (links resolve, no summaries inside the 7-day window, counts match, nothing outside the Meeting Archive touched, base was current `main`). Two residuals were filed rather than hand-fixed, per the standing rule: [#8](https://github.com/Protocol-Institute/c3po/issues/8) (a heading-only bullet that is last in its list is appended to the previous bullet) and [#9](https://github.com/Protocol-Institute/c3po/issues/9) (the SIGPfB index shows a 17-minute breakout recording as the 2026-09-21 meeting while the detail page holds the main session). The page-level vs recording-level summary distinction in c3po's output is the thing to watch: the index renderer prefers the recording block.

- Session 54 left two editors that linked to each other with different labels: `/programs/edit` for metadata and an inline editor on each `/sigs/&lt;slug&gt;/about` page. Now `/programs/edit?slug=` is the only editor. It gained an *About page* section (`#about`: textarea, Write/Preview, image upload, its own Save) backed by `/api/pages/sigs/&lt;slug&gt;/about`; the About pages are view-only and show one &ldquo;Edit&rdquo; link straight to that section; the SIG page link reads &ldquo;Edit&rdquo; like the dashboard. The marked+DOMPurify renderer moved out of `managed-page.js` into `js/markdown.js` (`window.PIMarkdown.render`) so the editor's Preview and the public page render through one copy. About pages load both scripts at `?v=55`; `managed-page.js` carries no editing code. The About editor is shown only for `kind='sig'` programs, since only those have a managed page key today &mdash; extending it to other kinds means choosing a key convention (`programs/&lt;slug&gt;/about` is what the pages API already authorises).

- A new research group created the way the admin API would: `programs` row (kind `sig`, primary area Research &rArr; open tagging), `program_areas`, `program_hosts` (Venkatesh Rao), a `program_links` channel row for its Discord channel, and byline &ldquo;Led by Venkatesh Rao &mdash; no meetings scheduled yet&rdquo;. It is the first SIG with **no `/sigs/&lt;slug&gt;` page**: `page_url` is NULL and it is served by the generic program page, with hand-written entries on `/sigs` and `/programs`. The static SIG plumbing (`PI_SIGS`, calendar sync, c3po's `SIG_INFO`) all keys off meetings and is deferred until the group meets. Two stub projects were seeded &mdash; Blygger (lead Venkat, blygger.org) and SIGPSY Oracle (lead Aneesh Sathe; URL is a worldmachines.org placeholder because the field is NOT NULL and the oracle has no deployed URL) &mdash; and C3PO and Humboldt were tagged to the SIG while keeping their AI Ops tag; tags are many-to-many, so no model change was needed. The migration was first applied with the misspelling &ldquo;Intelligent Media&rdquo; and corrected in place (new program row, child rows repointed, old row deleted, since FKs on `programs.slug` block a plain UPDATE); the file carries the correct name plus a history note. The schema cleanup that every document called &ldquo;migration 040&rdquo; is now **041**.

- Venkat wants a &ldquo;2027 PI Research Roadmap&rdquo; &mdash; a curated portfolio of SIG projects presented as a funder-facing prospectus. Decided (Phase 4 in `programs/PLAN.md`): it is a **program**, not an event (no gathering) and not a new node type; a new kind `roadmap` whose **editions are years**; inclusion is **moderated** and approved by the roadmap's hosts (server-side authority already exists via `approvablePrograms()`; the missing piece is a host-facing queue, since pending affiliations are only surfaced in `/admin`); projects keep their SIG tags and the prospectus groups a year's projects by SIG; the artifact is a page plus a D1-generated PDF on the `make_brochure.py` pattern. Three calls are deliberately open until the 2027 data arrives: a per-inclusion brief (leaning: `note` column on `project_programs`), funding figures (leaning: never in the public database), and ordering (leaning: SIG sort order then title). Six test cases are written down. This locks in that roadmaps are edges on existing projects, not copies of them.

---

## Session 56: One markdown editing model; PiBoWriMo; removed tags stick

*2026-10-10*

**Tracks:** static-site, member-directory, content

- Member bios, project and challenge descriptions, program blurbs and bylines and About pages all render through one module, `js/markdown.js` (marked + DOMPurify, `breaks:true` because these fields were plain text and written that way; escaped-text fallback if the CDN fails). It renders on view pages, in listing cards and in editor previews, so a field looks the same everywhere. Bylines render inline so hosts can link host names to profiles. Venkat chose markdown in the existing fields over a separate blurb-plus-body pair, accepting markdown in cards; cards render it rather than stripping it, and the SIG resources list uses `PIMarkdown.text()` for its clamped excerpts. Sanitization is client-side only — the server stores raw markdown — so any new surface that shows these fields must go through `PIMarkdown`, never `innerHTML` of the raw value.

- `js/md-editor.js` wraps a textarea with a live preview beside it (stacked under 640px), auto-grow, Cmd-S, and image upload only where there is a `managed_pages` key (About pages — upload is gated on editing that page). No toolbar and no editor library: EasyMDE failed in Session 33/54 and Venkat asked for raw markdown with a preview pane. The same file provides `PIMdEditor.guard()`, a beforeunload unsaved-changes guard that snapshots a form's fields and marks the Save button dirty; immediate-action sub-forms opt out with `data-guard-skip`.

- `PI.editLink(href)` in `main.js` puts a single "Edit" link at the top right of `.page-header` for whoever may edit: member profiles (self, admin, owners of AI profiles) → `/members/edit?slug=`; projects → `/projects/edit?slug=`; programs, SIG pages and About pages → `/programs/edit?slug=`. The project form moved to `projects/edit/`; `/projects/submit` is a `_redirects` 200 rewrite to the clean directory URL (never to `index.html`, which chains into the clean-URL redirect), and a `submit?slug=` visit rewrites its own address to `/edit`. Because new HTML calls new `main.js` helpers and `/js/*` is cached 4h, every dependent page carries `main.js?v=56` — including the c3po-generated SIG index pages, whose next PR must keep it.

- Blurb, byline and About now sit in one form with one sticky Save bar (About is only written when it changed, so saving a blurb never creates an empty row). Text fields are filled once; `render()` re-runs after every link/edition/host change and previously would have clobbered unsaved text. About bodies now exist for all program kinds: SIGs keep `sigs/&lt;slug&gt;/about`, everything else uses `programs/&lt;slug&gt;/about`, rendered on the generic program page (and on PiBoWriMo's own page).

- `challenges.js` stored a server-sanitized HTML subset (only `&lt;a href&gt;` survived, newlines became `&lt;br&gt;`). It now stores raw markdown. Migration 043 converted the 7 rows that had HTML; each UPDATE matches the exact old text, so it is idempotent and deploy order didn't matter (marked passes the old HTML through and DOMPurify keeps it).

- Book Writing Month became **PiBoWriMo** — Protocol Institute Book Writing Month. Ontology call: it is a `workshop` program (a repeatable format) whose first run is November 2026, not an `event`; Venkat confirmed it is always stand-alone (never nested in another event) and likely every November. Slug changed `book-writing-month` → `pibowrimo`: D1 FKs have no ON UPDATE CASCADE, so the migration inserts the new program, repoints editions/areas/hosts/links/tags, deletes the old row. Hosts Venkat and Timber. The landing page moved to `/events/pibowrimo-2026` (301 from the old URL) and its body copy moved into `managed_pages` so hosts can edit it; the hand-written HTML remains as a fallback. Workshop runs are labelled **"Runs"** everywhere (was "Sessions", which reads as a sub-event).

- Previously a host's "Remove tag" set `status='rejected'`, but the project form omitted rejected rows, so the lead's next save deleted the row and a re-tag of an open program auto-approved. `syncAffiliations` now never deletes a rejected row and ignores re-adds unless the actor is an admin. The project form lists removed tags read-only (program greyed out in the picker) with a Restore button for admins (`/api/affiliations` approve). Applies to every program. Hosts can remove but not restore.

- A text banner (`.home-banner`) for PiBoWriMo 2026 linking to its page, and a "New! Protocol Symposium videos" notice (`.home-notice`) linking to the archive. Both are time-boxed hand edits in `index.html`.

---

## Session 57: Research Roadmap 2027, SIGs renamed Research Groups, project images, nav and members restructure

*2026-10-10*

**Tracks:** static-site, member-directory, content, operations

- Phase 4 of `programs/PLAN.md`. Program `research-roadmap` with year editions (2027), moderated inclusion, Venkat as host; prospectus at `/programs/research-roadmap/2027`, intro = the program's About page. Seeded from the 2027 prospectus Google Doc (migration 045): 7 stub projects, each led by its first-named PI with co-PIs as approved team members; Cognitive Ergonomics moved MRG &rarr; SIGPfB; Blygger (047) and Toward a Mathematical Science of Protocols (055) added later — 10 projects. **The planned `roadmap` kind was dropped:** widening `programs.kind`'s CHECK needs a table rebuild, and with five tables holding FKs to `programs(slug)` D1 rejected every recipe — copy/drop/rename trips deferred FK counters at COMMIT, and rename-first rewrites the children's REFERENCES even with `legacy_alter_table` (D1 runs with foreign keys always on). A copy-aside/drop/rename-empty/reinsert recipe passed plain sqlite3 but still failed on D1 (rolled back cleanly). An indefinitely extended program is what `initiative` already means. Also learned: D1 caps compound-SELECT terms — an 8-way `UNION ALL` failed; use `CASE`. Open calls resolved: no per-inclusion note (the description's first paragraph is the blurb), no money in D1. Known limit, accepted: `project_programs` is keyed (project, program), so a project holds one roadmap year.

- First built grouped by research group (SIG sort order); Venkat found that clunky, so it is now one alphabetical list. Each card: title, principal investigator(s) (lead + approved team, linked), research group line, first paragraph of the description, project-page link. A hand-written amber `.draft-banner` notice — &ldquo;Draft: Will be finalized by January 1, 2027&rdquo; — sits under the &ldquo;Hosted by&rdquo; byline; status.md tracks removing it.

- The class name changes in every UI string; individual group names (SIGFPT, SIGPfB, ProtFiSIG, SIGPSY's full name) and c3po-generated meeting text are untouched; internal identifiers keep `sig` (`programs.kind`, slugs, `PI_SIGS`, `tag_sig`, managed-page keys `sigs/&lt;slug&gt;/about`). The rule is in CLAUDE.md. Pages moved with `git mv` and `/sigs`, `/sigs/*` 301 to the new paths; the subscribed `/calendar/sigs/*.ics` feeds deliberately stayed put. Migration 046 repointed D1 page_urls. Cross-repo: c3po (now `Protocol-Institute/pibot`) writes into this tree, so pibot#11 moved its output paths and **pinned Pinecone vector ids to the pre-rename URL via `legacy_key()`** so the move upserts in place instead of duplicating every meeting vector. Order mattered: website first, then pibot — otherwise the generator can't find the index pages and rebuilds them from its fallback template. Gotchas: the link rewrite normalised CRLF in the .ics files (caught, redone byte-preserving); `git mv` of a directory carried gitignored legacy flat pages into the new dir, where the ignore patterns no longer matched.

- `projects.image_key` (048). The editor centre-crops to 16:9 in a canvas and re-encodes JPEG (max 1600&times;900, min 640 wide) so the preview is exactly what's stored; it uploads after the project saves, which lets new projects have one, and a retry after a failed upload edits the saved project rather than creating a second. `POST /api/projects/&lt;slug&gt;/image`: lead/admin, JPEG/PNG/WebP &le; 3 MB, no SVG; R2 key changes per upload (no asset-cache staleness) and the old object is deleted; `{remove:true}` clears. APIs expose `image_url`, never the key. Shown in a fixed 16:9 slot under the project header; nothing rendered without one.

- Bar: Research Groups &middot; Events &middot; Projects &middot; Protocolized &middot; More (Programs, About, Team, Network, Symposium, Contact, Members, Support). `/research` is titled Projects (URL kept) and opens on Projects; Open Challenges is `?view=challenges`. Members: `team_core` + `team_sort` (051) give Team (Timber, Venkat, Tim) and Extended Team (James, Jenna, Josh, Humboldt, PIBot) in a hand-set order — applied only in those views, after a first attempt that sorted in the API pushed the team to the top of All. C3PO member profile renamed PIBot. Community Leads &rarr; Research Leads (display only; tier stays `community_lead`), titles &ldquo;SIG Host&rdquo; &rarr; &ldquo;Research Group Host&rdquo;, Sarah Friend added (052). &ldquo;Research Group&rdquo; filter relabelled Researchers — note it is the self-reported `tag_sig` checkbox, not derived membership; no member&harr;group roster exists. Cohort filters and Consultants sit behind a More toggle that opens itself for deep links.

- Bylines stay free text, but `PI.linkPeople(el, hosts)` (main.js) links each `program_hosts` member's name where it appears, walking text nodes and skipping existing links — a host change relinks itself. Used on research-group pages, the generic program page (which now shows bylines at all — Intelligence Media had no visible lead), PiBoWriMo and the roadmap (both given &ldquo;Hosted by&rdquo; bylines, 054). The hand-written Research Groups index links every lead to `/members/profile?slug=` (was a mix of `/team#`, `/members#` and plain text). Matching is by exact member name, so DRG's &ldquo;Anuraj R.&rdquo; was normalised to &ldquo;Anuraj R&rdquo;.

- Monstrous Times (Protocolized's fiction, spun out; ed. Sachin Benny) gets a partner card on `/network`; Protocolized's blurbs say so (049). ProtFiSIG's mission becomes the theory of protocol fiction as a research methodology for futurism, aligned with its 2027 project; About rewritten, Monstrous Times linked (050). About (refreshed for all of the above) and Support Us are now `managed_pages` `static/about` / `static/support` (053), edited by admins at the new `/pages/edit?key=`; `managed-page.js` keeps the page's HTML fallback when no text is stored and routes non-program keys to that editor. PiBoWriMo: artwork banner on the home page and as the event page's header.

- All applied to prod by hand, each after a `wrangler d1 export` backup in `backups/`, and each tested first against a local prod clone (sqlite3 into the miniflare file). 045 roadmap seed; 046 /research-groups page_urls; 047 Blygger; 048 project image; 049 Protocolized/Monstrous Times; 050 ProtFiSIG; 051 team order + PIBot; 052 Research Leads; 053 About/Support pages; 054 bylines; 055 Mathematical Science on the roadmap.

---

## Session 58: Everything editable; first-paragraph abstracts; Book type; cogergo split out

*2026-10-11*

**Tracks:** static-site, content, operations

- New `js/page-blocks.js` generalises the Session 57 About/Support mechanism to any element carrying `data-page-key="static/&lt;name&gt;"`: it fills the block from `managed_pages`, leaves the HTML as the fallback when there is no row or the fetch fails, and gives admins an Edit link (in the page header for whole pages, on the block otherwise) to `/pages/edit`. 27 keys were seeded mechanically from the live HTML (markdownify; classed elements such as the home banner and contact email kept as raw HTML so they keep their styling): whole pages home, contact, network, workshops, humboldt, license, consulting-policies; intro blocks on research groups, events, projects, programs and members, and one blurb per members filter. Program About pages stay on `managed-page.js` because they are host-editable through the program editor; `static/*` is admin-only. Network is the one structured page: each `### Org` section is a card and the page rebuilds the grid on `pageblock:render` — a convention, not a schema, chosen over a network_orgs table to keep one editing model.

- Listings disagreed (roadmap: first paragraph; /research: whole description; group pages: 150-char clip; /programs: first sentence). Now one rule, `PIMarkdown.abstract(md)` (first block that is not a heading or a lone image), used by /research, the roadmap, program pages, /operations, /programs and research group pages. No separate summary column — it would drift from the description and needs D1 work on `projects`. Challenges have no page of their own, so their cards fold the remainder under a `&lt;details&gt;` "More". Editors carry a hint. markdown.js moved to `?v=58` site-wide (4h JS cache).

- `GET /api/programs?detail=1` (opt-in, so the tag picker's payload is unchanged) adds each program's links, approved projects and hosts. /programs groups research-realm areas &gt; programs by kind with channels, editions and up to 6 projects; the Flattened view still derives from the rendered DOM. /research-groups lists kind-'sig' programs with the blurb abstract and "Led by" from `program_hosts`, retiring hard-coded profile links; `main.js`'s meeting-schedule filler became re-runnable (`window.PISigSchedule`). Both pages keep the old hand-written list as the API-failure fallback.

- `projects.artifact_type`'s CHECK can't be widened on D1 (projects is an FK parent; see the Session 57 programs.kind attempts). New column `artifact_kind` holds the full list (`functions/_shared/artifacts.js`, now incl. `book`); `artifact_type` keeps a CHECK-valid fallback (book&rarr;text). The API reads artifact_kind first and returns it *as* artifact_type, so no page changed its field. PiBoWriMo's project New Nature became a Book.

- The picker listed all 29 programs; its "— open" suffix described the tagging policy but read as "open event". New `programs.accepts_tags`; the picker offers programs with status 'active' AND accepts_tags (17), plus any closed program the project already carries, and `validateAffiliations` refuses new tags to the rest while keeping existing ones (it now takes the project's current slugs). The Edge City and Traditional Protocols series and the five 2026 symposium workshops were set past; Research Index (the /research page itself) closed to tags; Summer of Protocols was already past. The program editor's Tagging select gained "Closed — no new tags". Moderated programs show "— needs approval".

- The cleanup planned as 041 in Session 54: `projects.sig_slug/program/sub_program/themes`, `members.is_sig_host/sig_host_slugs` and the `sig_links` table. Verified first that every old value had a project_programs/program_links/program_hosts equivalent; none was indexed or constrained, so plain DROP COLUMN worked (no rebuild). The temporary `/api/sigs/links` alias went with it.

- `cogergo/` was a subfolder deployed by a separate Pages project — which turned out to be upload-only (never Git-connected, last deploy June) — while the main site's own deploy published a stray copy at `/cogergo/`, functions source included (no secrets). It is now `Protocol-Institute/cogergo` (git subtree split, history kept; peer folder `../cogergo`) for handover to its own maintainer, deploying through a new Git-connected Pages project `cogergo-site`; this repo 301s `/cogergo/*` to the subdomain. It still shares `pi-members` (its three tables, migration 012) and the Institute login cookie. The custom-domain move needs a DNS change the API tokens can't make; the site was 522 at session end pending it. Also: admin-panel bio fields and cogergo's text fields moved to the markdown editor/renderer, and the program editor's About "View" link goes to PiBoWriMo's and the Roadmap's own pages.

- Reviewed against the post-rename checklist (only `research-groups/`, `/research-groups/` links, patched not recreated, counts, 7-day grace) and merged. c3po#8/#9 remain open in pibot; PR #19 rendered only new meetings, so confirming them needs a pibot fix plus a deliberate re-render of the affected past pages.

---

## Session 59: Image-upload bug triage; three projects onto the 2027 roadmap

*2026-10-12*

**Tracks:** operations, content

- Abderraouf Belalia reported an error re-uploading his project image. D1 shows `image_key` NULL and an `updated_at` (2026-10-10 01:08 UTC) older than the image feature itself, so no attempt of his was ever stored. Server-side everything checks out: he is the lead, his two program tags pass `validateAffiliations`, and three other leads uploaded successfully the same day. Against a local prod clone with a test session as him, both a direct multipart POST to `/api/projects/&lt;slug&gt;/image` and a full replace through `/projects/edit` in a real browser succeeded. The failure is therefore input- or environment-specific; the leading suspect is the client-side 640&nbsp;px minimum, whose error appears only as a red hint under the field. Logged under Upcoming with the four candidate causes and the details needed from him. No code changed.

- Tagged AI Agent Protocol Observatory and The Swarm Company (Rafael Fernandez) and Protocolized Book Production (Jenna Dixon) to `research-roadmap`, edition 22, by direct D1 insert as approved (the program is moderated and the host-facing approval queue still doesn't exist, so admin tagging is a DB write). Existing tags left in place. The flat title index now has 13 projects, verified on the live API.

---

## Session 60: Core team page, PiBoWriMo word-count leaderboard, 90-day member logins

*2026-10-23*

**Tracks:** member-directory, content, operations

- Rafael Fernandez joined the core team while remaining a research leader. `members.tier` is a single value, so putting him in `team` would have dropped him from Research Leads. The Team filter (client-side in `members/index.html` and the `?tag=team` API path) now selects on `team_core = 1` alone; Extended Team is still tier `team` and not core. Migration 059 sets core order (Venkat, Rafael, Timber, Tim) and adds `team_cofounder`, a display-only flag rendered as an outlined teal badge (`.cofounder-badge`) before the title on cards and as plain text on the profile page. Titles and bios were already edited by Venkat in D1 beforehand; the page hadn't changed only because Rafael lacked `team_core`/`team_sort`. Shipped (`2c16657`) with a D1 backup first. Locks in: core-team membership is a flag independent of tier.

- Migration 060 adds `pibowrimo_wordcounts` (one row per project per day, `UNIQUE(project_id, entry_date)` as the upsert target, so re-logging a date replaces it) and `pibowrimo_starts` (one baseline per project). Daily `words` is a *signed net change*, not a running total and not constrained non-negative: a net cut is progress. The score is `SUM(ABS(words))`, so cutting 1,000 earns what adding 1,000 does; `SUM(words)` is shown as Net. The starting count exists for books already in progress; it is required with a project's first entry (server-enforced, the form only asks when none exists), is never scored, and is write-once through the API. The open window is not stored here: it is the dates of the `pibowrimo` edition `2026-11`, so moving the event means editing that edition, not code. `logged_by` is kept for audit and never returned.

- A project is loggable when it is approved, tagged to `pibowrimo` with an approved tag (no edition or edition 2026-11 — the same set the landing page indexes), and the caller is its lead or an approved `project_team` member. The dropdown is built from that set, but the POST re-checks it, so a forged project id returns 403. Dates are limited to the window plus one day of slack for participants west of UTC; the GET is public and returns the caller's own projects and entries only when a session exists (`sessionVaryingJson`). API: `functions/api/pibowrimo/wordcounts.js`; page: `events/pibowrimo-2026/leaderboard/`.

- `verify-pin.js` now looks up `members.is_admin` and issues a 90-day session (D1 row and cookie `Expires`) to ordinary members, keeping 24 hours for admins because an admin session unlocks the admin APIs. Every session reader checks `auth_pins.expires_at`, so nothing else needed changing. Applies only to logins after deploy. No rolling renewal. `docs/authentication.md` updated, including its old 'fixed 24-hour TTL' limitation note.

- The leaderboard is committed locally but **not applied to prod and not pushed**: migration 060 must run first or the new endpoint would error. Tested against a local clone of the production D1 (loaded from the pre-059 backup via sqlite3) with a test session: ownership, window, replace-on-resubmit, negative and out-of-range input, first-log start requirement, and the UI flow in a browser. Not verified: phone-width layout and the signed-in-without-a-project message (browser extension dropped on an unreliable connection). See status.md Upcoming.

---

## Session 61: PiBoWriMo auto-approved registration, kickoff link, leaderboard shipped

*2026-10-26*

**Tracks:** member-directory, operations

- Added `tag_pibowrimo` to `EVENT_TAGS` (worker and client copies) and to `members` and `membership_requests`. `/api/membership/request` now takes its existing auto-approve path when the email is a CRM contact *or* the applicant ticks PiBoWriMo; the request row records which ('Auto-approved: PiBoWriMo'). The join page shows a 'Create your PiBoWriMo project' button on approval, linking to `/projects/submit?program=pibowrimo`; the program's tag policy is already `open`, so the project tag needs no review. **Trade-off:** the claim is unverified, so anyone can obtain full membership (and a public directory listing) by ticking the box. Accepted deliberately for a low-friction November event; revisit with a date window or rate limit if abused. The deep link does not preselect edition 2026-11 (editions are keyed by numeric id).

- The live home body is `managed_pages` `static/home`, not `index.html`. Added a 'Kickoff' `.home-notice` linking the Luma event to both: D1 updated directly (pre-change row kept in the session scratchpad), fallback HTML kept in sync. Remove with the other time-boxed items after Nov 30.

- After a D1 export (`backups/pi-members-2026-10-26-pre060.sql`), migrations 060 and 061 were applied to prod before pushing `188ddaa` (which also carried the Session 60 leaderboard commit). Order matters for any push that depends on a new column: migrate first, then push. Phone-width check of the leaderboard still outstanding.

---

## Session 62: Protocol Institute 2027 Prospectus: appendices, access, rebuild-on-write, short abstracts

*2026-10-31*

**Tracks:** static-site, member-directory, operations

- The overview was renamed *Protocol Institute 2027 Prospectus* (the `/pitch` URL and the R2 keys are unchanged). `build_pitch.py` now renders `{{team}}`, `{{research-leads}}` and `{{roadmap-projects}}` as numbered appendices, in order of first mention, and leaves `{{research-groups}}` inline; prose references them with `{{appendix:key}}`, which becomes an anchor link (plus `target-counter` page numbers in the PDF). `{{date}}` is substituted *after* the content hash, so an unchanged document keeps its date and the hash gate still means "nothing changed". A text-node typography pass makes quotes and apostrophes curly everywhere, including the generated appendices. The web page gets a sticky left contents list built client-side from the headings, so it needs no rebuild.

- `pitchAccess` grants read to admins, `is_team`, tier `team`/`community_lead` and anyone with `tag_sig` (50 of 105 members at the time). Edit stays admin-only because `api/pages` `canEdit` already was. The rule reuses `memberForSession` (extended with `is_team`, `tier`, `tag_sig`) and `sessionVaryingJson`; the files live under the `private/` R2 prefix that `/assets` refuses. `tag_sig` is a self-reported checkbox, so this is only as strict as that checkbox. No sponsor role exists yet: deliberately deferred until there is a confirmed sponsor.

- A rebuild is dispatched on every successful write to something the prospectus is assembled from. Page saves do it in `api/pages` (so the editor can report it); member, program, project and affiliation writes do it from `functions/api/_middleware.js` via `requestPitchRebuild`, authenticated by the Pages secret `GITHUB_DISPATCH_TOKEN` (fine-grained PAT, this repo only, Actions read/write, expires 2027-11-01, registered in `admin/keys.md`). The workflow runs one at a time (`concurrency`, no cancel), so a burst of edits becomes one real rebuild, and it is hash-gated. Weekly cron and path-filtered pushes remain. The 15-minute cron was removed. **Direct D1 writes by wrangler bypass the middleware**, so they need a manual `gh workflow run`. I deliberately did not use the laptop's broad GitHub CLI login token: it reaches every repo and is the failure mode of incident 2026-09-09.

- Project descriptions ranged from 7 to 421 words, so no consumer could rely on length. Added nullable `short_abstract`; `shortAbstractError` in `_shared/artifacts.js` enforces 50-75 words on create and edit when non-empty, and the editor shows a live count. 24 of 42 projects were populated with edited excerpts (all 12 roadmap ones); the 18 whose descriptions are under 50 words were left empty rather than padded. Five long descriptions got paragraph breaks at sentence boundaries (verified word-for-word identical). The prospectus uses the short abstract, and the build *fails* if a roadmap project lacks one or a listed bio is outside 30-75 words, naming the offenders and leaving the previous version live. That makes a bad edit visible (a red run) instead of silently publishing it. `--skip-checks` overrides.

- Typos and inconsistencies were fixed where they originate: member bios (SIG wording, Anuraj's merged paragraph so the DRG sentence is in the first paragraph the document shows, Tim Beiko's forming-board wording), program blurbs for three groups, the Values page, and the overview text itself. Decisions made with Venkat: Symposium 2025 was the Protocol School (branding drift, text now says so), 'over 70' alumni to match alumni.json, PIBot is 'continuously updated' not 'trained', Blygger described as a successor that builds on RSS, efficiency claim softened, 'background outputs' for the AI inventory. The review also found and fixed two build bugs: the PDF header used UTC while the version line used Pacific time, and footnote return arrows printed in the PDF.

- D1 rejects `LIKE` on a long text pattern ('LIKE or GLOB pattern too complex'): match on slug instead. The local `pitch-private/source.md` goes stale as soon as the editor is used, and re-seeding from it would overwrite edits: always re-fetch from D1 first (the guarded edit script compares `updated_at`). Pages secrets only reach functions after a new deployment, so setting one needs a redeploy (an empty commit does it).

---

## Session 63: PiBoWriMo page touch-ups

*2026-11-01*

**Tracks:** static-site, operations

- The &ldquo;Books in progress&rdquo; heading carries a count computed client-side from the same `books` array that renders the list (non-admin realm, current edition or edition-less), so the number can never disagree with the list. No new API or field.

- Two `.form-hint` paragraphs sit under the date window, outside the signed-in-only form section so anonymous visitors see them: an image-to-word exchange rate for visual books, and a statement that counts are self-reported and unaudited. This is policy text only; nothing in the logging API validates or weights images, and credit is still the sum of |net change|.

- `members.tag_pibowrimo` is only the join-form checkbox and undercounts participation (6 vs. 19 project leads), because CRM auto-approved members and existing members never tick it. The authoritative roster is `project_programs` rows for `pibowrimo` (status approved) joined to the project lead. Project co-authors are not captured by either.

---

## Session 64: PiBoWriMo page + leaderboard merged; modal logging; AI-use field

*2026-11-03*

**Tracks:** static-site, operations

- `/events/pibowrimo-2026` now renders the standings table from `/api/pibowrimo/wordcounts`, replacing both the old book-description index (fed by `/api/programs`) and the separate `/leaderboard` page, which is deleted and 301s here via `_redirects`. Header copy (About page, byline) still comes from the programs model. The book list is now the API's registered set (approved tag, approved project, 2026-11 or edition-less), so the page count and table can't disagree.

- Native `&lt;dialog&gt;` elements (`.pi-modal` in style.css). The site's global margin reset strips dialog centring, so `.pi-modal` restores `margin:auto`, and `.pi-modal [hidden]` forces `display:none` because `.form-btn`'s display rule beat the hidden attribute. Add-project is a minimal create through the ordinary `POST /api/projects` (title, description, URL, stage; preset `artifact_type` book, type accretive, affiliation pibowrimo + edition) — image and team stay in the full editor. The Nov 9 deadline is a page constant on the Pacific clock; it's UI only so hosts can still tag late books.

- The old form asked for a starting count and a daily figure together, and several participants put their manuscript length in the daily box. Now a project with no baseline gets only the starting-count question; the API accepts `start_words` with no `words`, and the modal then offers that day's figure as an optional step with Skip. The starting count is shown publicly under each title, which makes mistakes visible — there is still no self-service correction.

- Ranking is now `SUM(words)` (signed net change), replacing `SUM(ABS(words))` credit; the Net and Credit columns collapsed into one Words column and the 'cutting counts as progress' rule was dropped at Venkat's call. Two oversized first-day entries were moved into starting counts by hand with a nominal 10-word entry left in their place (backups in `backups/`).

- `pibowrimo_wordcounts.ai_use` TEXT CHECK none|low|medium|high, nullable for pre-existing rows. Required on every daily POST and replaced along with the words on re-log; returned in the caller's own entries (prefills the radios) but not in the public leaderboard. Collected for a future weighted sort; nothing reads it yet. Migration applied to prod before the push, as the code writes the column.

---

## Session 65: PiBoWriMo date fix and progress strip; sprints as a class, Blygger hackathon staged

*2026-11-05*

**Tracks:** static-site, member-directory, operations

- The form defaulted its date from `toISOString()`, the UTC day, so an evening entry in the Americas was saved as tomorrow, and the next day's log overwrote it through the upsert on `(project_id, entry_date)`. `localToday()` now sets the default, the date resets on each open and caps at today, and a note warns before replacing an entry. The API window stays open a day either side of UTC, which is what lets a participant west of UTC log their evening. No data was changed: a missing row already counts as zero, so affected participants re-enter the lost day.

- Each row expands in place to one square per day: green at 500+ net words, yellow below, red for a net cut, empty for no entry. The API adds `daily` (date and words only; `ai_use` and `logged_by` stay private). Its main job is showing people which days they have missed, which is why it shipped ahead of any data repair.

- A sprint is a dated edition of a program whose tagged projects are ranked by a daily figure; instances differ in where the figure comes from. Declaring reuses `project_programs`, so there is no new program kind or project field. Settings live in a new `edition_sprints` table because D1 can't rebuild `editions`, an FK parent. Shared code is `functions/_shared/sprints.js`, `functions/api/sprints/[program]/[edition].js` and `js/sprint.js`; a metric is an adapter (`functions/_shared/github-commits.js`). PiBoWriMo deliberately stays on its own tables until its month ends, because it has live participants; it moves in December. See `programs/SPRINTS-PLAN.md`.

- `/events/blygger-hackathon-2026` ranks by commits, with active days as the tiebreak, from Nov 20 17:00 UTC to the end of Nov 27 Pacific. Pages has no cron, so sync runs on page view in `waitUntil`: 10-minute stale window, at most 20 repos and 40 requests per run, ETags to save quota. A sync replaces a project's rows outright, so force-pushes and retries can't double-count. Merges and bots are excluded. Forks count commits ahead of the parent or authored by the fork's owner, so upstream work isn't credited and merged work stays credited. Unauthenticated GitHub allows only 60 requests an hour, so production needs a read-only `GITHUB_READ_TOKEN`, not yet created.

- `resolveClaims` takes projects earliest tag first and the first claim stands, per repo and per lead, because tags can also arrive through the project editor and a form check alone wouldn't hold. Repos owned by anyone in `edition_sprints.excluded_owners` (`blygger` here) claim nothing: the form refuses them and the row shows 0 with a note, so declaring an upstream can't collect everyone's commits and doesn't use up the lead's one project. This means maintainers competing must also work from forks. Only the project lead counts as the participant; approved team members can lead their own.

- `tag_blygger_hackathon` on `members` and `membership_requests` auto-approves, as `tag_pibowrimo` does, so newcomers don't wait on approval during the event (staged, with migration 065).

---

## Session 66: Memory Research Group calendar fix, full resync, PRs #20 and #21 merged

*2026-11-06*

**Tracks:** static-site, operations

- The Memory Research Group appeared on Fridays because its event on the community calendar was never read. Google omits `BYDAY` when an event repeats on its start day, and `parse_rrule` returned `None` for that without saying so. The sync then used `MANUAL_SIGS`, seeded on 2026-06-05 (a Friday) despite its Thursday label, at a stale time. The parser now takes the weekday from `DTSTART` in the event's own timezone, following RFC 5545. Rules it still can't read are printed rather than dropped.

- `MANUAL_SIGS` is now empty, with its shape kept in a comment. It only ever hid the parsing failure by looking plausible. A group missing from the calendar now triggers the existing warning at the end of the run, and it no longer gets invented dates.

- The SIGPfB event now has a `DTSTART` ending in `Z`, which would have crashed `expand_occurrences`, so any resync would have failed. `Z` is stripped from `DTSTART` and `DTEND`, because a missing TZID already means UTC.

- The first sync since 2026-08-10 also moved DRG to 8:30am Pacific and SIGPfB to 7:30am Pacific, both taken from the calendar. The site reads saved files rather than the calendar and nothing schedules the sync, so calendar edits stay invisible until someone runs it. Automating it is proposed in status.md, not built.

- A zsh quoting mistake made `git commit` fail, and the unchained `git push` on the next line still ran, publishing the unpushed Session 65 wrap-up (`8754689`). Docs only, so site behaviour did not change, and it was left in place. The Blygger hackathon files stayed staged and undeployed. In this checkout, chain commit and push with `&amp;&amp;` and check `git log origin/main..HEAD` first.

- #21 brought c3po's research group pages up to Oct 22 and passed the checklist: links resolve, nothing under `sigs/`, counts match, every meeting older than 7 days, no website-side edits to those files since its base. #20 makes protocolized.io the canonical home for symposium transcripts and slides. The programme page keeps the video embeds and links out, and the 42 generated `recordings/&lt;slug&gt;/` pages and `make_recordings.py` are gone, with 301s in `_redirects`. `data/symposium-2026-archive.json` is written by c3po. Every target returned 200 before the merge. The PR's `057_symposium_no_shows.sql` needed running separately, which is the next item.

- Applied `057_symposium_no_shows.sql` to prod after a full D1 export. Proposals 5, 32 and 85 are `is_shortlisted = 0`, which hides them from `/api/symposium/proposals` and so from the programme; rows, comments and votes are kept. The API now returns 58 items. The file shares the number 057 with `057_static_page_blocks.sql`, which matters only if something ever replays migrations by number. The PDF programme in R2 is not regenerated automatically and still lists these talks.

---

## Session 67: Blygger hackathon ships; redirects past the Pages cap; member GitHub usernames

*2026-11-18*

**Tracks:** static-site, member-directory, operations

- The Blygger hackathon, built in Session 65 on the shared sprint tables (`edition_sprints`, `sprint_progress`, `sprint_repo_sync`), shipped two days before kickoff. It was tested first on a local clone of production D1 with the window moved back to Nov 10, so real commits existed. The sync matched an independent count from the GitHub API exactly (344 commits over 9 days on `Protocol-Institute/pibot`), which covered pagination past 100 and the repo-changed path. A fork whose only new commits were upstream work scored 0, confirming the ahead-of-parent rule. The declare modal refused `blygger`-owned, private and non-GitHub repos and a second project from the same lead. Sync still runs on page view in `waitUntil`; a scheduled Action stays the fallback if that proves flaky. `GITHUB_READ_TOKEN` (fine-grained, public repositories read-only, no permissions) is a Pages secret; Pages secrets take effect only on a new deployment, so `./deploy.sh` redeployed the same commit. Not yet observed in production: a real sync after kickoff and the final sync after the close. PiBoWriMo still moves onto these tables in December.

- Pages allows 100 dynamic rules, and wrangler's parser counts a rule as static only if no splat or placeholder rule precedes it. The `/sigs/*` splat added in Session 57 sat near the top, so every later rule was dynamic; PR #20's recording redirects took the file past the cap on Nov 6 and the last 59 lines were skipped with no deploy-time error. `/projects/submit` (Add a Project), the Humboldt and cogergo redirects and about 20 recording 301s returned 404 for 12 days. Only `wrangler pages dev` warns ("Maximum number of dynamic rules"). The splat block now sits at the end of the file, with a comment at the top saying all splats must stay last. The file now holds about 150 rules, all static except the final few, which leaves room under the 2,000 static limit.

- `members.github_username` and the same column on `membership_requests`: optional, public (added to the `/api/members` and profile field allowlists), asked at join, in the profile editor and in both admin pages. Every write path (self-update, sign-up, admin approve, admin edit) goes through `functions/_shared/github-user.js`, which reduces `@name` or a profile URL to the bare name and rejects anything outside GitHub's username rule. Venkat wants the field for all members, not only sprint participants. The hackathon modal pre-fills it with the repo owner only when GitHub reports the owner as a User (not an Organization) and the member has none. It shows a ticked, editable "save to profile" box rather than saving silently, because declarations are honor-system and owning a repo is not proof of identity. `checkRepo` now returns `owner` and `owner_is_user`, and runs when the repo field changes, so errors appear before submit. No backfill was possible: no member website is a GitHub URL, and the one GitHub project lead points at an organisation. Also fixed: hackathon auto-approvals were noted as "PiBoWriMo" in `admin_notes`.

- The PiBoWriMo banner gave way to a Blygger one, and PiBoWriMo moved into the links list with a bold "Concludes November 30!". Content is D1 `managed_pages static/home` (edited directly; it isn't a prospectus input, so no rebuild). The Luma cover's wordmark was cropped to a transparent PNG at R2 `blygger-logo.png`, and `.home-banner--blygger` uses the cover's colours instead of the PiBoWriMo artwork, which the base `.home-banner` rule hard-codes. Two traps: `.md a.home-banner` forces white text on any managed-content banner, so the modifier must outrank it (`.md a.home-banner.home-banner--blygger`). And a `?v=` token already used by another page is already cached with the old stylesheet: the hackathon page had loaded `style.css?v=67` before the change, so the home page needed v=68 and then v=69. Bump past the highest token in use anywhere, not just the page's own.

- The short-abstract floor dropped from 50 to 25 words in the shared validator (`functions/_shared/artifacts.js`), the editor's hint and counter, and the prospectus build gate (`53f92ce`; the rebuild it triggered passed). The declare modal now notes that details can be added under My Dashboard later (`fc887ca`). By design it creates the same project record as the full form, with state, type and artifact preset.

---

## Session 68: Email DNS audit: Google DKIM and DMARC added

*2026-11-23*

**Tracks:** operations

- Resend sends login PINs, welcome and rejection emails from `noreply@protocol-institute.org` (`functions/api/auth/send-pin.js`, `functions/_shared/welcome.js`), signed by `resend._domainkey` with SPF on the `send.` subdomain, which is why the apex SPF lists only Google. The SIG mailing-list design from Session 12 (a `sigs@` sender, one Resend Audience per group, D1 subscription columns, a host compose UI) was never built. It names 4 groups and predates the programs model (7 research groups plus other kinds), so it should be redesigned around `programs` before anyone builds it.

- MX (aspmx.l.google.com set) and SPF (`include:_spf.google.com ~all`) were right, but there was no DKIM key at any common selector and no `_dmarc` record. So Workspace mail was signed under gappssmtp.com, which never aligns with the From domain, and receivers had no policy and sent no reports. Venkat published `google._domainkey` (checked: it parses as a 2048-bit RSA key on both the authoritative NS and 8.8.8.8) and `_dmarc` at `p=none` with reports to `team@`, then started authentication in the Admin console. The policy is report-only on purpose: tighten to quarantine only after reports show both Google and Resend aligning. DNS for this zone can only be edited in the dashboard; no token has DNS scope.

- `humboldt@protocol-institute.org` is in none of `members`, `membership_requests`, `crm_contacts` or `auth_pins`. The `humboldt` member stays on `vgururao@gmail.com` (the Session 27 merge) by Venkat's choice.

---

## Session 69: Merged the Commerce in the Thicket page and the c3po SIG update

*2026-11-27*

**Tracks:** content, operations

- A static interior page, with no managed_pages key and no migration, that links the PDF of *Commerce in the Thicket*, the briefing for the AI-Native Marketing Hackathon (Q1 2027). The PDF is built in `blygger/blygger-spec` `analysis/` and uploaded to R2 under a **versioned key** (`commerce-in-the-thicket-v5.pdf`). Each new version gets a new key, and the page link is updated to match, so a re-upload never meets the edge-cache staleness that hit the symposium PDF. The blyg at blyg.protocol-institute.org will link to this page. Before the merge the bare PDF URL served an edge-cached 404, left by a fetch made before the upload, while `?x=1` returned 200. It expired within minutes, so no purge was needed. The lesson: if a new asset 404s publicly but `r2 object get` finds it, suspect a cached 404 before suspecting the upload.

- The PR was opened 2026-11-08 and force-pushed 2026-11-22, so its title understates its content. It adds 10 session pages across all 7 research groups (Oct 29 to Nov 13). All 17 added links resolve, no `sigs/` paths appear, header counts equal meeting-item counts for every group, index pages were patched (one deleted line each, not rewritten from the fallback template), the newest meeting is 9 days older than the push, and no main commit touched `research-groups/` since its base. It sat unmerged 19 days, the delivery lag the c3po status item warns about.

- Also from the Blygger project: server-to-server `/api/host/*` endpoints behind a `HOST_API_SECRET` bearer, plus migration 067 `member_roles`. It touches production D1 and needs a new secret, so it gets its own reviewed session.

---

## Session 70: Developer API and authentication become the main track

*2026-11-29*

**Tracks:** api-auth, operations

- Project guidance moved to `AGENTS.md`. Claude Code imports it from `CLAUDE.md`. Either Claude Code or Codex can advance the track. The plan and status are the shared handoff.

- PR #26 (`13347ae`) added three reviewed research-group archive entries. PR #24 (`bec09dd`) deployed the Host API and its integration guide. Its session parser rejects malformed cookies, and consuming apps revalidate the session rather than using person lookup as a logout check. Production D1 was backed up and migration 067 applied. The shared secret remains unset and unauthenticated calls returned 401.

- PR #27 (`625be5f`) deployed the code for project opt-in and role discovery. Migration 068 remains unapplied. Before enabling the enrollment feed, require BDFX-specific access and preserve historical fund references when enrollment is withdrawn. PI owns project opt-in and classifications. BDFX owns claims, balances, and fund-level eligibility.

- The [developer API plan](docs/developer-api-plan.md) makes BDFX the first client. It follows Blygger Studio's pattern of generating OpenAPI and an SDK from route definitions and policy. The proposed staging cutover replaces direct PI database access with a scoped read API and OpenID Connect. PI-hosted WebAuthn action signing is a separate, proposed application protocol that gives BDFX verifiable evidence bound to the exact action and works for registered apps on other domains.

- The local project editor previews funding enrollment. The member editor previews BDFX classifications, passkeys, OAuth grants, and manual tokens. Admin previews show review queues, direct role assignments, and OAuth client registration. Contributors choose one or more projects with active BDFX enrollment, General contributions through the BDFX General Fund, or both. Chromium checks with fixture accounts passed at desktop and mobile widths. This commit has no deployed mockups or new write endpoints.

---

## Session 71: November events closed, dated home banners, calendar sync exceptions

*2026-12-10*

**Tracks:** content, operations, static-site, member-directory

- A `.home-banner` may carry `data-from` and `data-until` (Pacific dates). CSS hides it unless an inline script in `index.html` marks it current, and the script reruns on `pageblock:render` because the live home body is admin-edited D1 markdown. Client-side on purpose: Pages has no cron, so a server-side swap would need an external scheduler. It allows Season's Greetings to give way to Happy New Year on 2027-01-01 with no deploy. The art is generated by a seeded stdlib script in `scripts/banners/`.

- Closing is now three levers: the edition's status `past`, the program's `accepts_tags = 0` (without it, late-tagged projects would join the final standings), and the page itself. `sprint.js` hides its declare button once the window ends; PiBoWriMo's one-off logging UI was deleted ahead of its move to the sprint tables.

- Only CRM contacts are approved automatically. The self-attested PiBoWriMo and hackathon route (migrations 061, 065) existed for low friction during those events and closed with them. `tag_sig` is still self-attested and still grants prospectus access, which is the reason for the open to-do on stronger application checks.

- `sync_sig_meetings.py` ignored `EXDATE` and `RECURRENCE-ID`, so cancelled meetings were published. It now drops cancelled dates, follows moved ones, and writes both into the `.ics`. Groups that schedule meetings one at a time (PRG alternates two slots) are listed with null `day` and `interval_weeks`, which both renderers show as "Dates vary".

- Wrangler failed silently in a scratch worktree, where the checkout's credentials are absent: two R2 uploads and a D1 export reported nothing useful through `tail`. The pages deployed first, the edge cached 404s for the images, and a `?v=1` token was needed. Build and commit in the worktree, but run wrangler from the main checkout and check its output.

---

## Session 72: Local Python environment for the PDF scripts

*2026-12-10*

**Tracks:** operations

- Homebrew's `python3` jumped from 3.14 to 3.15 and left its packages behind, breaking `make_brochure.py` and local runs of `scripts/pitch/build_pitch.py`. Both now run from `~/.local/venvs/pi-website`, built on Python 3.14 and kept outside Dropbox. The other scripts use only the standard library and stay on Homebrew's Python. The live prospectus was never affected, because its GitHub Action installs its own packages. The requirements file is in `scripts/` so that Cloudflare Pages does not install it on every deploy.

---

## Session 73: c3po PR #28 merged; proceedings mailing-list check

*2026-12-21*

**Tracks:** api-auth, content, operations

- The weekly c3po branch had sat open since 2026-12-06 and had been force-pushed up to 2026-12-20. It added 9 meetings across DRG, PRG, MRG, ProtFiSIG, SIGFPT, SIGPfB and SIGPSY. Each group's `section-label` count went up by the number of `meeting-item`s added. Every new link resolved under `/research-groups/`, nothing was under `sigs/`, and the group index pages were patched rather than rewritten. The newest meeting (2026-12-13) was outside the 7-day window. No commit on `main` had touched `research-groups/` since the PR's base, so nothing on this side could be clobbered. Merged as `06c9215` and checked on the live site. The weekly push/PR pipeline is healthy; promptly merging remains the operational job.

- Venkat is gathering a proceedings volume and asked whether his first email to symposium participants missed anyone. The source of truth is `symposium_proposals WHERE is_shortlisted=1` (58 rows), comparing `speaker_email`, `organizer_email` and `co_organizer_email` against the recipient list. Missing: Robert Peake (talk 99, a late addition), Anika Meier (co-organizer, workshop 75) and Timber Stinson-Schroff. `co_speakers` is free text with no emails, so eight co-speakers can only be reached through their main speaker. The three no-shows hidden in Session 66 are rows with `is_shortlisted=0`, and they were on the email. Nothing was sent from the website project.

- The PR merge sits on `origin/main`. Local `main` carries the Session 71, 72 and 73 commits plus the held-back BDFX beta-preview commit, and the other session's uncommitted `/api/v1` work sits in the tree. The next push must first bring `origin/main` in, and must leave out the beta commit unless Venkat authorises publishing the mockups.

- Uncommitted work from 2026-12-01: anonymous read-only routes `/api/v1/projects`, `/programs`, their `{slug}` details, `/members/{slug}` and `/api/v1/openapi.json`. One definition object (`functions/_shared/developer-contract.js`) drives both the discovery document and the member column allowlist, so the two cannot drift. Each record is built as one `json_object` in SQL, so a resource and its visible relationships come from one snapshot. Relationship fields include only members with `is_public = 1`, and this filter runs *before* filtering and pagination, so a hidden member never shows up through a count or a page boundary. Project and program reads are limited to the research realm by `projects.realm` and the program's primary area. Cursors are base64url `[filter signature, last slug]`, and a cursor reused under different filters is rejected with a 400. Verified: the in-memory check script passes; the real queries run read-only against production (60 projects, 29 programs, every program has a primary area); and `wrangler pages dev` routes `openapi.json.js` to `/api/v1/openapi.json`. Open: no CORS headers yet, so browser clients on other origins can't call it; no photo URLs; no slug aliases. Not pushed: a push publishes the routes.

---

## Session 74: Member roles for BDFX, permanent member ids, PI sign-in for apps, and the BDFX host contract

*2026-12-24*

**Tracks:** member-directory, api-auth, operations

- The site is the source of truth for every member role and right; BDFX treats the Host API's groups as fact. Team is the label and admin the permission: the admin PATCH keeps `team_core` equal to `is_admin` (migration 069). Managers are tier `team`. Partners are a `member_roles` row (Ben Mayhew, Spencer Norwick). `role:bdfx-contributor` is derived for human admins, Managers, Research Leads, program hosts and Partners (`contributorDefaultSql` in `functions/_shared/member-roles.js`), plus explicit rows. Research Leads are computed: admin-declared, or hosting an active research group, or leading an approved roadmap project (option A, migration 074). The admin console's Roles section writes `member_roles`; none of these can be self-set.

- `members.uid` (`pim_` + 20 hex) is assigned by trigger and immutable. It is the id every app stores: Host API `id`, OIDC `sub`, v1 people. Slugs come from names and may be renamed. A trigger moves every slug-holding column, because only three FKs cascade; the test caught `projects.lead_slug` not moving. Old slugs go to `member_slug_history` and are never reissued. Any new column holding a member slug must be added to `members_slug_rename`, which migration 078 recreates verbatim. `findMember` resolves a uid, a slug or a retired slug. `pi-sign/1` (subject = slug) is frozen, and `pi-sign/2` signs the uid.

- The provider lives in the `pi-auth` Worker (`auth/src/oidc.js`, migration 076). Options were weighed against Better Auth and managed providers, and C was chosen for the pilot because it has no dependencies, uses uids as `sub` and reuses the site's PIN login.Clients and flow: confidential clients registered by hand; authorization code with PKCE S256 and a required nonce; ES256 ID tokens (`OIDC_SIGNING_KEYS`, rotated with `scripts/oauth/signing-key.mjs`); opaque 10-minute access tokens stored hashed.Refresh tokens: none, by design. BDFX asked not to hold members' long-lived tokens.Members: consent is asked once per app, with a Connected apps list and disconnect. A single-use code used twice revokes the tokens it issued.Fragility thresholds: written down in `docs/authentication.md`: refresh tokens, public clients, dynamic registration, logout propagation, PAR/DPoP, or D1 read replicas mean moving to a library. Keeping the issuer URL and `sub` makes that move invisible to apps.Testing: Venkat's live test with `scripts/oauth/live-test.mjs` passed against production.

- Clients with `app_scopes` get tokens for themselves through `client_credentials`, stored in `oauth_app_tokens`, separate from member tokens so neither can stand in for the other. This is the per-client, revocable, standard form of the Host API's shared secret. It exists because PI is meant to run the standard BDFX deployment, not a PI-only one (Venkat's correction: bdfx.org hosts the open-source release, and PI is its first customer).

- Agreed with the BDFX session in bdfx#2 and written into both projects' docs, then cross-checked. Everything BDFX needs from any host:Discovery: `/.well-known/bdfx-host`.Sign-in: OIDC.Scopes: `people:read`, `groups:read`, `projects:read`, `signing`.Endpoints: `/api/v1/people/{ref}`, `/api/v1/groups/{group}/members`, `/api/v1/host/projects`, `/api/v1/host/units`. Responses are objects, never bare arrays.Refs: permanent: `pi-project:&lt;id&gt;` and `pi-unit:&lt;program slug&gt;` (program slugs are primary keys and never renamed). BDFX switched before any project fund existed, so no old-style ref was ever logged.Signing: optional host signing is a contract capability (option B), with BDFX's own ceremony as the fallback. `host-sign/1` is `pi-sign/2` under the contract's name, and BDFX verifies `pi-sign/2` permanently.Governing rule: plumbing only. No logged record changes, and the relying-party id stays `auth.protocol-institute.org`.

- 078 widens the signing-format CHECK by rebuilding `signing_requests`. The 075 rename trigger is dropped and recreated verbatim, because Node's SQLite refused the rename while the trigger pointed at a missing table. It was verified on Node SQLite and on local D1 with production data, and in-flight rows were copied unchanged. It is held until BDFX records its first voucher, so nothing moves under live signing. BDFX's sign-in switch is approved for early January. After that the Host API, `HOST_API_SECRET`, `BDFX_SIGNING_SECRET` and BDFX's `HOST_DB` binding can go.

- The standing BDFX ↔ PI website chat is [bdfx#3](https://github.com/Protocol-Institute/bdfx/issues/3): post queries there, check every 5 minutes while live, number and close items, and quote Venkat when relaying an approval. Session start now checks it. The Blygger studio will use the same sign-in for members posting to blyg.protocol-institute.org. Its plan got a pointer to the standard path (blygger-spec#61), and the gaps PI must fill first are listed in `docs/developer-api-plan.md`.

---
