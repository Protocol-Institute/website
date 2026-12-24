// Protocol Institute — Shared nav injection + mobile toggle

// CF Web Analytics beacon
(function () {
  var s = document.createElement('script');
  s.defer = true;
  s.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  s.setAttribute('data-cf-beacon', '{"token": "5d26701bc38c4ee38a6d2c82a7c0c8a4"}');
  document.head.appendChild(s);
}());

var PERSON_ICON = '<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" fill="currentColor" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 14s-1 0-1-1 1-4 6-4 6 3 6 4-1 1-1 1H3zm5-6a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"/></svg>';

var NAV_HTML =
  '<nav class="site-nav" aria-label="Site navigation">' +
    '<a href="/" class="nav-brand"><img src="/assets/logo-static.png" alt="" class="nav-logo">The Protocol Institute</a>' +
    '<a href="/members/join" class="nav-member-link" id="nav-member-link">' + PERSON_ICON + 'Member Login / Register</a>' +
    '<button class="nav-toggle" id="nav-toggle" aria-controls="nav-links" aria-expanded="false" aria-label="Toggle navigation">&#8801;</button>' +
    '<ul class="nav-links" id="nav-links" role="list">' +
      '<li><a href="/research-groups">Research Groups</a></li>' +
      '<li><a href="/events">Events</a></li>' +
      '<li><a href="/research">Projects</a></li>' +
      '<li><a href="https://protocolized.io" target="_blank" rel="noopener noreferrer">Protocolized</a></li>' +
      '<li class="nav-more-menu" id="nav-more-menu">' +
        '<button class="nav-more-toggle" id="nav-more-toggle" aria-expanded="false" aria-haspopup="true">More <span class="nav-member-caret">&#9662;</span></button>' +
        '<ul class="nav-more-dropdown" id="nav-more-dropdown">' +
          '<li><a href="/programs">Programs</a></li>' +
          '<li><a href="/about">About</a></li>' +
          '<li><a href="/values">Values</a></li>' +
          '<li><a href="/members?filter=team">Team</a></li>' +
          '<li><a href="/network">Network</a></li>' +
          '<li><a href="/events/protocol-symposium-2026">Symposium</a></li>' +
          '<li><a href="/contact">Contact</a></li>' +
          '<li><a href="/members">Members</a></li>' +
          '<li><a href="/support">Support Us</a></li>' +
        '</ul>' +
      '</li>' +
      '<li class="nav-mobile-auth" id="nav-mobile-auth"><a href="/members/join" id="nav-mobile-login-link">' + PERSON_ICON + ' Member Login / Register</a></li>' +
    '</ul>' +
  '</nav>';

var FOOTER_HTML =
  '<nav class="footer-nav" aria-label="Footer navigation">' +
    '<a href="/about">About</a>' +
    '<a href="/network">Network</a>' +
    '<a href="/events/protocol-symposium-2026">Symposium</a>' +
    '<a href="/contact">Contact</a>' +
    '<a href="/members">Members</a>' +
    '<a href="/support">Support Us</a>' +
  '</nav>' +
  '<p>&copy; 2025 The Protocol Institute</p>';

(function () {
  // Inject nav
  var header = document.getElementById('site-header');
  if (header) {
    header.innerHTML = NAV_HTML;

    // Set ?return= on all /members/join links (nav + mobile + in-page gates), so sign-in comes back here.
    var memberLink = document.getElementById('nav-member-link');
    if (window.location.pathname.indexOf('/members/join') !== 0) {
      var returnHref = function () {
        return '/members/join?return=' + encodeURIComponent(window.location.pathname + window.location.search);
      };
      document.querySelectorAll('a[href^="/members/join"]').forEach(function (a) {
        if (a.getAttribute('href').indexOf('return=') === -1) a.href = returnHref();
      });
      // Links drawn later (comment forms, gates rendered after a fetch) are fixed up when clicked.
      document.addEventListener('click', function (e) {
        var a = e.target.closest && e.target.closest('a[href^="/members/join"]');
        if (a && a.getAttribute('href').indexOf('return=') === -1) a.href = returnHref();
      }, true);
    }

    function doLogout() {
      fetch('/api/auth/logout', { method: 'POST' })
        .then(function () { window.location.reload(); })
        .catch(function () { window.location.reload(); });
    }

    // Session check — swap login link for member dropdown if authenticated
    fetch('/api/members/me')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (!data) return;
        var mobileAuth = document.getElementById('nav-mobile-auth');
        var label, editItem, mobileHTML;

        if (data.member) {
          label = data.member.name.replace(/[&<>"]/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
          });
          var adminItem = data.member.is_admin
            ? '<li><a href="/admin/">Admin</a></li>' : '';
          editItem = '<li><a href="/members/dashboard/">My Dashboard</a></li>' +
            '<li><a href="/members/edit">Edit profile</a></li>' +
            adminItem;
          mobileHTML = '<a href="/members/dashboard/">My Dashboard</a>' +
            '<a href="/members/edit">Edit profile</a>' +
            (data.member.is_admin ? '<a href="/admin/">Admin</a>' : '') +
            '<button class="nav-mobile-logout" id="nav-mobile-logout-btn">Log out</button>';
        } else if (data.pending) {
          label = 'Pending Approval';
          editItem = '';
          mobileHTML = '<span class="nav-mobile-pending">Pending Approval</span>' +
            '<button class="nav-mobile-logout" id="nav-mobile-logout-btn">Log out</button>';
        } else {
          return;
        }

        // Desktop dropdown
        if (memberLink) {
          var wrapper = document.createElement('div');
          wrapper.className = 'nav-member-menu';
          wrapper.innerHTML =
            '<button class="nav-member-link nav-member-link--authed nav-member-toggle" id="nav-member-toggle" aria-expanded="false" aria-haspopup="true">' +
              PERSON_ICON + label + '<span class="nav-member-caret">&#9662;</span>' +
            '</button>' +
            '<ul class="nav-member-dropdown" id="nav-member-dropdown" hidden>' +
              editItem +
              '<li><button id="nav-logout-btn">Log out</button></li>' +
            '</ul>';
          memberLink.replaceWith(wrapper);

          var toggle = document.getElementById('nav-member-toggle');
          var dropdown = document.getElementById('nav-member-dropdown');
          toggle.addEventListener('click', function (e) {
            e.stopPropagation();
            var isOpen = !dropdown.hidden;
            dropdown.hidden = isOpen;
            toggle.setAttribute('aria-expanded', String(!isOpen));
          });
          document.addEventListener('click', function () {
            if (!dropdown.hidden) {
              dropdown.hidden = true;
              toggle.setAttribute('aria-expanded', 'false');
            }
          });
          document.getElementById('nav-logout-btn').addEventListener('click', doLogout);
        }

        // Mobile hamburger auth item
        if (mobileAuth) {
          mobileAuth.innerHTML = mobileHTML;
          var mobileLogout = document.getElementById('nav-mobile-logout-btn');
          if (mobileLogout) mobileLogout.addEventListener('click', doLogout);
        }
      })
      .catch(function () {});

    // Mark active link based on current path
    var path = window.location.pathname.replace(/\/$/, '') || '/';
    header.querySelectorAll('.nav-links a').forEach(function (a) {
      var href = a.getAttribute('href');
      if (!href || href.startsWith('http')) return;
      var hrefNorm = href.replace(/\/$/, '') || '/';
      if (hrefNorm === '/' ? path === '/' : path === hrefNorm || path.startsWith(hrefNorm + '/')) {
        a.classList.add('active');
        a.setAttribute('aria-current', 'page');
      }
    });

    // More dropdown
    var moreToggle = document.getElementById('nav-more-toggle');
    var moreDropdown = document.getElementById('nav-more-dropdown');
    if (moreToggle && moreDropdown) {
      if (moreDropdown.querySelector('a.active')) {
        moreToggle.classList.add('active');
      }
      moreToggle.addEventListener('click', function (e) {
        e.stopPropagation();
        var isOpen = moreDropdown.classList.toggle('is-open');
        moreToggle.setAttribute('aria-expanded', String(isOpen));
      });
      document.addEventListener('click', function () {
        if (moreDropdown.classList.contains('is-open')) {
          moreDropdown.classList.remove('is-open');
          moreToggle.setAttribute('aria-expanded', 'false');
        }
      });
    }
  }

  // Inject footer
  var footer = document.querySelector('.site-footer');
  if (footer) footer.innerHTML = FOOTER_HTML;

  // Mobile toggle
  var toggle = document.getElementById('nav-toggle');
  var links = document.getElementById('nav-links');

  if (!toggle || !links) return;

  toggle.addEventListener('click', function () {
    var isOpen = links.classList.toggle('open');
    toggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    toggle.textContent = isOpen ? '✕' : '≡';
  });

  links.querySelectorAll('a').forEach(function (link) {
    link.addEventListener('click', function () {
      links.classList.remove('open');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.textContent = '≡';
    });
  });
}());

// SIG meeting schedule — populates [data-sig] elements from /data/sig-meetings.json.
// Runs on load; pages that render [data-sig] elements later (the Research Groups
// index, built from /api/programs) call window.PISigSchedule() again.
(function () {

  var MONTHS = ['January','February','March','April','May','June',
                'July','August','September','October','November','December'];
  var DOW = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

  function fmt(sig, slug) {
    if (!sig.occurrences || !sig.occurrences.length) return '';
    var now = new Date();
    var next = null;
    for (var i = 0; i < sig.occurrences.length; i++) {
      var d = new Date(sig.occurrences[i]);
      if (d >= now) { next = d; break; }
    }
    if (!next) return '';

    var chan = window.PI_SIGS && window.PI_SIGS[slug];

    // interval_weeks is null when a group's meetings are scheduled one by one (PRG).
    var pattern = sig.interval_weeks
      ? 'Meets ' + (sig.interval_weeks === 1 ? 'weekly' : 'biweekly') + ' on ' + sig.day + 's at '
      : 'Dates vary. Next meeting at ';

    // UTC time from the actual occurrence (correct across DST boundaries)
    var utcH = String(next.getUTCHours()).padStart(2, '0');
    var utcM = String(next.getUTCMinutes()).padStart(2, '0');
    var utcTime = utcH + ':' + utcM;

    // Local time via browser timezone
    var localTime = next.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit', timeZoneName: 'short'});

    // Append local day name only when the meeting crosses midnight for this viewer
    var localDow = DOW[next.getDay()];
    var utcDow = DOW[next.getUTCDay()];
    var dayNote = localDow !== utcDow ? ' ' + localDow : '';

    var nextStr = MONTHS[next.getUTCMonth()] + ' ' + next.getUTCDate();

    var discordLink = chan ?
      '<a href="https://discord.com/channels/' + window.PI_DISCORD_GUILD_ID + '/' + chan.channelId + '" target="_blank" rel="noopener">#' + chan.channelName + '</a> (Discord voice channel)' :
      'Discord voice channel';

    return pattern + utcTime +
           ' UTC (' + localTime + dayNote + ' your local time) on ' + discordLink + '.' +
           (sig.interval_weeks ? ' Next meeting on ' : ' It is on ') + nextStr + ', <a href="/events#sig-' + slug + '">view calendar entry</a>.';
  }

  var meetings = null;
  function fill() {
    var els = document.querySelectorAll('[data-sig]');
    if (!els.length) return;
    meetings = meetings || fetch('/data/sig-meetings.json').then(function (r) { return r.ok ? r.json() : Promise.reject(); });
    meetings.then(function (data) {
      els.forEach(function (el) {
        var slug = el.getAttribute('data-sig');
        var sig = data.sigs && data.sigs[slug];
        if (sig) el.innerHTML = fmt(sig, slug);
      });
    }).catch(function () {});
  }
  window.PISigSchedule = fill;
  fill();
}());

// Shared helpers for pages that show user-written content (Session 56).
//
// PI.markdown() loads /js/markdown.js on demand and resolves with
// window.PIMarkdown once it can render; pages that render many fields can also
// include the script tag directly. Every user-written text field is markdown.
//
// PI.editLink(href) puts the one "Edit" affordance every viewable thing has —
// member profile, project, program, SIG page, About page — in the same place:
// the top right of the page's .page-header. Callers decide who sees it; the
// server re-checks on every write.
(function () {
  var MD_SRC = '/js/markdown.js?v=58';
  var mdPromise = null;
  function markdown() {
    if (!mdPromise) {
      mdPromise = (window.PIMarkdown ? Promise.resolve() : new Promise(function (resolve) {
        var s = document.createElement('script');
        s.src = MD_SRC; s.onload = resolve; s.onerror = resolve;
        document.head.appendChild(s);
      })).then(function () {
        if (!window.PIMarkdown) throw new Error('markdown.js failed to load');
        return window.PIMarkdown.load().then(function () { return window.PIMarkdown; });
      });
    }
    return mdPromise;
  }

  function editLink(href) {
    var header = document.querySelector('.page-header');
    if (!header || header.querySelector('.page-edit-link')) return;
    var a = document.createElement('a');
    a.className = 'page-edit-link';
    a.href = href;
    a.textContent = 'Edit';
    header.classList.add('page-header--editable');
    header.appendChild(a);
  }

  // PI.linkPeople(el, people) turns each person's name in el's text into a link
  // to their member profile. people is [{slug, name}] — a program's hosts from
  // /api/programs/<slug>. Bylines are free text ("Led by A and B — schedule")
  // written by hosts, so the names are matched rather than stored as links:
  // a host change relinks itself. Text already inside a link is left alone.
  function linkPeople(el, people) {
    if (!el || !people || !people.length) return;
    var byName = {};
    people.forEach(function (p) { if (p && p.name && p.slug) byName[p.name] = p.slug; });
    var names = Object.keys(byName).sort(function (a, b) { return b.length - a.length; });
    if (!names.length) return;
    var re = new RegExp('(' + names.map(function (n) { return n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|') + ')', 'g');
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    var nodes = [];
    while (walker.nextNode()) {
      if (!walker.currentNode.parentNode.closest('a')) nodes.push(walker.currentNode);
    }
    nodes.forEach(function (node) {
      var parts = node.nodeValue.split(re);
      if (parts.length < 2) return;
      var frag = document.createDocumentFragment();
      parts.forEach(function (part, i) {
        if (i % 2) {
          var a = document.createElement('a');
          a.href = '/members/profile?slug=' + encodeURIComponent(byName[part]);
          a.textContent = part;
          frag.appendChild(a);
        } else if (part) {
          frag.appendChild(document.createTextNode(part));
        }
      });
      node.parentNode.replaceChild(frag, node);
    });
  }

  window.PI = window.PI || {};
  window.PI.markdown = markdown;
  window.PI.editLink = editLink;
  window.PI.linkPeople = linkPeople;
}());

// SIG page — blurb, byline, About link, website, links and projects, all from D1.
// Runs only on a SIG home page (/research-groups/<slug>), never on /research-groups itself or on a
// session page. Everything above the meeting archive is host-editable
// (programs/edit) and lives in D1: programs.description (blurb), programs.byline
// ("Led by … — schedule"), program_links (site + links), project_programs
// (projects), managed_pages sigs/<slug>/about. The HTML holds fallbacks only.
// The archive below is c3po's, regenerated in place — never touched from here.
(function () {
  var match = window.location.pathname.replace(/\/$/, '').match(/^\/research-groups\/([a-z0-9-]+)$/);
  if (!match) return;
  var slug = match[1];

  var websiteEl = document.getElementById('sig-website');
  var resourcesEl = document.getElementById('sig-resources');
  if (!websiteEl && !resourcesEl) return;
  var blurbEl = document.getElementById('sig-blurb');
  var bylineEl = document.getElementById('sig-byline');
  var aboutLinkEl = document.getElementById('sig-about-link');

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function extLink(url, text) {
    return '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(text) + '</a>';
  }

  function clamp(s, n) {
    s = String(s || '').trim();
    if (s.length <= n) return s;
    return s.slice(0, s.lastIndexOf(' ', n) > 0 ? s.lastIndexOf(' ', n) : n).replace(/[.,;:]$/, '') + '…';
  }

  function block(label, items) {
    if (!items.length) return '';
    return '<div class="sig-projects">' +
      '<p class="sig-projects-label">' + esc(label) + '</p>' +
      '<ul class="sig-projects-list">' + items.join('') + '</ul>' +
      '</div>';
  }

  function json(url, fallback) {
    return fetch(url).then(function (r) { return r.ok ? r.json() : fallback; }).catch(function () { return fallback; });
  }

  Promise.all([
    json('/api/programs/' + encodeURIComponent(slug), null),
    json('/api/pages/sigs/' + encodeURIComponent(slug) + '/about', null),
    json('/api/members/me', null),
  ]).then(function (res) {
    var data = res[0];
    if (!data) return; // keep the HTML fallbacks
    var program = data.program;
    var links = data.links || [];
    var projects = (data.projects || []).filter(function (p) { return p.realm !== 'admin'; });

    // Blurb and byline are markdown. The blurb can be several paragraphs, so
    // its <p> fallback is swapped for a <div> rather than filled.
    if ((blurbEl && program.description) || (bylineEl && program.byline)) {
      window.PI.markdown().then(function (md) {
        if (blurbEl && program.description) {
          var div = document.createElement('div');
          div.id = 'sig-blurb';
          div.className = 'md';
          div.innerHTML = md.html(program.description);
          blurbEl.parentNode.replaceChild(div, blurbEl);
        }
        if (bylineEl && program.byline) bylineEl.innerHTML = md.inline(program.byline);
        window.PI.linkPeople(bylineEl, data.hosts);
      }).catch(function () {
        if (blurbEl && program.description) blurbEl.textContent = program.description;
        if (bylineEl && program.byline) bylineEl.textContent = program.byline;
        window.PI.linkPeople(bylineEl, data.hosts);
      });
    } else {
      // No D1 byline: link the leads named in the HTML fallback byline.
      window.PI.linkPeople(bylineEl, data.hosts);
    }
    if (aboutLinkEl && res[1] && String(res[1].content_md || '').trim()) aboutLinkEl.style.display = '';

    // The SIG's own site sits under the page blurb, labelled by its own row so
    // the wording can be changed per SIG without touching this file.
    var site = links.filter(function (l) { return l.kind === 'website'; })[0];
    if (websiteEl && site) {
      websiteEl.innerHTML = extLink(site.url, site.label || 'Project Website') + ' &#8594;';
      websiteEl.style.display = '';
    }

    // Hosts and admins get an edit link (the server re-checks on every write).
    var me = res[2];
    var canEdit = me && me.member && (me.member.is_admin ||
      (me.hosted_programs || []).some(function (p) { return p.slug === slug; }));
    if (canEdit) window.PI.editLink('/programs/edit?slug=' + encodeURIComponent(slug));

    if (!resourcesEl) return;

    // Title goes to the project's own page (team, programs, challenges); the
    // artifact itself is the secondary link. Descriptions are markdown, shown
    // here as a clamped plain-text excerpt.
    var linkItems = links.filter(function (l) { return l.kind !== 'website'; }).map(function (l) {
      return '<li>' + extLink(l.url, l.label) + (l.note ? ' &mdash; ' + esc(l.note) : '') + '</li>';
    });
    window.PI.markdown().catch(function () { return null; }).then(function (md) {
      var projectItems = projects.map(function (p) {
        var desc = clamp(md ? md.text(md.abstract(p.description)) : p.description, 150);
        return '<li><a href="/projects/project?slug=' + encodeURIComponent(p.slug) + '">' + esc(p.title) + '</a>' +
          (desc ? ' &mdash; ' + esc(desc) : '') +
          (p.url ? ' <span class="sig-project-artifact">(' + extLink(p.url, 'artifact') + ')</span>' : '') + '</li>';
      });
      resourcesEl.innerHTML =
        block(projectItems.length === 1 ? 'Associated Project' : 'Associated Projects', projectItems) +
        block('Links', linkItems);
    });
  });
}());
