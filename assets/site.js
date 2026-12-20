/* Public site: loads live association data and handles the public forms. */
(function () {
  var E = FC.esc;
  var data = null, docFilter = 'All';

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  /* ── settings & board ── */
  function applySettings(s) {
    $$('[data-s]').forEach(function (el) {
      var v = s[el.getAttribute('data-s')];
      if (v == null || v === '') return;
      el.textContent = v;
      var h = el.getAttribute('data-href'); if (h) el.setAttribute('href', h + ':' + v);
    });
    $$('[data-if]').forEach(function (el) { el.hidden = !s[el.getAttribute('data-if')]; });
    var verified = s.propertyAddress && s.associationLegalName;
    var vn = $('#verify-note'); if (vn) vn.hidden = !!verified;
  }

  function renderBoard(board) {
    if (!board || !board.length) return;
    $('#board-grid').innerHTML = board.map(function (b) {
      return '<div class="card"><h3>' + E(b.role) + '</h3>' + (b.name ? '<p style="color:var(--ink);font-weight:700">' + E(b.name) + '</p>' : '') +
        '<p><a class="link" href="mailto:' + E(b.email) + '">' + E(b.email) + '</a></p>' +
        (b.termEnds ? '<p class="small">Term ends ' + E(b.termEnds) + '</p>' : '') + '</div>';
    }).join('');
    $('#contact-list').innerHTML = board.map(function (b) {
      return '<p><strong>' + E(b.role) + (b.name ? ' — ' + E(b.name) : '') + '</strong><br><a href="mailto:' + E(b.email) + '">' + E(b.email) + '</a></p>';
    }).join('');
    if (data && data.settings.managementEmail) {
      $('#contact-list').insertAdjacentHTML('beforeend', '<p><strong>Management' + (data.settings.managementCompany ? ' — ' + E(data.settings.managementCompany) : '') +
        '</strong><br><a href="mailto:' + E(data.settings.managementEmail) + '">' + E(data.settings.managementEmail) + '</a>' +
        (data.settings.managementPhone ? '<br><a href="tel:' + E(data.settings.managementPhone) + '">' + E(data.settings.managementPhone) + '</a>' : '') + '</p>');
    }
  }

  /* ── announcements ── */
  function renderAnnouncements(list) {
    var box = $('#ann-list');
    if (!list || !list.length) { box.innerHTML = '<div class="empty">There are no current announcements.</div>'; return; }
    var html = list.map(function (a, i) {
      return '<article class="notice"' + (i >= 4 ? ' data-older hidden' : '') + ' id="a-' + E(a.id) + '">' +
        '<div class="meta">' + (a.pinned ? '<span class="tag gold">Pinned</span> ' : '') + '<span class="tag">' + E(a.category || 'General') + '</span> · ' + E(FC.date(a.publishedAt)) + '</div>' +
        '<h3 style="margin-top:6px">' + E(a.title) + '</h3><p class="body">' + E(a.body) + '</p></article>';
    }).join('');
    box.innerHTML = html;
    var more = $('#ann-more');
    more.hidden = list.length <= 4;
    more.querySelector('button').onclick = function () { $$('[data-older]').forEach(function (x) { x.hidden = false; }); more.hidden = true; };
    var pin = list.filter(function (a) { return a.pinned; })[0];
    var bar = $('#pinned');
    if (pin && FC.get('dismiss') !== pin.id) {
      $('#pinned-title').textContent = pin.title + ':';
      $('#pinned-text').textContent = pin.body.length > 140 ? pin.body.slice(0, 140) + '…' : pin.body;
      bar.hidden = false;
    } else bar.hidden = true;
  }

  /* ── meetings ── */
  function meetingCard(m, past) {
    var d = new Date(m.startsAt), valid = !isNaN(d);
    var parts = valid ? new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'America/New_York' }).formatToParts(d) : [];
    var get = function (t) { var p = parts.filter(function (x) { return x.type === t; })[0]; return p ? p.value : ''; };
    var cancelled = m.status === 'cancelled';
    var links = [];
    if (m.agendaUrl && FC.safeUrl(m.agendaUrl)) links.push('<a class="link" target="_blank" rel="noopener" href="' + E(FC.safeUrl(m.agendaUrl)) + '">Agenda</a>');
    if (m.minutesUrl && FC.safeUrl(m.minutesUrl)) links.push('<a class="link" target="_blank" rel="noopener" href="' + E(FC.safeUrl(m.minutesUrl)) + '">Minutes</a>');
    if (!past && m.virtualLink && FC.safeUrl(m.virtualLink) && !cancelled) links.push('<a class="link" target="_blank" rel="noopener" href="' + E(FC.safeUrl(m.virtualLink)) + '">Join online</a>');
    return '<div class="card meeting"><div class="date"><div class="m">' + E(get('month')) + '</div><div class="d">' + E(get('day')) + '</div><div class="y">' + E(get('year')) + '</div></div>' +
      '<div><h3 style="margin:0">' + E(m.title) + ' ' + (m.type ? '<span class="tag">' + E(m.type) + '</span>' : '') + (cancelled ? ' <span class="tag bad">Cancelled</span>' : '') + '</h3>' +
      '<p class="muted" style="margin:4px 0 0">' + E(valid ? FC.date(m.startsAt, true) + ' ET' : m.startsAt) + (m.location ? ' · ' + E(m.location) : '') + '</p>' +
      (m.notes ? '<p style="margin:6px 0 0;white-space:pre-wrap">' + E(m.notes) + '</p>' : '') +
      (links.length ? '<p style="margin:8px 0 0">' + links.join(' · ') + '</p>' : '') + '</div>' +
      '<div class="act">' + (!past && !cancelled && valid ? '<button class="btn ghost small" type="button" data-ics="' + E(m.id) + '">Add to calendar</button>' : '') + '</div></div>';
  }
  function renderMeetings(list) {
    var now = Date.now() - 3 * 3600e3;
    var up = list.filter(function (m) { return new Date(m.startsAt).getTime() >= now; });
    var past = list.filter(function (m) { return new Date(m.startsAt).getTime() < now; }).reverse();
    $('#meet-up').innerHTML = up.length ? up.map(function (m) { return meetingCard(m); }).join('') : '<div class="empty">No meetings are scheduled right now. Notices will be posted here and emailed to subscribers.</div>';
    $('#meet-past-wrap').hidden = !past.length;
    $('#meet-past').innerHTML = past.map(function (m) { return meetingCard(m, true); }).join('');
    $$('[data-ics]').forEach(function (b) {
      b.onclick = function () { FC.ics(list.filter(function (m) { return m.id === b.getAttribute('data-ics'); })[0]); };
    });
  }

  /* ── documents ── */
  function renderDocs() {
    var docs = (data && data.documents) || [];
    var cats = ['All'].concat(docs.map(function (d) { return d.category || 'Other'; }).filter(function (c, i, a) { return a.indexOf(c) === i; }));
    $('#doc-filters').innerHTML = docs.length > 3 ? cats.map(function (c) { return '<button type="button" class="chip' + (c === docFilter ? ' on' : '') + '" data-cat="' + E(c) + '">' + E(c) + '</button>'; }).join('') : '';
    $$('#doc-filters .chip').forEach(function (b) { b.onclick = function () { docFilter = b.getAttribute('data-cat'); renderDocs(); }; });
    var shown = docs.filter(function (d) { return docFilter === 'All' || (d.category || 'Other') === docFilter; });
    if (!shown.length) { $('#doc-list').innerHTML = '<div class="empty">Documents will be published as they are approved for distribution.</div>'; return; }
    $('#doc-list').innerHTML = shown.map(function (d) {
      var action;
      if (d.visibility === 'public' && FC.safeUrl(d.url)) action = '<a class="btn ghost small" target="_blank" rel="noopener" href="' + E(FC.safeUrl(d.url)) + '">Open</a>';
      else if (d.visibility === 'board') action = '<span class="tag grey">Board only</span>';
      else action = '<a class="btn ghost small" href="/portal/?doc=' + encodeURIComponent(d.id) + '">🔒 Sign in to view</a>';
      return '<div class="card doc"><div class="ic" aria-hidden="true">📄</div><div class="grow"><h4>' + E(d.title) + '</h4>' +
        '<div class="small">' + E(d.category || 'Other') + (d.effectiveDate ? ' · Effective ' + E(d.effectiveDate) : '') +
        (d.visibility === 'owners' ? ' · <span class="tag gold">Owners</span>' : '') + '</div>' +
        (d.description ? '<p style="margin:6px 0 0">' + E(d.description) + '</p>' : '') + '</div><div>' + action + '</div></div>';
    }).join('');
  }

  function fillSelect(sel, items) {
    if (!items || !items.length) return;
    var cur = sel.value;
    sel.innerHTML = items.map(function (c) { return '<option>' + E(c) + '</option>'; }).join('');
    if (items.indexOf(cur) >= 0) sel.value = cur;
  }

  function render(d) {
    data = d;
    applySettings(d.settings || {});
    renderBoard(d.board);
    renderAnnouncements(d.announcements || []);
    renderMeetings(d.meetings || []);
    renderDocs();
    fillSelect($('#r-cat'), d.lists && d.lists.requestCategories);
    fillSelect($('#c-topic'), d.contactTopics);
    if (d.version) $('#ver').textContent = 'v' + d.version;
  }

  function load() {
    var cached = FC.get('site');
    if (cached) render(cached);
    else fillSelect($('#r-cat'), ['Building / general maintenance', 'HVAC', 'Plumbing / water', 'Electrical / lighting', 'Parking & grounds', 'Snow & ice', 'Security & access', 'Janitorial / trash', 'Records request', 'Architectural / alteration request', 'Assessments & billing', 'Insurance / certificate request', 'Other']);
    if (!FC.configured) return;
    FC.call('site', null, { get: true }).then(function (d) { FC.set('site', d); render(d); })
      .catch(function (e) { console.warn('Live data unavailable:', e.message); });
  }

  /* ── tabs ── */
  function showPane(name) {
    $$('.tabs button').forEach(function (b) { var on = b.getAttribute('data-pane') === name; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    $$('form[data-pane]').forEach(function (f) { f.hidden = f.getAttribute('data-pane') !== name; });
  }

  /* ── forms ── */
  function wire(formSel, action, validate, done) {
    var form = $(formSel);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = FC.formData(form), problem = validate(v);
      if (problem) { FC.showMsg(form, problem, false); return; }
      var btn = form.querySelector('button[type=submit]');
      FC.busy(btn, true, 'Sending…');
      FC.call(action, v).then(function (r) { done(form, r, v); })
        .catch(function (err) { FC.showMsg(form, err.message + (FC.configured ? '' : ' Please email the association directly.'), false); })
        .then(function () { FC.busy(btn, false); });
    });
  }

  function renderTrack(r) {
    var idx = FC.STATUS_ORDER.indexOf(r.status === 'Closed' ? 'Resolved' : r.status);
    var steps = FC.STATUS_ORDER.map(function (s, i) { return '<span class="' + (i <= idx ? 'on' : '') + '" title="' + E(s) + '"></span>'; }).join('');
    return '<div class="card" style="margin-top:18px;box-shadow:none;background:var(--bg)"><div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap"><div><b>' + E(r.ticket) + '</b> · ' + E(r.subject) +
      '<div class="small">' + E(r.category) + ' · Unit ' + E(r.unit) + ' · Submitted ' + E(FC.date(r.createdAt)) + '</div></div><div>' + FC.statusTag(r.status) + '</div></div>' +
      '<div class="steps">' + steps + '</div><ul class="timeline">' + r.history.slice().reverse().map(function (h) {
        return '<li><div class="when">' + E(FC.date(h.at, true)) + ' · ' + E(h.status) + '</div>' + (h.note ? '<div style="white-space:pre-wrap">' + E(h.note) + '</div>' : '') + '</li>';
      }).join('') + '</ul></div>';
  }

  document.addEventListener('DOMContentLoaded', function () {
    load();
    $$('.tabs button').forEach(function (b) { b.addEventListener('click', function () { showPane(b.getAttribute('data-pane')); }); });
    $$('[data-tab="track"]').forEach(function (a) { a.addEventListener('click', function () { showPane('track'); }); });
    if (location.hash === '#track') { showPane('track'); setTimeout(function () { $('#requests').scrollIntoView(); }, 50); }
    var pinned = $('#pinned');
    pinned.addEventListener('dblclick', function () { var p = (data && data.announcements || []).filter(function (a) { return a.pinned; })[0]; if (p) FC.set('dismiss', p.id); pinned.hidden = true; });

    var params = new URLSearchParams(location.search);
    if (params.get('unsubscribe')) {
      FC.call('unsubscribe', { t: params.get('unsubscribe') }).then(function () { FC.toast('You have been unsubscribed from association notices.'); }).catch(function () {});
      history.replaceState(null, '', location.pathname + location.hash);
    }

    wire('#req-form', 'request.create', function (v) {
      if (!v.name || !v.unit || !v.subject || !v.description) return 'Please complete your name, unit, subject and details.';
      if (!FC.validEmail(v.email)) return 'Please enter a valid email so we can send your ticket number.';
    }, function (form, r, v) {
      form.reset();
      FC.showMsg(form, 'Thank you. Your request is ' + r.ticket + '. A confirmation is on its way to ' + v.email + '.', true);
      $('#t-ticket').value = r.ticket; $('#t-email').value = v.email;
    });

    wire('#track-form', 'request.status', function (v) {
      if (!v.ticket || !FC.validEmail(v.email)) return 'Enter the ticket number and the email used on the request.';
    }, function (form, r) {
      form.querySelector('.msg').className = 'msg';
      $('#track-out').innerHTML = renderTrack(r.request);
    });

    wire('#contact-form', 'contact.send', function (v) {
      if (!v.name || !v.message) return 'Please include your name and a message.';
      if (!FC.validEmail(v.email)) return 'Please enter a valid email so the board can reply.';
    }, function (form, r) {
      form.reset();
      FC.showMsg(form, 'Message sent' + (r.routedTo ? ' to the ' + r.routedTo : '') + '. You will get a reply by email.', true);
    });

    wire('#sub-form', 'subscribe', function (v) { if (!FC.validEmail(v.email)) return 'Please enter a valid email.'; },
      function (form) { form.reset(); FC.showMsg(form, 'You are subscribed to association notices.', true); });
  });
})();
