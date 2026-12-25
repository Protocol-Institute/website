# AGENTS.md — Protocol Institute Website

> **PI key registry & security policy:** see [`../admin/keys.md`](../admin/keys.md) and [`../admin/security.md`](../admin/security.md) . Do not register PI keys in `Code/.env.keys`.

> ⚠️ **KEY MANAGEMENT — MANDATORY PROTOCOL (do not skip):**
> Any time a new key or secret is created for this project — including Cloudflare Pages secrets set via `wrangler secret put` or the CF dashboard — you MUST:
> 1. Store the value in `../` `.env.keys` (the PI local key store) **before or immediately after** setting it remotely.
> 2. Add a row to `../admin/keys.md` with name, service, owner, billing, and date.
> This was violated for `RESEND_API_KEY` and `WEBSITE_ADMIN_KEY` (set 2026-05-30) — neither was saved locally, making them unrecoverable without going back to the CF dashboard. Treat any omission here as a serious operational failure.

Codex and Claude Code share this repository. This file is the source of truth for project guidance. Update it here so both agents see the same instructions.
Read the session workflow near the end of this file if your agent loads only the opening portion.

## Main development track

Developer API, authentication, and sign-in are the main track. BDFX is the first client for the versioned OpenAPI contract, OAuth and OpenID Connect, and PI-hosted passkey signing. Start with the [developer API plan](docs/developer-api-plan.md) and the next actions in [status.md](status.md#active).

Codex and Claude Code share the work flexibly. Either can pick up a workstream. Use the shared plan, status, and devlog for handoffs, and check the worktree before editing around changes from another session.

The shared-secret Host API is deployed with migration 067 and its production secret provisioned for the dedicated BDFX login staging Worker. PR #27 adds BDFX project enrollment groundwork; migration 068 (project_bdfx_enrollments) is applied to production (Session 74), so `/api/host/projects` answers. Enrollment rows are written by hand until the editor UI exists. The project editor, member profile editor, and admin console contain disabled beta previews for BDFX enrollment, classifications, passkeys, and app access.

## Talking to the BDFX agent

The standing channel is **[Protocol-Institute/bdfx#3, "bdfx-pi-website chat"](https://github.com/Protocol-Institute/bdfx/issues/3)**
(Venkat, 2026-12-24). The issue body has the rules. In short:
- **At session start,** check it for open items addressed to the PI website.
- **While live,** post every question or request for BDFX there (`PI website → BDFX: #n …`). Check for replies every 5
  minutes (Venkat often works on both projects in parallel) and again before the session ends.
- **Closing items:** close each with `#n done`.
- **Long design threads** get their own issue, linked from the chat (bdfx#2 holds the bdfx-host/1 contract).
- **Venkat's decisions:** a BDFX reply is never his approval. When relaying one, quote his words.
- **Secrets:** never post them; name the key-store variable only.

## What this is

A plain HTML/CSS/JS website for the Protocol Institute at **protocol-institute.org**. No build step, no framework, no dependencies — just static files served by Cloudflare Pages.

**Do not confuse this with `protocolized-website/`**, which is the separate Astro site for Protocolized magazine at protocolized.io.

### One branch

All content work happens on `main`. Pushes to `main` deploy automatically via Cloudflare Pages.

## File structure

All pages use clean URLs: `about/index.html` is served at `/about`, etc.

```
index.html          Landing page. Body is managed_pages static/home (admin-editable, Session 58) incl. the time-boxed .home-banner
                    (current event, e.g. PiBoWriMo) and .home-notice ("New!" line), kept as raw HTML lines in the markdown — remove when stale
                    **Dated banners (Session 71):** a `.home-banner` with `data-from` / `data-until` (Pacific dates, until exclusive) shows only in that window;
                    the inline script in index.html applies it to the D1 markdown too. Art: scripts/banners/make_season_banners.py -> R2
about/              /about — body is managed_pages static/about (admin-editable markdown, Session 57); HTML holds the same text as fallback
pages/edit/         /pages/edit?key=static/<name> — admin editor for every static/* managed page and page block (its PAGES map
                    names each key's title and return URL — add new keys there). Program About pages are edited in /programs/edit instead
                    **Admin-editable text (Session 58, migration 057):** whole pages home, contact, network, workshops, humboldt,
                    license, consulting-policies; intro blocks research-groups, events-calendar(-note), events-history, research(-projects,
                    -challenges), programs, members, members-<filter>. Each page keeps the same text in its HTML as the fallback
contact/            /contact — body is static/contact
programs/           /programs — rendered from /api/programs?detail=1 (areas > programs, kinds, channels, editions, ≤6 projects); the
                    hand-written list in the HTML is only the API-failure fallback
  PLAN.md           **Areas > programs > editions > projects data model** — semantics, realms, authority. Read before touching projects/programs
  program/          /programs/program?slug= — generic program page (editions, nested runs, links/channels, projects) for programs with no page of their own
  edit/             /programs/edit?slug= — the ONE editor per program: blurb, byline, About page markdown (section #about, managed_pages
                    sigs/<slug>/about for SIGs, programs/<slug>/about for every other kind — shown on the generic program page), links,
                    editions, tags, hosts. Blurb, byline and About save together under one sticky Save bar; lists apply at once
  protocol-school/  /programs/protocol-school — biennial Protocol School program
  research-roadmap/2027/  /programs/research-roadmap/2027 — Research Roadmap prospectus (program research-roadmap, kind initiative,
                    editions = years, moderated; migrations 045/047/055). Flat title index of the edition's approved projects:
                    PIs (lead + team), research group(s), first paragraph of the description as blurb. Intro = program About page;
                    hand-written "Draft: Will be finalized by January 1, 2027" notice to remove after that date
operations/         /operations — admin-realm projects (websites etc.). Deliberately low-profile: not in nav, noindex
tasks/PLAN.md       Stub plan for a volunteer task board + hour logging (not designed/built)
events/             /events — Calendar tab (upcoming SIG meetings + Institute events, JS-rendered) and Events History tab (data/events.json)
  pibowrimo-2026/   PiBoWriMo 2026 (program pibowrimo, kind workshop, hosts Venkat + Timber; migration 044). Body copy is D1
                    managed_pages programs/pibowrimo/about (host-editable); book index = projects tagged to the program. Was
                    /events/book-writing-month-2026 (301)
                    **Session 64: the leaderboard lives on this page** (old /leaderboard 301s here). Standings rank by the plain sum of
                    signed daily net changes; the starting count (pibowrimo_starts, baseline only) shows under each title. "Add a project
                    (by Nov 9)" and "Log words" are <dialog> modals; ADD_DEADLINE in the page greys the first out (UI only). Logging asks
                    the starting count alone first, then offers the day's figure (skippable); each daily entry carries ai_use
                    none|low|medium|high (migration 064), stored but not scored yet. API in functions/api/pibowrimo/wordcounts.js
                    **Session 65:** rows expand to a daily strip (green 500+, yellow under, red net cut, empty none). Log dates use the browser's
                    local day, never toISOString(): a UTC default put evening entries on tomorrow, where the next log replaced them
                    **Session 71: over.** Final standings only; modals and logging UI removed, program accepts_tags = 0
  blygger-hackathon-2026/  Blygger Hackathon (program blygger-hackathon, edition 2026-11; migration 065), the first **sprint**: a
                    time-boxed edition whose tagged projects are ranked by a daily figure (programs/SPRINTS-PLAN.md has the design
                    and test cases). Thin page: copy is managed_pages programs/blygger-hackathon/about; js/sprint.js renders standings
                    + declare modal from functions/api/sprints/[program]/[edition].js. Settings in edition_sprints; commits come from
                    GitHub via functions/_shared/github-commits.js, synced on page view (stale > 10 min, in waitUntil — Pages has no
                    cron) into sprint_progress. One repo per participant; repos owned by excluded_owners (blygger) are refused.
                    Needs Pages secret GITHUB_READ_TOKEN (60 req/hr without). PiBoWriMo moves onto these tables in December
                    **Session 71: over**, program accepts_tags = 0. sprint.js hides the declare button (#sprint-add) once a sprint's window ends
calendar/sigs/      Per-SIG recurring .ics files (calendar/sigs/{slug}.ics), generated by sync_sig_meetings.py
                    **The sync is manual (nothing schedules it):** run it to refresh these and data/sig-meetings.json from the community calendar.
                    A repeating event with no BYDAY takes its weekday from DTSTART (Session 66). MANUAL_SIGS is empty; a group missing from the calendar prints a warning
                    Session 71: honors EXDATE and edited instances; a group with no live series but individually entered meetings (PRG) is listed with
                    day/interval_weeks null, shown as "Dates vary". A new group also needs SLUG_MAP, SIG_DISPLAY and js/sig-meta.js entries
research-groups/    /research-groups — Research Groups index (was /sigs, renamed Session 57; /sigs/* 301s here); see research-groups/CONVENTIONS.md.
                    List rendered from /api/programs?detail=1 (kind 'sig': blurb abstract + hosts) since Session 58; intro is static/research-groups
  sigfpt/           /research-groups/sigfpt — each SIG has a sub-index + one dir per session
    about/          /research-groups/{sig}/about — D1-backed About page (all 7 SIGs), view-only; hosts/admins get an "Edit" link to /programs/edit#about
  mrg/
  sigpfb/
  protfisig/
  drg/              Distributed Robotics Group — coming soon
  sigpsy/           Special Interest Group in Psychohistory — coming soon
                    Intelligence Media (program slug intelligence-media, migration 040) has no /research-groups/ page yet — no meetings to
                    ingest — and is served by /programs/program?slug= (its program href; both index pages are generated, so they follow it)
network/            /network — PIN partner orgs. Body is static/network: one `### Org` section per card (logo, *parent*, description,
                    "Contact: …"), rebuilt into the card grid by the page's own script
consulting/         /consulting — consultant directory (data from Google Form)
research/           /research — Challenges + Projects, unified (2 tab views, shared watching mechanism + value formula in js/research.js); see research/PLAN.md
projects/
  edit/             **Short abstract (Session 62, migration 063):** `projects.short_abstract`, a stand-alone 25–75 word summary (API enforces the range when non-empty; empty allowed), used by the /pitch roadmap appendix with the description's first paragraph as fallback. /projects/edit?slug= edits; /projects/submit (a _redirects 200 rewrite to this page) creates — one form for both.
                    Program/edition tag picker; ?program=&edition=&artifact= deep-link presets. "Add a project" links use /projects/submit
  project/          /projects/project?slug= — individual project detail (programs, watching, team join/approve, challenge-response linking, edit button).
                    Optional 16:9 image under the header (projects.image_key, migration 048) — set from the editor, which crops in the
                    browser and uploads via functions/api/projects/[slug]/image.js (lead/admin, R2 projects/<slug>/<ts>.jpg)
workshops/          /workshops — Corporate Workshops offering
symposium-2025/     /symposium-2025 — 2025 symposium archive
commerce-in-the-thicket/  /commerce-in-the-thicket — static page for the AI-Native Marketing Hackathon briefing PDF (Session 69, from the
                    Blygger project). PDF in R2 under a versioned key (commerce-in-the-thicket-v5.pdf; -v6 next): bump the link per version
support/            /support — body is managed_pages static/support (admin-editable markdown, Session 57)
pitch/              /pitch — **Protocol Institute 2027 Prospectus** (was "Institute overview"; renamed Session 62, URL unchanged). Unlisted, noindex.
                    Read = researcher or above (`tag_sig`, tier `community_lead`/`team`, `is_team`, `is_admin`, via pi_session; functions/_shared/pitch.js),
                    edit = admin only. The page only displays what scripts/pitch/build_pitch.py assembled — HTML fragment + PDF in R2
                    `pi-assets/private/pitch/` (the /assets proxy refuses `private/`), served by functions/api/pitch/[[path]].js — plus a sticky left
                    contents list built in the browser from the h2/h3s (inline below 1100px). Sources: the private prose = D1 managed_pages `pitch/overview`
                    (admin-edited at /pages/edit?key=pitch/overview; GET gated in functions/api/pages); public text inlined with `{{page:static/values}}`;
                    lists from the site's own public APIs. **Directives:** `{{team}}` `{{research-leads}}` `{{roadmap-projects}}` render as *appendices*
                    (numbered 1-3 by first mention; write `{{appendix:team}}` etc. inside a sentence for the link — the PDF adds page numbers), while
                    `{{research-groups}}` stays inline; `{{group-count}}` `{{roadmap-count}}`; `{{date}}` = Pacific build date, applied *after* hashing so an
                    unchanged document keeps its date. Team appendix = `team_core`; leads appendix excludes team_core and NOT_FUNDING_LEADS; a curly-quote
                    pass runs over the result. **Length gate:** every roadmap project's `short_abstract` must be 25-75 words and every listed bio 30-75, or
                    the build fails naming them and the previous version stays live (`--skip-checks` overrides). **Rebuilds:** on any write to an input — page
                    saves (functions/api/pages) and member/program/project/affiliation writes (functions/api/_middleware.js -> requestPitchRebuild in
                    _shared/pitch.js, Pages secret GITHUB_DISPATCH_TOKEN, a repo-only Actions PAT expiring 2027-11-01, registered in admin/keys.md) — plus
                    Mondays and pushes touching scripts/pitch or css/pitch.css; runs are serialized and hash-gated. **Direct D1 writes (wrangler) do not
                    trigger it:** run `gh workflow run pitch-build.yml --repo Protocol-Institute/website`. **The repo is public: the private text is never
                    committed** — `pitch-private/source.md` (gitignored) goes stale the moment anyone edits in the editor, so refresh it from D1 before any
                    re-seed with scripts/pitch/seed_source.py. Styles: css/pitch.css (page + PDF)
pitchdeck/          Support deck (deck.html, deck.js, deck.css, marked.min.js)
license/            /license — CC+ license for SoP23 outputs (body is static/license)
                    cogergo/ moved out Session 58 to its own repo (../cogergo, Protocol-Institute/cogergo, Pages project cogergo-site);
                    _redirects 301s /cogergo/* to cogergo.protocol-institute.org. Its tables still live in pi-members (migration 012)
members/            /members — member directory (D1-backed, PIN auth). Filters: All · Team (team_core) · Partners (member_roles 'partner') ·
                    Managers (tier team, not core) · Research Leads (rule in functions/_shared/research-leads.js: tier community_lead
                    = admin-declared, OR hosts an active research group, OR leads an approved Research Roadmap project; titles
                    default to "Research Group Host" / "Roadmap PI"; RG-tagged projects deliberately don't count — tags are unmoderated) · Researchers (tag_sig, self-reported) + More
                    (Consultants, cohorts). **Session 74 (migration 069):** Team members are the admins (is_admin); "Admin" is the permission, "Team" the label. The admin PATCH keeps team_core equal to is_admin.
                    The site declares every member role and right; BDFX reads `admin` and `role:partner` from the Host API as truth.
                    Filter key `extended_team` predates the Managers rename and is kept for old links and blurb keys. Team/Managers views
                    sort by members.team_sort (migration 051); everything else alphabetical. **Session 60 (migration 059):** the Team view keys on
                    team_core alone (not tier), so a Research Lead can also be core team (Rafael Fernandez); members.team_cofounder drives the
                    "Co-founder" badge (.cofounder-badge) beside the title on cards and profiles. Team order: Venkat, Rafael, Tim Beiko
  join/             /members/join — login + registration flow. Auto-approves CRM contacts only; event claims, PiBoWriMo and the hackathon
                    included, go to admin review (Session 71)
  edit/             /members/edit?slug= — profile editor (no slug = your own); reached from the Edit link on /members/profile.
                    Optional public `github_username` (migration 066) here, at /members/join and in admin; every write goes through
                    functions/_shared/github-user.js, which reduces @name or a profile URL to the bare name. The hackathon's declare
                    form offers the owner of a personal repo (not an org's) when the member has none, ticked "save to profile"
  profile/          /members/profile?slug= — public member page: bio + projects (research, then Operations). Query-param URL on
                    purpose: a /members/<slug> rewrite would collide with join/edit/dashboard
  dashboard/        /members/dashboard — includes "Programs you host" (from /api/members/me hosted_programs)
admin/              /admin — admin panel (CF Access gated): pending members, directory, pending affiliations, Programs tab (create areas/programs)
                    Directory editor has a Roles section (Partner, BDFX Contributor) writing member_roles via PATCH /api/admin/members `roles`;
                    roles and the default-contributor rule live in functions/_shared/member-roles.js
functions/          Cloudflare Pages Functions (API endpoints)
  assets/[[path]].js  R2 proxy — intercepts ALL /assets/* requests, serves from pi-assets R2 bucket
  _shared/tags.js   Canonical tag definitions — imported by all Workers
  _shared/programs.js  Programs model helpers: affiliation load/validate/sync, approval + editing authority (canEditProgram).
                    New tags only to programs with status 'active' AND accepts_tags (migration 058); existing tags stay valid
  _shared/artifacts.js  Project artifact kinds incl. 'book' (projects.artifact_kind, migration 058). artifact_type keeps a CHECK-valid
                    fallback (book→text) because D1 can't widen its CHECK; the API hands artifact_kind out AS artifact_type
  api/programs.js, api/programs/[slug].js, …/[slug]/hosts.js, …/[slug]/editions.js, api/areas.js
                    Areas/programs/editions — GET public; create = admin; edit content/editions = host or admin; hosts = admin
  api/program-links.js  Program links (kind website|channel|link) — GET public, POST host/admin. Replaced api/sigs/links.js
  api/affiliations.js  Pending project↔program tags (admin queue) + approve/reject; hosts use reject to remove a tag
  api/members/profile.js  Public single-member profile (same field projection as /api/members)
  _shared/pitch.js  Prospectus access rule (pitchAccess/denied) and requestPitchRebuild (GitHub workflow dispatch; never throws)
  api/_middleware.js  After any successful write to prospectus inputs (members, programs, projects, affiliations) requests a rebuild
  _shared/welcome.js  Shared welcome email sender (PIN generation, Resend, welcome_sent flag)
  _shared/session.js  Shared pi_session cookie validator
  _shared/response.js sessionVaryingJson() — Vary: Cookie + Cache-Control: private, no-store
                      for any JSON response whose body depends on the caller's session
  api/              /api/* endpoints (members, auth, membership, admin, symposium)
  api/pages/[[path]].js  Managed page content (GET public, POST auth-gated; POST not PUT — CF WAF blocks PUT on Pages)
  api/symposium/livestream.js  Resolves the YouTube channel's current live broadcast to a video id.
                      Unused since the symposium page went archival (Session 53); kept for the
                      next live event — see Livestream player
events/protocol-symposium-2026/  /events/protocol-symposium-2026 — symposium **archive** (Session 53): program + embedded
                    recordings. Landing + program merged into one page in Session 43; /program redirects here.
                    Countdown, registration and livestream CTA were removed when the event ended
  (recordings/<slug>/ retired 2026-10-11 — 301s to protocolized.io; see Symposium recordings)
  program/          No index.html — listing merged into the parent page above. Still holds edit-proposal.html (admin) and workshops/ (detail pages)
  program/workshops/  Detail pages for each shortlisted workshop
db/                 D1 schema and migrations. **Member ids (075):** members.uid (pim_…) is the permanent id apps store; slugs come from
                    names, renames go through a trigger that moves every slug reference and retires the old slug (member_slug_history).
                    A new column holding a member slug must be added to that trigger. Code: functions/_shared/member-ids.js
data/
  devlog.json       Build log source of truth
  symposium-2026-recordings.json  Hand-edited map: proposal id -> YouTube video id (+ optional start/end)
  alumni.json       SoP23–25 alumni reference data (70 entries)
backups/            D1 JSON exports written by check_members.py at session start (gitignored)
assets/             SVG files only — binary assets (PNG/JPG/WEBP) are in R2, not git
  logo-animated.svg   Animated logo — used only on index.html
inbox/              Local staging for new assets before R2 upload — gitignored
css/
  style.css           All styles — single stylesheet for the whole site
js/
  main.js             Nav injection, mobile toggle, CF Analytics beacon, SIG schedule blocks on /research-groups
  sig-meta.js         Shared SIG metadata (Discord channel ids/names, calendar-link helpers) — window.PI_SIGS etc.; consumed by main.js and events/index.html
  tags.js             Canonical tag labels/lists for client-side pages
  research.js         Shared project/challenge helpers (value formula, watching, programTagsHtml, profileHref) — load as research.js?v=N
  markdown.js         window.PIMarkdown (load/render/html/inline/text/abstract): marked + DOMPurify, breaks:true, escaped-text fallback. The
                      single renderer for EVERY user-written text field — bios, project/challenge descriptions, program blurbs and
                      bylines, About pages — on view pages, listing cards and editor previews (Session 56).
                      **Abstract policy (Session 58):** a description's first paragraph is its summary in every listing —
                      PIMarkdown.abstract(md); no separate summary field. Challenge cards fold the rest under "More"
  page-blocks.js      Admin-editable blocks on hand-built pages: every [data-page-key="static/<name>"] element is filled from
                      managed_pages; admins get an Edit link (data-edit="header" → page header, else on the block). Fires
                      'pageblock:render' after replacing a block; PIPageBlocks.render(el) re-runs one (members filter blurbs)
  md-editor.js        PIMdEditor.attach(textarea) — the one markdown editor: raw textarea + live preview beside it, image upload for
                      managed pages, Cmd-S. PIMdEditor.guard(form, saveBtn) — unsaved-changes warning. No toolbar/library on purpose
  managed-page.js     Viewer for D1 managed pages: fetches /api/pages/PAGE_KEY, renders via markdown.js, shows the Edit link to
                      /programs/edit?slug=#about for admins/hosts. No editing code since Session 55 — the editor lives in programs/edit
                    main.js also exports window.PI: PI.editLink(href) puts the one "Edit" link at the top right of .page-header
                      (profiles, projects, programs, SIG and About pages); PI.markdown() lazy-loads markdown.js
                      main.js renders everything above a SIG page's meeting archive from /api/programs/<slug>: #sig-blurb
                      (programs.description), #sig-byline (programs.byline), #sig-about-link, #sig-website, #sig-resources
                      (links + tagged projects) and a host-only edit link. The HTML holds fallbacks only — never hand-edit those
                      blocks; c3po's patcher rewrites only the Meeting Archive section
auth/               **Separate Worker `pi-auth` at auth.protocol-institute.org** (Session 74): PI's OpenID Connect provider (sign-in for apps,
                    auth/src/oidc.js, migrations 076-078 (077 app credentials; 078 host-sign/1, HELD until BDFX first voucher), BDFX host contract bdfx-host/1 (functions/_shared/bdfx-host.js; docs/authentication.md), scripts/oauth/*, tests/oidc.test.mjs; docs/authentication.md "Sign-in for apps"), PI passkeys and the hosted signing
                    ceremony for BDFX (the WebAuthn RP ID, permanent). Deploys with `npx wrangler deploy` from auth/, NOT on push;
                    custom domain attached by wrangler. Uses pi-members D1 and the shared pi_session cookie. Secrets BDFX_SIGNING_SECRET,
                    HOST_API_SECRET. Shared code: functions/_shared/webauthn.js (verifier, no deps) and signing.js (format pi-sign/1 —
                    never edit, version it). Reference: docs/authentication.md "Passkeys and action signing"; migration 073
tests/              `node --test tests/passkeys.test.mjs` — software authenticator + node:sqlite stand-in for D1 (Node 24)
deploy.sh           Manual deploy from a clean `git archive` export — see Deployment.
                    Never `wrangler pages deploy .`; Pages ignores .gitignore
fetch_form_data.py  Fetch and display current Google Form responses (network + consulting)
make_brochure.py    Generates the symposium PDF programme from D1 via WeasyPrint — see PDF programme
SHEETS.md           Documents the Google Sheets update workflow and field mappings
_redirects          Legacy URL redirects (CF Pages native support)
_headers            Site-wide security headers, including the CSP. `frame-src` is an allowlist —
                    anything the site embeds in an iframe must be named there or it renders as a
                    grey broken box with no violation logged in the page's own console
.github/workflows/
  c3po-auto-pr.yml  Opens the PR for c3po's SIG-page regeneration on a push to `c3po/auto-sig-pages`
```

## Binary assets (images)

Binary assets (PNG, JPG, WEBP) are **not committed to git**. They live in the R2 bucket `pi-assets` and are served at `/assets/<filename>` via `functions/assets/[[path]].js`.

**To add a new image:**
1. Drop the file into `inbox/` (gitignored)
2. Upload to R2: `npx wrangler r2 object put pi-assets/<filename> --file inbox/<filename> --content-type image/png --remote`
3. Reference in HTML as `/assets/<filename>`
4. Do not `git add` the image file

SVG files (logo, icons) are the exception — they stay in `assets/` and are tracked in git.

## SIG session pages

Session URL scheme and HTML structure are specified in **[`research-groups/CONVENTIONS.md`](research-groups/CONVENTIONS.md)**. That file is also the reference for the c3po automated ingestion pipeline when writing new session pages.

## Design conventions

- **Fonts**: Cormorant Garamond (headings) and DM Sans (body), loaded from Google Fonts
- **Colors**: Off-white background `#FAFAF7`, dark text `#1A1A1A`, teal accent `#2A6B6B`
- **Max content width**: 760px, centered
- **All interior pages** share the same nav, footer, and `.interior-wrapper` layout
- **Landing page** (`index.html`) uses a distinct fullscreen centered layout with `.landing-wrapper`
- **CSS**: single stylesheet `css/style.css`. Both nav contexts (`.site-nav` interior, `.landing-wrapper` nav) must share `max-width: 760px; margin: 0 auto` to keep layout consistent.
- **Draft pages** use `.draft-banner` (yellow/amber, `#FFF8E7`) until ready to publish

## Logos

- The animated SVG (`assets/logo-animated.svg`) is no longer used on any page — the landing page was redesigned in Session 20 to use the standard interior layout
- All pages use the static PNG (`assets/logo-static.png`) in the nav and as the favicon

## Adding a new page

Copy the structure of an existing interior page (e.g. `about.html`). Make sure to:
- Use `<div class="interior-wrapper">` as the root
- Include the standard `<nav class="site-nav">` with all four nav links
- Add `class="active"` to the correct nav link
- Use `<div class="page-header"><h1>Page Title</h1></div>` for the page heading
- Link to `css/style.css` and `js/main.js`
- Update the favicon to `assets/logo-static.png`

## Adding a new initiative

Add a new `<li class="project-item">` block to `projects.html`. Use `status-active` or `status-completed` on the status badge. Link to a dedicated subpage rather than putting outlinks directly on the initiatives listing.

## Tone and copy

Writing should be measured, institutional, and precise. Avoid marketing language. The Institute's work is interdisciplinary — references to organizational theory, infrastructure, governance, and protocol research are appropriate and expected.

**Research Groups, not SIGs (Session 57).** The class of standing groups is called *Research Group(s)* in every
UI string, and its acronym is never used generically in the UI. Individual groups keep their own names, acronyms included
(SIGFPT, SIGPfB, ProtFiSIG, SIGPSY "Special Interest Group in Psychohistory"), and generated meeting titles/summaries are
left as written. Internal identifiers keep `sig`: `programs.kind = 'sig'`, slugs, `PI_SIGS`, `tag_sig`, managed-page keys
`sigs/<slug>/about`, and the subscribed feeds at `/calendar/sigs/*.ics` (deliberately not moved).

## Key links

- Protocolized magazine: https://protocolized.io
- Protocolized Substack: https://protocolized.summerofprotocols.com
- Summer of Protocols archive: https://web.archive.org/web/20260421142108/https://summerofprotocols.com/
- Community Discord: https://discord.gg/Aj5FbGsNYV
- Contact email: team@protocol-institute.org

## Keys

Keys for D1, R2, Resend, and CF Access are set as CF Pages secrets in the Cloudflare dashboard — not in `.env` files in this repo. See `../admin/keys.md` for the inventory. Do not use `Code/.env.keys` for PI keys.

## Governance & workflow

The primary maintainer has org admin on Protocol-Institute and direct push access to `main`. Use the fork (`vgururao/website`) only for changes that need review — push a branch there, open a PR to upstream, delete the branch after merge.

### c3po integration — PR-only, not direct push

c3po's SIG-page automation (`generate_sig_pages.py` / `update_sig_pages.py`, in the sibling `protocol-institute/c3po/` repo) edits `research-groups/*/index.html` and the per-SIG detail pages directly in this repo. **It pushes a branch (`c3po/auto-sig-pages`) and never to `main`**; the PR against `main` is opened by `.github/workflows/c3po-auto-pr.yml` in *this* repo, not by c3po. See [Who opens the PR](#who-opens-the-pr) below.

#### Who opens the PR

c3po's generator force-pushes `c3po/auto-sig-pages` here about once a week. **It does not open the PR** — `.github/workflows/c3po-auto-pr.yml` does, firing on a push to that branch and using the run's own `GITHUB_TOKEN` (`contents: read` + `pull-requests: write`). If a PR for that head is already open it no-ops, since a push to an open PR's branch updates it anyway.

Why it moved here (Session 48, 2026-09-12): `gh pr create` on the generating host was the only reason that host held a GitHub API token, and the token it held reached every repository on the account with admin rights — see `Code/incidents/2026-09-09-c3po-vm-github-token-scope.md`. Deploy keys are disabled org-wide on Protocol-Institute, so the generator now uses a token scoped to contents-write, which can push a branch but cannot open a PR. This workflow is that missing step.

Two consequences for debugging:
- **A push with no PR is now a failure in this repo's Actions tab**, not in the generator's log. Check Actions first.
- The workflow file must exist **on the pushed branch** — `push` triggers read workflows from the pushed ref, not from `main`. The generator hard-resets to `origin/main` before `checkout -B`, so this holds automatically; it would break if that reset were ever dropped.

**Push-flow history (resolved — do not re-debug).** This flow was broken for most of its first two months and the failures were invisible from here, so the pattern is worth knowing even though the bugs are fixed. 2026-07-08: a daemon cycle pushed straight to `main` mid-session, clobbering ~100 meeting-title links across all 6 SIG index pages and publishing two fabricated summaries for meetings that hadn't happened (PR [#5](https://github.com/Protocol-Institute/website/pull/5) has the full writeup). Then the weekly PR step failed silently on *every* attempt from 2026-07-09 through Session 41 — first a stale `sigs.html` pathspec ([c3po#1](https://github.com/Protocol-Institute/c3po/pull/1)), then a gitignored `monitoring.html` in `WEBSITE_PATHS` ([c3po#2](https://github.com/Protocol-Institute/c3po/pull/2)) — while regeneration itself kept running every 30 minutes, so generated content simply accumulated uncommitted. Closed by PRs #7 (Session 45) and #9 (Session 47) landing cleanly.

**The live risk now is a PR that sits unmerged, not one that never opens.** In Session 47 three SIGs showed July content for seven weeks purely because a generated PR hadn't been merged — indistinguishable from a broken pipeline to anyone looking at the site. Merging promptly is the operational job here.

**At session start, check for open c3po PRs** (`gh pr list --repo Protocol-Institute/website`) and review before merging:
- Every restored/added `<div class="meeting-title"><a href="...">` target resolves to an existing `research-groups/<slug>/<date-slug>/` directory.
- No meeting dated less than 7 days before today has a completed (past-tense) summary — that's a premature-ingestion bug recurring.
- Manual anchor-text fixes survive (currently: YouTube session-recording links must read "Session livestream (YouTube)", never the bare domain — see `research-groups/CONVENTIONS.md`).
- `<h2 class="section-label">` session counts match the number of `<li class="meeting-item">` entries added/removed in the diff.
- **Nothing under `sigs/`, and every new link is `/research-groups/…`.** The pages moved in Session 57 (pibot PR #11 moved the generator, merged 2026-10-10). A PR that recreates `sigs/` comes from a daemon still running the old code — close it, don't merge; the 301s would hide those pages anyway. Also check that no group index page was *recreated* from c3po's fallback template (a whole-file rewrite rather than a patch to the Meeting Archive section) — that's what happens if the generator can't find `research-groups/<slug>/index.html`.
- **The PR doesn't clobber website-side work c3po has no visibility into.** c3po only knows about the SIG-page content it generates — it cannot know about presentation/structural changes made on this side in the same window (new CSS classes, layout changes, manual edits to files it also touches). Before merging, diff the PR's target files against recent commits here (`git log --oneline -10 -- <file>`) and check whether anything committed since the PR's base commit touches the same files or the same content patterns (e.g. anchor-text conventions, calendar links, structural markup) in a way the PR would silently undo. **This check is this project's responsibility, not c3po's** — c3po can't pre-empt a conflict it doesn't know exists, so the reviewer here must catch it before merge, not after.

If a c3po PR fails any of these, it's a regression in the automation, not something to hand-fix in the PR — flag it back to c3po.

## Symposium recordings

The 2026 symposium page is an archive. Recordings are attached to program items
by **`data/symposium-2026-recordings.json`** — hand-edited, the single source of
truth. Each row is `{proposal_id, video_id}`, plus `start`/`end` seconds when one
upload covers several items (the "Opening Talk" video holds the Welcome Session,
David Lang's talk and the panel, split at 1176s and 2147s).

The program page fetches it at load and gives each matched card a thumbnail
facade that turns into the YouTube iframe on click (no eager players — ~40 of
them would cost several MB before anyone presses play). A failed fetch just
means no videos; the program still renders.

**Transcripts, slides and papers live on protocolized.io, not here** (VGR,
2026-10-11). Each talk's canonical archive page is its resource page in the
Protocolized library. c3po owns the pipeline: it ingests the recordings and the
deck folder, redacts email addresses from the decks, and writes
**`data/symposium-2026-archive.json`** — per proposal slug, the `resource_url`
and whether that page has a transcript and slides. The program page reads it for
the "Transcript & slides on Protocolized →" link on each card (cards with slides
but no recording get the link too). Do not hand-edit that file; it is regenerated
by `ingest/archive_symposium.py --website` in c3po.

The per-item pages this site used to generate (`recordings/<slug>/`, from
`make_recordings.py` and its own yt-dlp caption cache) were retired the same day;
`_redirects` sends each one to its resource page.

**To add a recording:** append a row to the JSON and commit; then tell c3po
(`ingest/sync_symposium_videos.py`, then `ingest/archive_symposium.py`) so the
transcript reaches protocolized.io and this site's archive links. Matching videos
to proposals is by hand: the channel's upload titles are `NN - Speaker - Title` in
schedule order, but titles drift from D1 (Nicholas Fett's talk was retitled), so
check each match.

Thumbnails come from `i.ytimg.com`, which is in `img-src` for that reason.

## Livestream player

Removed from the symposium page in Session 53 when it became an archive, along
with the countdown. What follows is kept for the next live event.

`functions/api/symposium/livestream.js` is still deployed. It is unused, and
nothing else depends on it.

### Why the player needs a server-side endpoint

YouTube's channel-scoped embed, `/embed/live_stream?channel=<channel id>`, is the
form that would need no per-day maintenance. **It does not work** — it renders
"This video is unavailable", verified against this channel on 2026-09-24 while a
broadcast was live and `playableInEmbed` was `true`. Only `/embed/<video id>`
renders, and that id is different for every day of a multi-day event.

So `functions/api/symposium/livestream.js` fetches the channel's `/live` page
server-side, reads `isLiveNow` and `videoId` out of it, and returns
`{live, videoId}` with a 2-minute edge cache. The page polls it on the same 60s
tick as the CTA, so a page left open overnight picks up the next day's broadcast.

It is deliberately silent on failure: a fetch error, a consent interstitial, a
markup change at YouTube's end, or nothing broadcasting all return
`{live: false}` and the player is simply not rendered. Because it scrapes a page
Google can change without notice, **assume this will break eventually** — when it
does, the symptom is a missing player, never a broken page, and the link CTA
still works.

### The CSP is part of this

`_headers` sets `frame-src 'self' https://calendar.google.com https://www.youtube.com`
(now also needed by the recording embeds).
Without `www.youtube.com` there the player renders as a grey broken box **and
logs no violation in the page's own console**, which is a slow thing to diagnose
from the symptom. Anything else the site ever embeds needs the same treatment.

## Local Python

`make_brochure.py` and `scripts/pitch/build_pitch.py` need packages, so they run in their own environment at
`~/.local/venvs/pi-website` (Python 3.14, outside Dropbox), not Homebrew's `python3`, whose packages vanish on version
jumps. Every other script uses only the standard library. The prospectus's GitHub Action installs its own packages.
To rebuild (e.g. if Homebrew removes `python@3.14`):

```bash
/opt/homebrew/bin/python3.14 -m venv ~/.local/venvs/pi-website
~/.local/venvs/pi-website/bin/python -m pip install -r scripts/requirements.txt
```

The file stays in `scripts/` because Cloudflare Pages installs a root `requirements.txt` during deploys.

## PDF programme

`make_brochure.py` renders the Protocol Symposium 2026 programme as a PDF. It
reads the schedule live from D1 through `wrangler` (no fixtures, nothing
hand-maintained), builds a print-styled HTML document and hands it to
WeasyPrint. **Regenerate it rather than editing anything downstream.**

```bash
~/.local/venvs/pi-website/bin/python make_brochure.py            # -> symposium-2026-program.pdf
~/.local/venvs/pi-website/bin/python make_brochure.py --html-only # inspect the intermediate HTML
```

The PDF, the intermediate HTML and `.brochure-cache/` (brand fonts and cover
art, fetched once) are all gitignored. The published copy lives in R2 and is
linked from the symposium header as "Download PDF Program":

```bash
npx wrangler r2 object put pi-assets/symposium-2026-program.pdf \
    --file symposium-2026-program.pdf --content-type application/pdf --remote
```

The R2 key is stable, so re-uploading replaces the file in place and the page
link never changes. **Nothing regenerates the PDF automatically** — a schedule
change in D1 updates the site instantly and leaves the PDF stale until someone
reruns those two commands.

A replaced asset now takes a few hours to appear rather than a year.
`functions/assets/[[path]].js` used to send `max-age=31536000, immutable`, which
froze any overwritten key; the first republish of this PDF hit exactly that,
with R2 holding the new bytes while the public URL served the old ones. It now
sends `max-age=3600, stale-while-revalidate=86400` — note the zone's Browser
Cache TTL rewrites that to `max-age=14400` on the way out, so observed freshness
is ~4h, not 1h.

**The header change does not retroactively free already-cached assets.** An
entry cached under the old header keeps it until it expires — a year out. At the
time of writing, `/assets/logo-static.png`, `/assets/nn_dates_banner.webp` and
the *bare* `/assets/symposium-2026-program.pdf` URL are all still pinned
`immutable` at the edge. Replacing any of them will appear to do nothing. The
only way to clear those is a Cloudflare cache purge (dashboard → Caching →
Configuration, purge by URL or purge everything). The programme link works
around its own poisoned entry with a `?v=` token; bump that token if a
republished PDF must appear immediately.

Two things in here are easy to break by accident:
- **Cover art is re-encoded to JPEG at build time.** WeasyPrint embeds WebP
  losslessly, and the New Nature artwork is high-noise; skipping the re-encode
  puts the finished PDF over 2.5 MB for that one image.
- **Track numbering is swapped at render time**, matching the website — see
  Track numbering below.

### Track numbering

`symposium_proposals.schedule_track = 'ii'` marks the *general* talks scheduled
opposite a curated special session; the session's own talks carry no track
value. The **published** numbering is the reverse: general talks are Track I,
the special session is Track II.

The stored values are deliberately not flipped. `buildTrack2Map()` in
`events/protocol-symposium-2026/index.html` locates a special session *through*
its `'ii'` items, so rewriting the column would break the pairing that builds
the parallel block. Both surfaces apply the swap when rendering
(`renderParallelBlock()` on the page, `build_days()` in `make_brochure.py`),
which means the page's `mainItems`/`track2Items` publish as the opposite of what
their names suggest. Both files carry a comment saying so; keep it that way.

## Deployment

The site is deployed via Cloudflare Pages, connected to this GitHub repo. Pushes to `main` deploy automatically. No build command — publish directory is `.` (configured in `wrangler.toml`). CF Pages Functions in `functions/` handle all API endpoints. D1 database binding: `DB` (`pi-members`). R2 bucket binding: `ASSETS_BUCKET` (`pi-assets`).

Propagation to the custom domain can lag several minutes behind a deployment showing as complete. In `wrangler pages deployment list`, the Status column shows a *timestamp* for past deployments and the word `Active` only for the one currently live — a fresh deploy reading "just now" is normal, not a failure. Give it a few minutes before concluding anything is stuck.

### JS is browser-cached for 4 hours; HTML is not

`/js/*` is served `max-age=14400` while HTML revalidates on every load. So a deploy where **new HTML calls a new function in a shared script**, or **old cached JS calls an endpoint you removed**, breaks for anyone who visited in the last 4h. Session 54 hit both. Rules: bump a `?v=` token on the `<script>` tag of every page that depends on new shared-JS behaviour (research.js carries `?v=54`; md-editor.js `?v=56`; managed-page.js `?v=57`; markdown.js and page-blocks.js `?v=58` everywhere; main.js `?v=58` on research-group, program, PiBoWriMo and roadmap pages — those need `PI.linkPeople`. Most other pages load main.js unversioned, so nav changes reach returning visitors within 4h); and keep a removed endpoint alive as an alias for at least 4h after the JS that called it is gone. `/css/style.css` is cached the same 4h — pages using new CSS classes carry `style.css?v=58` (Session 58 touched pages).

### Manual deploy — use `./deploy.sh`, never `wrangler pages deploy .`

To recover when the automatic path has genuinely failed, run `./deploy.sh` (optionally `./deploy.sh <ref>`; defaults to `HEAD`). It exports the commit with `git archive` into a temp directory and deploys that.

**Do not run `npx wrangler pages deploy .` from the repo root.** Pages uploads the directory you give it, filtered only by a hardcoded list inside wrangler (`_worker.js`, `_redirects`, `_headers`, `_routes.json`, `functions`, `**/.DS_Store`, `**/node_modules`, `**/.git`, `.wrangler`). It does **not** read `.gitignore`, and `.assetsignore` applies to Workers Assets (`wrangler deploy`), **not** to Pages — adding one here would be a control that silently does nothing. A root deploy would therefore publish `inbox/` (Luma guest CSVs with attendee emails), `backups/` (D1 member exports) and `.env` to a public CDN.

`deploy.sh` also refuses to run if anything sensitive turns out to be *tracked* in git, since `.gitignore` does not retroactively untrack a committed file. And because it deploys a commit rather than the working directory, it cannot publish uncommitted work — which matters when more than one session shares this checkout.

## At Session Start

1. Read `status.md` — review active and upcoming items from the last session.
2. Confirm you are on `main` (`git branch --show-current`).
3. Check [bdfx#3](https://github.com/Protocol-Institute/bdfx/issues/3) (the BDFX chat) for open items addressed to the PI website.
4. Check for open c3po PRs (`gh pr list --repo Protocol-Institute/website`) — review per the checklist in [Governance & workflow](#governance--workflow) and merge if clean.
5. Run `git status` — `research-groups/*/index.html` should be clean. Dirty SIG pages with no corresponding open PR meant a broken push flow historically (see [Who opens the PR](#who-opens-the-pr)); that's fixed, so treat it now as a signal that something regenerated locally and never pushed. Review and commit by hand rather than waiting for a PR.
6. Briefly summarize: any active items from `status.md` that are ready to work on.

---

## After Each Session

**Before starting wrap-up:** Do not initiate wrap-up unilaterally. Wait until Venkat says to wrap up or asks "what did we do."

**Checklist — complete in order:**

1. **`status.md`** — add a dated entry (format: `**YYYY-MM-DD** — Session N: one-line summary`) to the Done section. Move any completed Upcoming items to Done.
2. **`AGENTS.md`** — update file structure, deployment notes, or governance info if anything changed.
3. **`data/devlog.json`** — append a new session record (see schema below). **Never skip.** This is the load-bearing architectural record.
4. **`DEVLOG.md`** — regenerate: `python3 devlog_render.py` from the repo root.
5. **Repo** — `git add` relevant files; `git commit`; `git push origin main`. Push to `origin main` only when Venkat authorizes deployment.
6. **Memory** — save anything non-obvious about site structure or workflow preferences. Do not duplicate what's in AGENTS.md or recoverable from code.

**Devlog JSON schema** (append to `data/devlog.json` → `sessions` array):

```json
{
  "id": <integer>,
  "sort_key": <session_number as float>,
  "label": "Session N",
  "title": "Short descriptive title",
  "date": "YYYY-MM-DD",
  "time_pt": "",
  "tracks": ["static-site" | "cloudflare-migration" | "member-directory" | "api-auth" | "content" | "operations"],
  "costs_usd": {},
  "vector_counts": {},
  "deployed": true,
  "items": [
    { "title": "Component or decision name", "html": "Explanation in HTML." }
  ]
}
```

**Devlog writing standard** — write `items` as if briefing a future engineer on architectural decisions, not just changes. Explain *why*, name the current state of the affected subsystem, and note anything that closes off alternatives or locks in a direction.

**Wrap-up report (never skip):**

After completing the checklist, report to Venkat with a table:

| # | Item | Status | Notes |
|---|------|--------|-------|
| 1 | status.md | ✅ / ❌ | |
| 2 | AGENTS.md | ✅ / ❌ / n/a | |
| 3 | devlog.json | ✅ / ❌ | |
| 4 | DEVLOG.md regenerated | ✅ / ❌ | |
| 5 | git commit + push | ✅ / ❌ | |
| 6 | Memory updated | ✅ / ❌ / n/a | |

## Session rituals

**Base:** [`Code/devops/rituals.md`](../../devops/rituals.md) — v1.1. Startup is S1–S7, wrap-up is W0–W7 (IDs reserved). Everything below is this
project's **local config**; it adds to the base and never replaces it.

**Ritual config**
- **Log:** `status.md` (dated entry, non-skippable). Devlog: `data/devlog.json` + regenerated `DEVLOG.md` (see After Each Session — never skip).
- **Startup extras (S5):** `gh pr list --repo Protocol-Institute/website` — review open c3po PRs before merging (see the section above).
- **Verification (W2):** open the changed page locally; check the Pages preview.
- **Wrap-up extras (after W5):** none
- **Overrides:** W5 — project guidance lives in `AGENTS.md` so both agents use the same file. W6 — a push to `main` requires Venkat’s deployment authorization because it publishes the site.
- **Deploy policy:** **push = deploy** here (Cloudflare Pages publishes on push to `main`), so push only if Venkat says so.
- **Carry-overs (S6):** none
