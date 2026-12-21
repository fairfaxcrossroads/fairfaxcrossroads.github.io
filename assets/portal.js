/* Owner & board portal: email-code sign-in, owner home, board console. */
(function () {
  var E = FC.esc;
  var S = { token: null, user: null, lists: {}, view: null, cache: {} };
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  function call(action, body) {
    return FC.call(action, Object.assign({ token: S.token }, body || {})).catch(function (e) {
      if (e.auth) { signOut(true); FC.toast('Your session ended. Please sign in again.'); }
      throw e;
    });
  }

  /* ───────── sign-in ───────── */
  function showLogin() {
    $('#v-login').hidden = false; $('#v-app').hidden = true; $('#signout').hidden = true; $('#who').textContent = '';
    if (!FC.configured) FC.showMsg($('#f-start'), 'The portal is not connected to the association service yet.', false);
  }
  function signOut(silent) {
    if (S.token && !silent) FC.call('auth.signout', { token: S.token }).catch(function () {});
    S.token = null; S.user = null; FC.set('session', null, true); FC.set('session', null);
    showLogin();
  }
  function startApp() {
    $('#v-login').hidden = true; $('#v-app').hidden = false; $('#signout').hidden = false;
    $('#who').textContent = S.user.name + (S.user.role === 'board' ? ' · ' + (S.user.title || 'Board') : (S.user.unit ? ' · Unit ' + S.user.unit : ''));
    buildSide();
    var q = new URLSearchParams(location.search), doc = q.get('doc');
    S.focus = q.get('view'); S.annId = q.get('a');
    if (doc || S.focus) window.history.replaceState(null, '', location.pathname);
    if (S.focus === 'new-request') { S.focus = null; go('new-request'); }
    else if (S.focus === 'meetings' || S.focus === 'documents' || S.focus === 'announcements' || S.focus === 'requests') go('home');
    else go(S.user.role === 'board' ? 'dashboard' : 'home');
    if (doc) openDoc(doc);
  }

  function wireLogin() {
    var start = $('#f-start'), verify = $('#f-verify');
    start.addEventListener('submit', function (e) {
      e.preventDefault();
      var em = $('#l-email').value.trim();
      if (!FC.validEmail(em)) return FC.showMsg(start, 'Please enter a valid email.', false);
      var b = start.querySelector('button'); FC.busy(b, true, 'Sending…');
      FC.call('auth.start', { email: em }).then(function (r) {
        start.hidden = true; verify.hidden = false;
        $('#code-note').textContent = r.message + ' Check ' + em + ' (and spam).';
        $('#l-code').focus();
      }).catch(function (err) { FC.showMsg(start, err.message, false); }).then(function () { FC.busy(b, false); });
    });
    verify.addEventListener('submit', function (e) {
      e.preventDefault();
      var b = verify.querySelector('button[type=submit]'); FC.busy(b, true, 'Checking…');
      FC.call('auth.verify', { email: $('#l-email').value.trim(), code: $('#l-code').value.trim() }).then(function (r) {
        S.token = r.token; S.user = r.user; FC.set('session', { token: r.token, user: r.user }, true);
        verify.reset(); verify.hidden = true; start.hidden = false;
        startApp();
      }).catch(function (err) { FC.showMsg(verify, err.message, false); }).then(function () { FC.busy(b, false); });
    });
    $('#b-back').onclick = function () { verify.hidden = true; start.hidden = false; };
    $('#signout').onclick = function (e) { e.preventDefault(); signOut(); };
  }

  /* ───────── navigation ───────── */
  var BOARD_NAV = [['dashboard', 'Dashboard'], ['requests', 'Owner requests', 'openRequests'], ['messages', 'Messages', 'newMessages'], '-',
    ['announcements', 'Announcements'], ['meetings', 'Meetings'], ['documents', 'Documents'], '-',
    ['owners', 'Owner roster'], ['board', 'Board & admins'], ['subscribers', 'Notice subscribers'], '-', ['settings', 'Site settings'], ['activity', 'Activity log'], ['home', 'Owner view: news, meetings & documents'], ['new-request', 'File a request']];
  var OWNER_NAV = [['home', 'My owner portal'], ['new-request', 'New request']];

  function buildSide(counts) {
    var nav = S.user.role === 'board' ? BOARD_NAV : OWNER_NAV;
    $('#side').innerHTML = nav.map(function (n) {
      if (n === '-') return '<hr>';
      var c = counts && n[2] ? counts[n[2]] : 0;
      return '<button type="button" data-go="' + n[0] + '"' + (S.view === n[0] ? ' class="on"' : '') + '><span>' + E(n[1]) + '</span>' + (c ? '<span class="n">' + c + '</span>' : '') + '</button>';
    }).join('');
    $$('#side [data-go]').forEach(function (b) { b.onclick = function () { go(b.getAttribute('data-go')); }; });
  }
  function go(view) {
    S.view = view;
    $$('#side [data-go]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-go') === view); });
    var pane = $('#pane');
    pane.innerHTML = '<p class="muted">Loading…</p>';
    var fn = VIEWS[view] || (TABLES[view] ? function () { return tableView(view); } : null);
    Promise.resolve(fn ? fn() : null).catch(function (e) { pane.innerHTML = '<div class="msg show err">' + E(e.message) + '</div>'; });
    window.scrollTo(0, 0);
  }

  /* ───────── owner view ───────── */
  function reqTable(rows, admin) {
    if (!rows.length) return '<div class="empty">No requests yet. <a class="link" href="/portal/?view=new-request">Submit one</a>.</div>';
    return '<div class="tablewrap"><table class="data"><thead><tr><th>Ticket</th><th>Subject</th><th>Category</th>' + (admin ? '<th>Unit</th><th>From</th><th>Assigned</th>' : '') +
      '<th>Status</th><th>Updated</th></tr></thead><tbody>' + rows.map(function (r) {
        return '<tr class="click" data-ticket="' + E(r.ticket) + '"><td><b>' + E(r.ticket) + '</b>' + (r.priority === 'Urgent' ? ' <span class="tag bad">Urgent</span>' : '') + '</td><td>' + E(r.subject) + '</td><td>' + E(r.category) + '</td>' +
          (admin ? '<td>' + E(r.unit) + '</td><td>' + E(r.name) + '</td><td>' + E(r.assignedTo || '—') + '</td>' : '') +
          '<td>' + FC.statusTag(r.status) + '</td><td class="small">' + E(FC.date(r.lastUpdate || r.createdAt)) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function histList(h) {
    return '<ul class="timeline">' + h.slice().reverse().map(function (x) {
      return '<li><div class="when">' + E(FC.date(x.at, true)) + ' · ' + E(x.status) + (x.by ? ' · ' + E(x.by) : '') + (x.internal ? ' <span class="tag grey">Internal</span>' : '') + '</div>' +
        (x.note ? '<div style="white-space:pre-wrap">' + E(x.note) + '</div>' : '') + '</li>';
    }).join('') + '</ul>';
  }

  function openDoc(id) {
    FC.toast('Preparing document…');
    return call('doc.download', { id: id }).then(function (r) {
      if (r.base64) FC.download(r.name, r.mimeType, r.base64);
      else if (FC.safeUrl(r.url)) window.open(FC.safeUrl(r.url), '_blank', 'noopener');
    }).catch(function (e) { FC.toast(e.message); });
  }

  function meetingsHtml(list) {
    var now = Date.now() - 3 * 3600e3;
    var up = list.filter(function (m) { return new Date(m.startsAt).getTime() >= now; });
    var past = list.filter(function (m) { return new Date(m.startsAt).getTime() < now; }).reverse();
    function card(m, isPast) {
      var cancelled = m.status === 'cancelled', links = [];
      [['agendaUrl', 'Agenda'], ['minutesUrl', 'Minutes']].forEach(function (l) { var u = FC.safeUrl(m[l[0]]); if (u) links.push('<a class="link" target="_blank" rel="noopener" href="' + E(u) + '">' + l[1] + '</a>'); });
      var v = FC.safeUrl(m.virtualLink); if (v && !isPast && !cancelled) links.push('<a class="link" target="_blank" rel="noopener" href="' + E(v) + '">Join online</a>');
      return '<div class="card" style="display:flex;gap:16px;align-items:flex-start;justify-content:space-between;flex-wrap:wrap"><div><b style="color:var(--navy)">' + E(m.title) + '</b> ' +
        (m.type ? '<span class="tag">' + E(m.type) + '</span>' : '') + (cancelled ? ' <span class="tag bad">Cancelled</span>' : '') +
        '<div class="small">' + E(FC.date(m.startsAt, true)) + ' ET' + (m.location ? ' · ' + E(m.location) : '') + '</div>' +
        (m.notes ? '<div style="white-space:pre-wrap;margin-top:6px">' + E(m.notes) + '</div>' : '') + (links.length ? '<div style="margin-top:6px">' + links.join(' · ') + '</div>' : '') + '</div>' +
        (!isPast && !cancelled ? '<button class="btn ghost small" data-ics="' + E(m.id) + '">Add to calendar</button>' : '') + '</div>';
    }
    return (up.length ? '<div class="list" style="margin-top:10px">' + up.map(function (m) { return card(m); }).join('') + '</div>' : '<div class="empty">No meetings are scheduled right now.</div>') +
      (past.length ? '<details style="margin-top:12px"><summary class="link" style="cursor:pointer">Past meetings &amp; minutes (' + past.length + ')</summary><div class="list" style="margin-top:10px">' + past.map(function (m) { return card(m, true); }).join('') + '</div></details>' : '');
  }

  function annHtml(list) {
    if (!list.length) return '<div class="empty">There are no current announcements.</div>';
    return '<div class="list" style="margin-top:10px">' + list.map(function (a, i) {
      return '<article class="notice" id="ann-' + E(a.id) + '"' + (i >= 4 ? ' data-ann-older hidden' : '') + ' style="margin-top:0"><div class="meta">' + (a.pinned ? '<span class="tag gold">Latest</span> ' : '') +
        '<span class="tag">' + E(a.category || 'General') + '</span> · ' + E(FC.date(a.publishedAt)) + '</div><h3 style="margin-top:6px">' + E(a.title) + '</h3><p class="body">' + E(a.body) + '</p></article>';
    }).join('') + '</div>' + (list.length > 4 ? '<button class="btn ghost small" style="margin-top:12px" data-more>Show ' + (list.length - 4) + ' older</button>' : '');
  }

  var VIEWS = {};

  VIEWS['new-request'] = function () {
    return call('owner.home').then(function (d) {
      var u = d.user, cats = (d.lists && d.lists.requestCategories) || ['Other'];
      var fixedUnit = u.role === 'owner' && u.unit;
      $('#pane').innerHTML = '<div class="head"><h2>New owner request</h2></div>' +
        '<div class="card" style="border-left:4px solid var(--bad);margin-bottom:16px"><p><b style="color:var(--bad)">Emergency?</b> Call 911 first, then the building service provider. Requests are not monitored around the clock.</p></div>' +
        '<form id="nr" class="card" novalidate>' +
        '<div class="row three"><div><label>Name</label><input name="name" value="' + E(u.name) + '" maxlength="100"></div>' +
        '<div><label>Email</label><input value="' + E(u.email) + '" disabled></div>' +
        '<div><label>Phone <span class="opt">(optional)</span></label><input name="phone" type="tel" autocomplete="tel"></div></div>' +
        '<div class="row three"><div><label>Unit / suite</label><input name="unit" value="' + E(u.unit || '') + '"' + (fixedUnit ? ' disabled' : '') + ' maxlength="40"></div>' +
        '<div><label>Category</label><select name="category">' + cats.map(function (c) { return '<option>' + E(c) + '</option>'; }).join('') + '</select></div>' +
        '<div><label>Priority</label><select name="priority"><option>Routine</option><option value="Urgent">Urgent (not an emergency)</option></select></div></div>' +
        '<label>Subject</label><input name="subject" maxlength="140" placeholder="e.g. Hallway light out on 2nd floor">' +
        '<label>Details</label><textarea name="description" maxlength="4000" placeholder="Where is it, when did it start, and anything the board or vendor should know."></textarea>' +
        '<div style="margin-top:18px"><button class="btn navy" type="submit">Submit request</button></div><div class="msg" role="status"></div></form>';
      $('#nr').onsubmit = function (e) {
        e.preventDefault();
        var f = e.target, b = f.querySelector('button[type=submit]');
        var v = { name: f.name.value.trim(), phone: f.phone.value.trim(), unit: f.unit.value.trim(), category: f.category.value, priority: f.priority.value, subject: f.subject.value.trim(), description: f.description.value.trim() };
        if (!v.unit || !v.subject || !v.description) return FC.showMsg(f, 'Please fill in the unit, subject and details.', false);
        FC.busy(b, true, 'Submitting…');
        call('request.create', v).then(function (r) {
          f.reset(); FC.busy(b, false);
          FC.showMsg(f, 'Thank you. Your request is ' + r.ticket + '. A confirmation is on its way to ' + u.email + '. You can follow it under "My owner portal".', true);
          FC.toast('Request ' + r.ticket + ' submitted.');
        }).catch(function (err) { FC.showMsg(f, err.message, false); FC.busy(b, false); });
      };
    });
  };
  VIEWS.home = function () {
    return call('owner.home').then(function (d) {
      var docs = d.documents;
      $('#pane').innerHTML = '<div class="head"><h2>Welcome, ' + E(d.user.name) + '</h2><button class="btn navy small" data-go3="new-request">+ New request</button></div>' +
        (d.user.unit ? '<p class="muted" style="margin-top:-8px">Unit ' + E(d.user.unit) + (d.user.company ? ' · ' + E(d.user.company) : '') + '</p>' : '') +
        '<h3 style="color:var(--navy)" id="sec-announcements">Announcements &amp; updates</h3>' + annHtml(d.announcements || []) +
        '<h3 style="color:var(--navy);margin-top:34px" id="sec-meetings">Meetings &amp; notices</h3>' + meetingsHtml(d.meetings || []) +
        '<h3 style="color:var(--navy);margin-top:34px" id="sec-requests">Requests for your unit</h3>' + reqTable(d.requests) +
        '<div id="req-detail"></div>' +
        '<h3 style="color:var(--navy);margin-top:34px" id="sec-documents">Document library</h3>' +
        (docs.length ? '<div class="list" style="margin-top:10px">' + docs.map(function (x) {
          return '<div class="card doc"><div class="ic">📄</div><div class="grow"><h4>' + E(x.title) + '</h4><div class="small">' + E(x.category) + (x.effectiveDate ? ' · Effective ' + E(x.effectiveDate) : '') +
            (x.visibility === 'board' ? ' · <span class="tag grey">Board only</span>' : '') + '</div>' + (x.description ? '<p style="margin:6px 0 0">' + E(x.description) + '</p>' : '') +
            '</div><div>' + ((x.hasFile || x.hasUrl) ? '<button class="btn ghost small" data-doc="' + E(x.id) + '">Open</button>' : '<span class="small">Not attached yet</span>') + '</div></div>';
        }).join('') + '</div>' : '<div class="empty">No documents have been posted yet.</div>');
      $$('[data-doc]').forEach(function (b) { b.onclick = function () { openDoc(b.getAttribute('data-doc')); }; });
      $$('[data-ics]').forEach(function (b) { b.onclick = function () { FC.ics((d.meetings || []).filter(function (m) { return m.id === b.getAttribute('data-ics'); })[0]); }; });
      $$('[data-go3]').forEach(function (b) { b.onclick = function () { go(b.getAttribute('data-go3')); }; });
      $$('[data-more]').forEach(function (b) { b.onclick = function () { $$('[data-ann-older]').forEach(function (x) { x.hidden = false; }); b.remove(); }; });
      var target = S.annId ? $('#ann-' + S.annId) : (S.focus ? $('#sec-' + S.focus) : null);
      if (S.annId && target) { target.hidden = false; target.style.boxShadow = '0 0 0 3px var(--gold)'; }
      S.focus = null; S.annId = null;
      if (target) setTimeout(function () { target.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 60);
      $$('tr[data-ticket]').forEach(function (tr) {
        tr.onclick = function () {
          var r = d.requests.filter(function (x) { return x.ticket === tr.getAttribute('data-ticket'); })[0];
          $('#req-detail').innerHTML = '<div class="card" style="margin-top:14px"><b>' + E(r.ticket) + '</b> · ' + E(r.subject) + ' ' + FC.statusTag(r.status) + histList(r.history) + '</div>';
        };
      });
    });
  };

  /* ───────── board: dashboard ───────── */
  VIEWS.dashboard = function () {
    return call('admin.dashboard').then(function (d) {
      S.lists = d.lists; buildSide(d.counts);
      var c = d.counts;
      var stat = function (v, l, go_) { return '<button class="stat" style="text-align:left;cursor:pointer;font:inherit" data-go2="' + go_ + '"><div class="v">' + v + '</div><div class="l">' + l + '</div></button>'; };
      $('#pane').innerHTML = '<div class="head"><h2>Board dashboard</h2>' + (d.dataUrl ? '<a class="btn ghost small" target="_blank" rel="noopener" href="' + E(d.dataUrl) + '">Open data spreadsheet ↗</a>' : '') + '</div>' +
        '<div class="grid four" style="margin-top:0">' + stat(c.openRequests, 'Open requests' + (c.urgentOpen ? ' · ' + c.urgentOpen + ' urgent' : ''), 'requests') + stat(c.newMessages, 'New messages', 'messages') +
        stat(c.upcomingMeetings, 'Upcoming meetings', 'meetings') + stat(c.documents, 'Documents posted', 'documents') + stat(c.owners, 'Owners on roster', 'owners') + stat(c.subscribers, 'Notice subscribers', 'subscribers') + '</div>' +
        '<h3 style="color:var(--navy);margin-top:30px">Open requests</h3>' + reqTable(d.recentRequests, true);
      $$('[data-go2]').forEach(function (b) { b.onclick = function () { go(b.getAttribute('data-go2')); }; });
      $$('tr[data-ticket]').forEach(function (tr) { tr.onclick = function () { requestDrawer(d.recentRequests.filter(function (x) { return x.ticket === tr.getAttribute('data-ticket'); })[0]); }; });
    });
  };

  function ensureLists() { return S.lists.requestStatuses ? Promise.resolve() : call('admin.dashboard').then(function (d) { S.lists = d.lists; buildSide(d.counts); }); }

  /* ───────── board: requests ───────── */
  VIEWS.requests = function () {
    return ensureLists().then(function () { return call('admin.list', { table: 'requests' }); }).then(function (d) {
      var all = d.rows;
      $('#pane').innerHTML = '<div class="head"><h2>Owner requests</h2><div class="toolbar"><select id="rq-st"><option value="open">Open</option><option value="">All</option>' +
        S.lists.requestStatuses.map(function (s) { return '<option>' + E(s) + '</option>'; }).join('') + '</select><input id="rq-q" placeholder="Search ticket, unit, name…"><button class="btn ghost small" id="rq-csv">Export CSV</button></div></div><div id="rq-tbl"></div>';
      function draw() {
        var st = $('#rq-st').value, q = $('#rq-q').value.toLowerCase();
        var rows = all.filter(function (r) {
          if (st === 'open' && ['Resolved', 'Closed'].indexOf(r.status) >= 0) return false;
          if (st && st !== 'open' && r.status !== st) return false;
          return !q || [r.ticket, r.unit, r.name, r.email, r.subject, r.category].join(' ').toLowerCase().indexOf(q) >= 0;
        });
        $('#rq-tbl').innerHTML = reqTable(rows, true);
        $$('#rq-tbl tr[data-ticket]').forEach(function (tr) { tr.onclick = function () { requestDrawer(all.filter(function (x) { return x.ticket === tr.getAttribute('data-ticket'); })[0]); }; });
      }
      $('#rq-st').onchange = draw; $('#rq-q').oninput = draw;
      $('#rq-csv').onclick = function () { csv('requests.csv', all, ['ticket', 'createdAt', 'unit', 'name', 'email', 'phone', 'category', 'priority', 'subject', 'status', 'assignedTo', 'lastUpdate', 'description']); };
      draw();
    });
  };

  function requestDrawer(r) {
    var p = $('#drawer-panel');
    p.innerHTML = '<div class="head"><h3 style="margin:0">' + E(r.ticket) + '</h3><button class="btn ghost small" data-close>Close</button></div>' +
      '<p><b>' + E(r.subject) + '</b><br><span class="small">' + E(r.category) + ' · ' + E(r.priority) + ' · Unit ' + E(r.unit) + ' · ' + E(FC.date(r.createdAt, true)) + '</span></p>' +
      '<p>' + E(r.name) + ' · <a class="link" href="mailto:' + E(r.email) + '?subject=' + encodeURIComponent('Re: ' + r.ticket + ' ' + r.subject) + '">' + E(r.email) + '</a>' + (r.phone ? ' · <a class="link" href="tel:' + E(r.phone) + '">' + E(r.phone) + '</a>' : '') + '</p>' +
      '<div class="card" style="box-shadow:none;background:var(--bg);white-space:pre-wrap">' + E(r.description) + '</div>' +
      '<form id="rq-upd" style="margin-top:8px"><div class="row three"><div><label>Status</label><select name="status">' + S.lists.requestStatuses.map(function (s) { return '<option' + (s === r.status ? ' selected' : '') + '>' + E(s) + '</option>'; }).join('') + '</select></div>' +
      '<div><label>Priority</label><select name="priority"><option' + (r.priority === 'Routine' ? ' selected' : '') + '>Routine</option><option' + (r.priority === 'Urgent' ? ' selected' : '') + '>Urgent</option></select></div>' +
      '<div><label>Assigned to</label><input name="assignedTo" value="' + E(r.assignedTo) + '" placeholder="Vendor or board member"></div></div>' +
      '<label>Note <span class="opt">(sent to the owner unless internal)</span></label><textarea name="note" style="min-height:90px"></textarea>' +
      '<label style="display:flex;gap:8px;align-items:center;font-weight:400"><input type="checkbox" name="internal" style="width:auto"> Internal note — the owner does not see it</label>' +
      '<label style="display:flex;gap:8px;align-items:center;font-weight:400;margin-top:4px"><input type="checkbox" name="notify" style="width:auto" checked> Email the owner about this update</label>' +
      '<div style="margin-top:14px"><button class="btn navy" type="submit">Save update</button></div><div class="msg"></div></form>' +
      '<h4 style="color:var(--navy);margin-top:26px">History</h4>' + histList(r.history || []);
    openDrawer();
    $('#rq-upd').onsubmit = function (e) {
      e.preventDefault();
      var f = e.target, b = f.querySelector('button');
      FC.busy(b, true, 'Saving…');
      call('admin.request.update', { id: r.id, status: f.status.value, priority: f.priority.value, assignedTo: f.assignedTo.value, note: f.note.value, internal: f.internal.checked, notify: f.notify.checked })
        .then(function () { closeDrawer(); FC.toast('Request ' + r.ticket + ' updated.'); go(S.view); })
        .catch(function (err) { FC.showMsg(f, err.message, false); FC.busy(b, false); });
    };
  }

  /* ───────── board: messages ───────── */
  VIEWS.messages = function () {
    return call('admin.list', { table: 'messages' }).then(function (d) {
      $('#pane').innerHTML = '<div class="head"><h2>Messages</h2></div>' + (d.rows.length ? '<div class="list" style="margin-top:0">' + d.rows.map(function (m) {
        return '<div class="card"><div class="head" style="margin:0"><div><b>' + E(m.name) + '</b> &lt;' + E(m.email) + '&gt;' + (m.unit ? ' · Unit ' + E(m.unit) : '') +
          '<div class="small">To ' + E(m.topic || '—') + ' · ' + E(FC.date(m.createdAt, true)) + '</div></div><div>' + (m.status === 'new' ? '<span class="tag gold">New</span>' : '<span class="tag ok">Handled</span>') + '</div></div>' +
          '<p style="white-space:pre-wrap;color:var(--ink)">' + E(m.message) + '</p><div class="toolbar"><a class="btn ghost small" href="mailto:' + E(m.email) + '?subject=' + encodeURIComponent('Re: your message to Fairfax Crossroads') + '">Reply by email</a>' +
          '<button class="btn ghost small" data-mark="' + E(m.id) + '" data-st="' + (m.status === 'new' ? 'handled' : 'new') + '">Mark ' + (m.status === 'new' ? 'handled' : 'new') + '</button></div></div>';
      }).join('') + '</div>' : '<div class="empty">No messages yet.</div>');
      $$('[data-mark]').forEach(function (b) { b.onclick = function () { call('admin.message.update', { id: b.getAttribute('data-mark'), status: b.getAttribute('data-st') }).then(function () { go('messages'); }); }; });
    });
  };

  /* ───────── board: generic tables ───────── */
  var TABLES = {
    announcements: { title: 'Announcements', cols: [['title', 'Title'], ['category', 'Category'], ['status', 'Status'], ['pinned', 'Pinned'], ['publishedAt', 'Published', 'date']],
      fields: [['title', 'Title', 'text', 1], ['category', 'Category', 'list:annCategories'], ['status', 'Status', ['draft', 'published', 'expired']], ['pinned', 'Pin to top of site', ['no', 'yes']],
        ['expiresAt', 'Hide after (optional)', 'date'], ['body', 'Text', 'textarea', 1]], help: 'Drafts are not shown on the website. Publish, then use “Email to subscribers” to send it out.' },
    meetings: { title: 'Meetings', cols: [['title', 'Title'], ['type', 'Type'], ['startsAt', 'When', 'datetime'], ['location', 'Location'], ['status', 'Status']],
      fields: [['title', 'Title', 'text', 1], ['type', 'Type', ['Board', 'Annual', 'Special', 'Committee', 'Owners']], ['startsAt', 'Starts (Eastern time)', 'datetime', 1], ['endsAt', 'Ends (optional)', 'datetime'],
        ['location', 'Location', 'text'], ['virtualLink', 'Online meeting link', 'url'], ['agendaUrl', 'Agenda link', 'url'], ['minutesUrl', 'Minutes link', 'url'], ['notes', 'Notes', 'textarea'], ['status', 'Status', ['scheduled', 'cancelled', 'draft']]],
      help: 'Meetings are shown only to signed-in owners and the board. For agendas and minutes, upload them under Documents; avoid pasting public Drive share links here.' },
    documents: { title: 'Documents', cols: [['title', 'Title'], ['category', 'Category'], ['visibility', 'Visibility'], ['effectiveDate', 'Effective', 'date'], ['status', 'Status']],
      fields: [['title', 'Title', 'text', 1], ['category', 'Category', 'list:docCategories'], ['visibility', 'Who can open it', ['owners', 'board']], ['effectiveDate', 'Effective date', 'date'],
        ['description', 'Short description', 'textarea'], ['url', 'Link instead of upload (optional)', 'url'], ['status', 'Status', ['active', 'archived']], ['__file', 'Upload file (PDF, Word, up to 30 MB)', 'file']],
      help: 'All documents are members-only. Owners: signed-in owners and board. Board: board only. Files stay private in the association\'s Drive folder and every opening is logged.' },
    owners: { title: 'Owner roster', cols: [['unit', 'Unit'], ['name', 'Name'], ['company', 'Company'], ['email', 'Email'], ['phone', 'Phone'], ['status', 'Status']],
      fields: [['unit', 'Unit / suite', 'text', 1], ['name', 'Name', 'text', 1], ['email', 'Email (used to sign in)', 'email', 1], ['phone', 'Phone', 'text'], ['company', 'Company', 'text'], ['status', 'Status', ['active', 'inactive']]],
      help: 'People on this roster can sign in to the portal with their email to see owner-only documents and their unit\'s requests.' },
    board: { title: 'Board & admins', cols: [['role', 'Role'], ['name', 'Name'], ['email', 'Email'], ['visible', 'On website'], ['admin', 'Console access']],
      fields: [['role', 'Role / title', 'text', 1], ['name', 'Name', 'text'], ['email', 'Email', 'email', 1], ['termEnds', 'Term ends', 'date'], ['sort', 'Order', 'number'],
        ['visible', 'Show on website', ['yes', 'no']], ['admin', 'Can sign in to board console', ['yes', 'no']]],
      help: 'Names show on the public site only after “Show board names” is set to yes in Site settings. Role mailboxes (president@ etc.) can sign in if that mailbox receives email.' },
    subscribers: { title: 'Notice subscribers', cols: [['email', 'Email'], ['name', 'Name'], ['unit', 'Unit'], ['status', 'Status'], ['createdAt', 'Since', 'date']],
      fields: [['email', 'Email', 'email', 1], ['name', 'Name', 'text'], ['unit', 'Unit', 'text'], ['status', 'Status', ['active', 'unsubscribed']]] }
  };

  function toLocalInput(v) {
    if (!v) return ''; var d = new Date(v); if (isNaN(d)) return '';
    var p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function cell(v, type) {
    if (type === 'date') return E(v ? FC.date(v) : '');
    if (type === 'datetime') return E(v ? FC.date(v, true) : '');
    if (v === 'published' || v === 'active' || v === 'scheduled') return '<span class="tag ok">' + E(v) + '</span>';
    if (v === 'draft' || v === 'inactive' || v === 'archived' || v === 'unsubscribed' || v === 'expired') return '<span class="tag grey">' + E(v) + '</span>';
    if (v === 'cancelled') return '<span class="tag bad">' + E(v) + '</span>';
    return E(v);
  }

  function tableView(name) {
    var T = TABLES[name];
    return ensureLists().then(function () { return call('admin.list', { table: name }); }).then(function (d) {
      S.cache[name] = d.rows;
      var tools = '<button class="btn navy small" id="t-add">+ Add</button>';
      if (name === 'owners') tools += ' <button class="btn ghost small" id="t-import">Import CSV</button>';
      if (name === 'owners' || name === 'subscribers') tools += ' <button class="btn ghost small" id="t-csv">Export CSV</button>';
      $('#pane').innerHTML = '<div class="head"><h2>' + E(T.title) + '</h2><div class="toolbar"><input id="t-q" placeholder="Search…">' + tools + '</div></div>' +
        (T.help ? '<p class="small" style="margin-top:-6px">' + E(T.help) + '</p>' : '') + '<div id="t-body"></div>';
      function draw() {
        var q = $('#t-q').value.toLowerCase();
        var rows = d.rows.filter(function (r) { return !q || JSON.stringify(r).toLowerCase().indexOf(q) >= 0; });
        $('#t-body').innerHTML = rows.length ? '<div class="tablewrap"><table class="data"><thead><tr>' + T.cols.map(function (c) { return '<th>' + E(c[1]) + '</th>'; }).join('') + '</tr></thead><tbody>' +
          rows.map(function (r) { return '<tr class="click" data-id="' + E(r.id) + '">' + T.cols.map(function (c) { return '<td>' + cell(r[c[0]], c[2]) + '</td>'; }).join('') + '</tr>'; }).join('') +
          '</tbody></table></div>' : '<div class="empty">Nothing here yet. Use “+ Add”.</div>';
        $$('#t-body tr[data-id]').forEach(function (tr) { tr.onclick = function () { editDrawer(name, d.rows.filter(function (x) { return x.id === tr.getAttribute('data-id'); })[0]); }; });
      }
      $('#t-q').oninput = draw;
      $('#t-add').onclick = function () { editDrawer(name, {}); };
      if ($('#t-import')) $('#t-import').onclick = importDrawer;
      if ($('#t-csv')) $('#t-csv').onclick = function () { csv(name + '.csv', d.rows, T.fields.map(function (f) { return f[0]; }).filter(function (k) { return k[0] !== '_'; })); };
      draw();
    });
  }

  function editDrawer(name, rec) {
    var T = TABLES[name], isNew = !rec.id;
    var html = '<div class="head"><h3 style="margin:0">' + (isNew ? 'Add' : 'Edit') + ' — ' + E(T.title) + '</h3><button class="btn ghost small" data-close>Close</button></div><form id="ed" novalidate>';
    T.fields.forEach(function (f) {
      var k = f[0], label = f[1], type = f[2], req = f[3], v = rec[k] == null ? '' : rec[k];
      var opts = Array.isArray(type) ? type : (typeof type === 'string' && type.indexOf('list:') === 0 ? S.lists[type.slice(5)] || [] : null);
      html += '<label for="ed-' + k + '">' + E(label) + (req ? '' : '') + '</label>';
      if (opts) html += '<select id="ed-' + k + '" name="' + k + '">' + opts.map(function (o) { return '<option' + (String(o) === String(v) ? ' selected' : '') + '>' + E(o) + '</option>'; }).join('') + '</select>';
      else if (type === 'textarea') html += '<textarea id="ed-' + k + '" name="' + k + '">' + E(v) + '</textarea>';
      else if (type === 'datetime') html += '<input id="ed-' + k + '" name="' + k + '" type="datetime-local" value="' + E(toLocalInput(v)) + '">';
      else if (type === 'date') html += '<input id="ed-' + k + '" name="' + k + '" type="date" value="' + E(v ? String(new Date(v).toISOString()).slice(0, 10) : '') + '">';
      else if (type === 'file') html += '<input id="ed-' + k + '" name="' + k + '" type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg">' + (rec.fileId ? '<div class="small">A file is attached. Choose a new one to replace it.</div>' : '');
      else html += '<input id="ed-' + k + '" name="' + k + '" type="' + (type === 'url' ? 'url' : type === 'email' ? 'email' : type === 'number' ? 'number' : 'text') + '" value="' + E(v) + '">';
    });
    html += '<div style="margin-top:18px" class="toolbar"><button class="btn navy" type="submit">Save</button>' +
      (name === 'announcements' && rec.status === 'published' ? '<button class="btn ghost" type="button" id="ed-send">Email this notice…</button><label style="display:flex;gap:6px;align-items:center;font-weight:400;margin:0"><input type="checkbox" id="ed-owners" style="width:auto"> include all owners</label>' : '') +
      (!isNew ? '<button class="btn danger" type="button" id="ed-del" style="margin-left:auto">Delete</button>' : '') + '</div><div class="msg"></div></form>';
    $('#drawer-panel').innerHTML = html;
    openDrawer();
    var form = $('#ed');
    form.onsubmit = function (e) {
      e.preventDefault();
      var r = { id: rec.id }, missing = [];
      T.fields.forEach(function (f) {
        if (f[2] === 'file') return;
        var el = form.elements[f[0]], v = el.value.trim();
        if (f[2] === 'datetime' && v) v = new Date(v).toISOString();
        if (f[3] && !v) missing.push(f[1]);
        r[f[0]] = v;
      });
      if (missing.length) return FC.showMsg(form, 'Please fill in: ' + missing.join(', '), false);
      var b = form.querySelector('button[type=submit]'); FC.busy(b, true, 'Saving…');
      var fileEl = form.elements.__file, file = fileEl && fileEl.files[0];
      var p;
      if (file) {
        if (file.size > 30 * 1024 * 1024) { FC.busy(b, false); return FC.showMsg(form, 'Files must be under 30 MB.', false); }
        p = readB64(file).then(function (b64) { return call('admin.doc.upload', { name: file.name, mimeType: file.type, base64: b64, record: r }); });
      } else p = call('admin.save', { table: name, record: r });
      p.then(function () { closeDrawer(); FC.toast('Saved.'); go(name); })
        .catch(function (err) { FC.showMsg(form, err.message, false); FC.busy(b, false); });
    };
    if ($('#ed-del')) $('#ed-del').onclick = function () {
      if (!confirm('Delete this ' + (name === 'documents' ? 'document (and its uploaded file)' : 'entry') + '? This cannot be undone here.')) return;
      call('admin.delete', { table: name, id: rec.id }).then(function () { closeDrawer(); FC.toast('Deleted.'); go(name); }).catch(function (err) { FC.showMsg(form, err.message, false); });
    };
    if ($('#ed-send')) $('#ed-send').onclick = function () {
      var owners = $('#ed-owners').checked;
      if (!confirm('Send “' + rec.title + '” by email now to ' + (owners ? 'subscribers and all owners' : 'notice subscribers only') + '?')) return;
      call('admin.notice.send', { id: rec.id, includeOwners: owners }).then(function (r) { FC.toast('Sent to ' + r.sent + ' recipients.'); closeDrawer(); }).catch(function (err) { FC.showMsg(form, err.message, false); });
    };
  }

  function importDrawer() {
    $('#drawer-panel').innerHTML = '<div class="head"><h3 style="margin:0">Import owner roster</h3><button class="btn ghost small" data-close>Close</button></div>' +
      '<p class="muted">Paste rows from a spreadsheet as CSV: <code>unit, name, email, phone, company</code>. A header row is fine. Existing emails are updated, new ones added.</p>' +
      '<form id="imp"><textarea name="csv" style="min-height:220px;font-family:monospace;font-size:13px" placeholder="101,Jane Doe,jane@example.com,703-555-0100,Doe Law PLLC"></textarea>' +
      '<label>…or choose a .csv file</label><input type="file" accept=".csv,text/csv" id="imp-file">' +
      '<div style="margin-top:14px"><button class="btn navy" type="submit">Import</button></div><div class="msg"></div></form>';
    openDrawer();
    $('#imp-file').onchange = function (e) { var f = e.target.files[0]; if (f) f.text().then(function (t) { $('#imp').csv.value = t; }); };
    $('#imp').onsubmit = function (e) {
      e.preventDefault(); var f = e.target, b = f.querySelector('button');
      FC.busy(b, true, 'Importing…');
      call('admin.owners.import', { csv: f.csv.value }).then(function (r) {
        FC.showMsg(f, r.added + ' added, ' + r.updated + ' updated' + (r.skipped.length ? '. Skipped: ' + r.skipped.join('; ') : '.'), !r.skipped.length);
        FC.busy(b, false); S.view = 'owners'; tableView('owners');
      }).catch(function (err) { FC.showMsg(f, err.message, false); FC.busy(b, false); });
    };
  }

  /* ───────── settings & activity ───────── */
  var SETTINGS_FIELDS = [
    ['associationName', 'Association display name'], ['shortName', 'Short name'], ['tagline', 'Home page tagline', 'textarea'], ['city', 'City / location line'], ['propertyType', 'Property type'],
    ['propertyAddress', 'Property address (shown once filled in)'], ['associationLegalName', 'Association legal name'],
    ['managementCompany', 'Management company'], ['managementEmail', 'Management email'], ['managementPhone', 'Management phone'],
    ['showBoardNames', 'Show board members\' names on the website', ['no', 'yes']],
    ['requestNotify', 'Emails notified of new owner requests (comma-separated)'],
    ['contactRouting', 'Contact form routing (Label=email; Label=email)', 'textarea'],
    ['emergencyNote', 'Emergency notice', 'textarea'], ['mailFromName', 'Email sender name'], ['siteUrl', 'Website address']];
  VIEWS.settings = function () {
    return call('admin.settings').then(function (d) {
      var s = d.settings;
      $('#pane').innerHTML = '<div class="head"><h2>Site settings</h2></div><form id="st" class="card">' + SETTINGS_FIELDS.map(function (f) {
        var v = s[f[0]] == null ? '' : s[f[0]];
        var input = Array.isArray(f[2]) ? '<select name="' + f[0] + '">' + f[2].map(function (o) { return '<option' + (o === v ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select>'
          : f[2] === 'textarea' ? '<textarea name="' + f[0] + '" style="min-height:80px">' + E(v) + '</textarea>' : '<input name="' + f[0] + '" value="' + E(v) + '">';
        return '<label>' + E(f[1]) + '</label>' + input;
      }).join('') + '<div style="margin-top:18px"><button class="btn navy" type="submit">Save settings</button></div><div class="msg"></div></form>';
      $('#st').onsubmit = function (e) {
        e.preventDefault(); var f = e.target, b = f.querySelector('button'), out = {};
        SETTINGS_FIELDS.forEach(function (x) { out[x[0]] = f.elements[x[0]].value.trim(); });
        FC.busy(b, true, 'Saving…');
        call('admin.settings', { settings: out }).then(function () { FC.showMsg(f, 'Saved. The public site picks this up within 5 minutes.', true); FC.set('site', null); })
          .catch(function (err) { FC.showMsg(f, err.message, false); }).then(function () { FC.busy(b, false); });
      };
    });
  };
  VIEWS.activity = function () {
    return call('admin.audit').then(function (d) {
      $('#pane').innerHTML = '<div class="head"><h2>Activity log</h2></div><div class="tablewrap"><table class="data"><thead><tr><th>When</th><th>Who</th><th>Action</th><th>Target</th><th>Detail</th></tr></thead><tbody>' +
        d.rows.map(function (r) { return '<tr><td class="small">' + E(FC.date(r.at, true)) + '</td><td>' + E(r.actor) + '</td><td>' + E(r.action) + '</td><td>' + E(r.target) + '</td><td>' + E(r.detail) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    });
  };

  /* ───────── utils ───────── */
  function openDrawer() { $('#drawer').classList.add('open'); var f = $('#drawer-panel input, #drawer-panel select, #drawer-panel textarea'); if (f) f.focus(); }
  function closeDrawer() { $('#drawer').classList.remove('open'); }
  function readB64(file) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(String(r.result).split(',')[1]); }; r.onerror = rej; r.readAsDataURL(file); }); }
  function csv(name, rows, cols) {
    var q = function (v) { v = String(v == null ? '' : v); if (/^[=+\-@]/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var text = [cols.join(',')].concat(rows.map(function (r) { return cols.map(function (c) { return q(r[c]); }).join(','); })).join('\n');
    var url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
    var a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1000);
  }

  document.addEventListener('DOMContentLoaded', function () {
    wireLogin();
    $('#drawer').addEventListener('click', function (e) { if (e.target.id === 'drawer' || e.target.hasAttribute('data-close')) closeDrawer(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDrawer(); });
    var saved = FC.get('session', true);
    if (saved && saved.token) {
      S.token = saved.token; S.user = saved.user;
      call('me').then(function (r) { S.user = r.user; startApp(); }).catch(function () { showLogin(); });
    } else showLogin();
  });
})();
