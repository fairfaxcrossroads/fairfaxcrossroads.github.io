/* Fairfax Crossroads portal: registration + email-code sign-in, owner portal, board portal. */
(function () {
  var E = FC.esc;
  var S = { token: null, user: null, lists: {}, view: null, mode: 'owner', cache: {}, sub: {} };
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function money(n) { n = Number(n) || 0; return (n < 0 ? '−$' : '$') + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function day(v) { if (!v) return ''; var m = String(v).match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? FC.date(new Date(+m[1], +m[2] - 1, +m[3], 12)) : FC.date(v); }
  function isBoard() { return S.user && S.user.role === 'board'; }
  function isOwner() { return S.user && S.user.role !== 'occupant'; }
  function pane(html) { $('#pane').innerHTML = html; }

  function call(action, body) {
    return FC.call(action, Object.assign({ token: S.token }, body || {})).catch(function (e) {
      if (e.auth) { signOut(true); FC.toast('Your session ended. Please sign in again.'); }
      throw e;
    });
  }

  /* ═════════ icons (line icons in the style of the board portal) ═════════ */
  var I = {
    dashboard: '<circle cx="5" cy="13" r="2"/><circle cx="12" cy="11" r="4"/><circle cx="10" cy="3.5" r="1.8"/><circle cx="19" cy="5" r="1.8"/><circle cx="19" cy="19" r="1.8"/><path d="M7 13h1M11 5.2l.6 1.8M17.6 6.3l-2.5 2.2M15 14l2.6 3.6"/>',
    requests: '<rect x="3" y="11" width="8" height="9"/><rect x="11" y="11" width="10" height="9"/><rect x="7" y="4" width="8" height="7"/><path d="M5.5 11v3h3v-3M14.5 11v3h3v-3M9.5 4v3h3V4"/>',
    delinq: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4"/><rect x="8.5" y="10" width="8" height="3"/><rect x="8.5" y="15" width="8" height="3"/>',
    aging: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M8.5 17l2-3 2 2 2.5-4"/>',
    invoice: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M12.5 10v8M14.5 11.5c-.4-.8-1.2-1.1-2-1.1-1 0-2 .5-2 1.5 0 2.2 4 1.2 4 3.4 0 1-1 1.6-2 1.6s-1.8-.4-2.2-1.2"/>',
    docs: '<path d="M5 4h11a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2z"/><path d="M5 18a2 2 0 0 1 2-2h11M9 8h6M9 11h6"/>',
    comm: '<path d="M4 12a7 6 0 1 1 3 5l-3 2 .8-3.2A6 6 0 0 1 4 12z"/><path d="M14 17.8a7 6 0 0 0 6.2-2.6l.8 3-3-1.4"/>',
    tasks: '<path d="M4 6l1.5 1.5L8 5M4 12l1.5 1.5L8 11M4.5 18h1.5M11 6h9M11 12h9M11 18h9"/>',
    admin: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
    home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
    forms: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 11h7M9 14h7M9 17h4"/>',
    my: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8M8 13h8M8 17h5"/>',
    account: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18M7 15h4"/>',
    notice: '<path d="M12 3l9 16H3z"/><path d="M12 10v4M12 17h.01"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    directory: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 11a3 3 0 1 0 0-6M21 20c0-2.6-1.6-4.8-4-5.6"/>',
    profile: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8"/>'
  };
  function icon(k) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + (I[k] || '') + '</svg>'; }

  /* ═════════ sign-in & registration ═════════ */
  function showLogin() {
    $('#v-login').hidden = false; $('#v-app').hidden = true; $('#signout').hidden = true; $('#modeswitch').hidden = true; $('#who').textContent = '';
    if (!FC.configured) FC.showMsg($('#f-start'), 'The portal is not connected to the association service yet.', false);
    if (new URLSearchParams(location.search).get('register')) authTab('register');
  }
  function authTab(name) {
    $$('[data-auth]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-auth') === name); });
    $$('[data-authpane]').forEach(function (p) { p.hidden = p.getAttribute('data-authpane') !== name; });
  }
  function signOut(silent) {
    if (S.token && !silent) FC.call('auth.signout', { token: S.token }).catch(function () {});
    S.token = null; S.user = null; FC.set('session', null, true);
    showLogin();
  }
  function startApp() {
    $('#v-login').hidden = true; $('#v-app').hidden = false; $('#signout').hidden = false;
    var t = isBoard() ? (S.user.title || 'Board') : (S.user.unit ? 'Unit ' + S.user.unit : '');
    $('#who').textContent = S.user.name + (t && t !== S.user.name ? ' · ' + t : '');
    S.mode = isBoard() ? 'board' : 'owner';
    var q = new URLSearchParams(location.search), doc = q.get('doc'), view = q.get('view');
    S.annId = q.get('a');
    if (doc || view || q.get('register')) window.history.replaceState(null, '', location.pathname);
    var MAP = { 'new-request': ['owner', 'forms', 'work_order'], 'announcements': ['owner', 'home'], 'meetings': ['owner', 'calendar'], 'documents': ['owner', 'documents'],
      'requests': ['owner', 'my-requests'], 'my-requests': ['owner', 'my-requests'], 'my-notices': ['owner', 'my-notices'],
      'registrations': ['board', 'registrations'], 'notices-requests': ['board', 'notices-requests'], 'invoices': ['board', 'invoices'], 'tasks': ['board', 'tasks'], 'communication': ['board', 'communication'] };
    var target = MAP[view];
    if (target && (target[0] === 'owner' || isBoard())) { S.mode = target[0]; S.formType = target[2]; }
    buildTabs();
    go(target && (target[0] === 'owner' || isBoard()) ? target[1] : (S.mode === 'board' ? 'dashboard' : 'home'));
    if (doc) openDoc(doc);
  }

  function wireLogin() {
    var start = $('#f-start'), verify = $('#f-verify'), reg = $('#f-register');
    $$('[data-auth]').forEach(function (b) { b.onclick = function () { authTab(b.getAttribute('data-auth')); }; });
    $$('[data-auth-link]').forEach(function (a) { a.onclick = function (e) { e.preventDefault(); authTab(a.getAttribute('data-auth-link')); }; });
    start.addEventListener('submit', function (e) {
      e.preventDefault();
      var em = $('#l-email').value.trim();
      if (!FC.validEmail(em)) return FC.showMsg(start, 'Please enter a valid email.', false);
      var b = start.querySelector('button'); FC.busy(b, true, 'Sending…');
      FC.call('auth.start', { email: em }).then(function (r) {
        start.hidden = true; verify.hidden = false;
        $('#code-note').textContent = r.message + ' Check ' + em + ' (and spam). Not registered yet? Use the Register tab.';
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
    reg.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = FC.formData(reg); v.agree = reg.elements.agree.checked;
      if (!v.name || !v.unit) return FC.showMsg(reg, 'Please enter your name and unit / suite.', false);
      if (!FC.validEmail(v.email)) return FC.showMsg(reg, 'Please enter a valid email.', false);
      if (!v.agree) return FC.showMsg(reg, 'Please confirm the information is accurate.', false);
      var b = reg.querySelector('button[type=submit]'); FC.busy(b, true, 'Sending…');
      FC.call('register', v).then(function (r) { if (!r.already) reg.reset(); FC.showMsg(reg, r.message || 'Registration sent.', true); })
        .catch(function (err) { FC.showMsg(reg, err.message, false); }).then(function () { FC.busy(b, false); });
    });
    $('#b-back').onclick = function () { verify.hidden = true; start.hidden = false; };
    $('#signout').onclick = function (e) { e.preventDefault(); signOut(); };
    $('#modeswitch').onclick = function () { S.mode = S.mode === 'board' ? 'owner' : 'board'; buildTabs(); go(S.mode === 'board' ? 'dashboard' : 'home'); };
  }

  /* ═════════ navigation ═════════ */
  var BOARD_TABS = [['dashboard', 'Dashboard', 'dashboard'], ['notices-requests', 'Notices & Requests', 'requests', 'openRequests'], ['delinquencies', 'Delinquencies', 'delinq'],
    ['aging', 'Aging Report', 'aging'], ['invoices', 'Invoices', 'invoice', 'myInvoiceVotes'], ['board-documents', 'Board Documents', 'docs'], ['communication', 'Communication', 'comm'],
    ['tasks', 'Tasks', 'tasks', 'myTasks'], ['admin', 'Admin', 'admin', 'pendingRegistrations']];
  var ADMIN_SUB = [['registrations', 'Registrations'], ['owners', 'Owner roster'], ['ledger', 'Unit accounts & ledger'], ['announcements', 'Announcements'], ['meetings', 'Meetings'],
    ['documents', 'All documents'], ['messages', 'Website messages'], ['board', 'Board & admins'], ['subscribers', 'Notice subscribers'], ['settings', 'Site settings'], ['activity', 'Activity log']];
  var ADMIN_VIEWS = ADMIN_SUB.map(function (x) { return x[0]; });
  function ownerTabs() {
    var t = [['home', 'Home', 'home'], ['forms', 'Online Forms', 'forms'], ['my-requests', 'My Requests', 'my']];
    if (isOwner()) t.push(['account', 'My Account', 'account'], ['my-notices', 'Notices', 'notice']);
    t.push(['calendar', 'Calendar', 'calendar']);
    if (isOwner()) t.push(['documents', 'Documents', 'docs']);
    t.push(['directory', 'Directory', 'directory'], ['profile', 'Profile', 'profile']);
    return t;
  }

  function buildTabs(counts) {
    if (counts) S.counts = counts;
    var tabs = S.mode === 'board' ? BOARD_TABS : ownerTabs();
    var active = ADMIN_VIEWS.indexOf(S.view) >= 0 && S.mode === 'board' ? 'admin' : S.view;
    $('#ptabs').innerHTML = tabs.map(function (t) {
      var n = S.counts && t[3] ? S.counts[t[3]] : 0;
      return '<button type="button" class="ptab' + (active === t[0] ? ' on' : '') + '" data-go="' + t[0] + '">' + icon(t[2]) + '<span>' + E(t[1]) + '</span>' + (n ? '<span class="n">' + n + '</span>' : '') + '</button>';
    }).join('');
    $$('#ptabs [data-go]').forEach(function (b) { b.onclick = function () { go(b.getAttribute('data-go') === 'admin' ? 'registrations' : b.getAttribute('data-go')); }; });
    var sw = $('#modeswitch');
    sw.hidden = !isBoard();
    sw.textContent = S.mode === 'board' ? 'Owner view' : 'Board portal';
    var sub = $('#subnav');
    if (S.mode === 'board' && active === 'admin') {
      sub.hidden = false;
      sub.innerHTML = ADMIN_SUB.filter(function (x) { return x[0] !== 'settings' || S.user.isAdmin; })
        .map(function (x) { return '<button type="button" data-go="' + x[0] + '"' + (S.view === x[0] ? ' class="on"' : '') + '>' + E(x[1]) + '</button>'; }).join('');
      $$('#subnav [data-go]').forEach(function (b) { b.onclick = function () { go(b.getAttribute('data-go')); }; });
    } else { sub.hidden = true; sub.innerHTML = ''; }
  }

  function go(view, arg) {
    S.view = view; buildTabs();
    pane('<p class="muted">Loading…</p>');
    var fn = (S.mode === 'board' && TABLES[view]) ? function () { return tableView(view); } : (VIEWS[view] || (TABLES[view] ? function () { return tableView(view); } : null));
    Promise.resolve(fn ? fn(arg) : null).catch(function (e) { pane('<div class="msg show err">' + E(e.message) + '</div>'); });
    window.scrollTo(0, 0);
  }

  function ensureLists() {
    return S.lists.types ? Promise.resolve() : call('admin.dashboard').then(function (d) { S.lists = d.lists; S.dataUrl = d.dataUrl; buildTabs(d.counts); });
  }

  var VIEWS = {};

  /* ═════════ shared bits ═════════ */
  function histList(h) {
    return '<ul class="timeline">' + h.slice().reverse().map(function (x) {
      return '<li><div class="when">' + E(FC.date(x.at, true)) + ' · ' + E(x.status) + (x.by ? ' · ' + E(x.by) : '') + (x.internal ? ' <span class="tag grey">Internal</span>' : '') + (x.owner ? ' <span class="tag gold">Owner</span>' : '') + '</div>' +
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
  function openFile(args) {
    FC.toast('Opening file…');
    return call(args.invoice ? 'board.invoice.file' : 'attachment.get', args.invoice ? { id: args.invoice } : { requestId: args.request, fileId: args.file })
      .then(function (r) { FC.download(r.name, r.mimeType, r.base64); }).catch(function (e) { FC.toast(e.message); });
  }
  function filesHtml(list, reqId) {
    if (!list || !list.length) return '';
    return '<div class="files">' + list.map(function (a) {
      return '<button type="button" data-file="' + E(a.id) + '" data-req="' + E(reqId) + '">📎 ' + E(a.name) + (a.adminOnly ? ' <span class="tag grey">Admins only</span>' : '') + '</button>';
    }).join('') + '</div>';
  }
  function wireFiles(root) {
    $$('[data-file]', root).forEach(function (b) { b.onclick = function () { openFile({ request: b.getAttribute('data-req'), file: b.getAttribute('data-file') }); }; });
  }
  /* file picker with drag & drop: PNG / JPG / PDF, under 10 MB each, up to 5 */
  function dropHtml(id, label) {
    return '<div class="drop" id="' + id + '" tabindex="0" role="button"><b>⤒ ' + E(label || 'Add image or PDF files here') + '</b><br><span class="small">PNG, JPG or PDF, under 10 MB each, up to 5 files.</span>' +
      '<input type="file" multiple accept=".png,.jpg,.jpeg,.pdf,image/png,image/jpeg,application/pdf" hidden></div><div class="picked" id="' + id + '-list"></div>';
  }
  function wireDrop(id) {
    var box = $('#' + id), input = box.querySelector('input'), files = [];
    function add(list) {
      Array.prototype.forEach.call(list, function (f) {
        if (!/^(image\/(png|jpe?g)|application\/pdf)$/.test(f.type)) return FC.toast(f.name + ': only PNG, JPG or PDF.');
        if (f.size > 10 * 1024 * 1024) return FC.toast(f.name + ' is over 10 MB.');
        if (files.length >= 5) return FC.toast('Up to 5 files.');
        files.push(f);
      });
      $('#' + id + '-list').innerHTML = files.map(function (f, i) { return '📎 ' + E(f.name) + ' <a href="#" class="link" data-rm="' + i + '">remove</a>'; }).join('<br>');
      $$('#' + id + '-list [data-rm]').forEach(function (a) { a.onclick = function (e) { e.preventDefault(); files.splice(+a.getAttribute('data-rm'), 1); add([]); }; });
    }
    box.onclick = function () { input.click(); };
    box.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } };
    input.onchange = function () { add(input.files); input.value = ''; };
    box.ondragover = function (e) { e.preventDefault(); box.classList.add('over'); };
    box.ondragleave = function () { box.classList.remove('over'); };
    box.ondrop = function (e) { e.preventDefault(); box.classList.remove('over'); add(e.dataTransfer.files); };
    return { read: function () { return Promise.all(files.map(function (f) { return readB64(f).then(function (b) { return { name: f.name, mimeType: f.type, base64: b }; }); })); },
      clear: function () { files = []; add([]); } };
  }
  function annHtml(list) {
    if (!list.length) return '<div class="empty">There are no current announcements.</div>';
    return '<div class="list" style="margin-top:10px">' + list.map(function (a, i) {
      return '<article class="notice" id="ann-' + E(a.id) + '"' + (i >= 4 ? ' data-ann-older hidden' : '') + ' style="margin-top:0"><div class="meta">' + (a.pinned ? '<span class="tag gold">Latest</span> ' : '') +
        '<span class="tag">' + E(a.category || 'General') + '</span> · ' + E(FC.date(a.publishedAt)) + '</div><h3 style="margin-top:6px">' + E(a.title) + '</h3><p class="body">' + E(a.body) + '</p></article>';
    }).join('') + '</div>' + (list.length > 4 ? '<button class="btn ghost small" style="margin-top:12px" data-more>Show ' + (list.length - 4) + ' older</button>' : '');
  }
  function meetingsHtml(list, short) {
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
    if (short) up = up.slice(0, 2);
    return (up.length ? '<div class="list" style="margin-top:10px">' + up.map(function (m) { return card(m); }).join('') + '</div>' : '<div class="empty">No meetings are scheduled right now.</div>') +
      (!short && past.length ? '<details style="margin-top:12px"><summary class="link" style="cursor:pointer">Past meetings &amp; minutes (' + past.length + ')</summary><div class="list" style="margin-top:10px">' + past.map(function (m) { return card(m, true); }).join('') + '</div></details>' : '');
  }
  function wireIcs(list) { $$('[data-ics]').forEach(function (b) { b.onclick = function () { FC.ics(list.filter(function (m) { return m.id === b.getAttribute('data-ics'); })[0]); }; }); }
  function statusTag(s) {
    var cls = /Approved|Resolved|Completed|Cured|Paid|Done|approved/.test(s) ? 'ok' : /Denied|Rejected|Fine|Over 90|rejected/.test(s) ? 'bad' : /Closed|Withdrawn/.test(s) ? 'grey'
      : /Received|Submitted|Open|Pending|pending|Courtesy/.test(s) ? 'gold' : 'warn';
    return '<span class="tag ' + cls + '">' + E(s) + '</span>';
  }
  function inRange(v, from, to) { var t = new Date(v).getTime(); return (!from || t >= new Date(from + 'T00:00:00').getTime()) && (!to || t <= new Date(to + 'T23:59:59').getTime()); }

  /* ═════════════════════════ OWNER PORTAL ═════════════════════════ */

  VIEWS.home = function () {
    return Promise.all([call('owner.home'), call('request.mine')]).then(function (res) {
      var d = res[0], reqs = res[1].requests, u = d.user;
      var open = reqs.filter(function (r) { return !/Resolved|Closed|Approved|Denied|Withdrawn|Completed|Notice issued/.test(r.status); });
      pane('<div class="head"><div><h2>Welcome, ' + E(u.name) + '</h2>' + (u.unit ? '<p class="muted" style="margin:4px 0 0">Unit ' + E(u.unit) + (u.company ? ' · ' + E(u.company) : '') + (u.role === 'occupant' ? ' · Tenant / occupant' : '') + '</p>' : '') + '</div>' +
        '<div class="toolbar"><button class="btn navy small" data-form="work_order">+ Work order</button>' + (isOwner() ? '<button class="btn ghost small" data-form="architectural">Architectural request</button><button class="btn ghost small" data-go2="account">My account</button>' : '') + '</div></div>' +
        '<div class="grid two" style="margin-top:0;align-items:start"><div><h3 style="color:var(--navy);margin-top:0" id="sec-announcements">Community feed</h3>' + annHtml(d.announcements || []) + '</div>' +
        '<div><h3 style="color:var(--navy);margin-top:0">Upcoming meetings</h3>' + meetingsHtml(d.meetings || [], true) +
        '<h3 style="color:var(--navy);margin-top:26px">My open requests</h3>' + (open.length ? '<div class="list" style="margin-top:10px">' + open.slice(0, 5).map(function (r) {
          return '<div class="card" style="padding:14px 16px"><div class="small">' + E(r.ticket) + ' · ' + E(r.typeLabel) + '</div><b>' + E(r.subject) + '</b> ' + statusTag(r.status) + '</div>'; }).join('') + '</div>'
          : '<div class="empty">No open requests.</div>') + '</div></div>');
      $$('[data-form]').forEach(function (b) { b.onclick = function () { S.formType = b.getAttribute('data-form'); go('forms'); }; });
      $$('[data-go2]').forEach(function (b) { b.onclick = function () { go(b.getAttribute('data-go2')); }; });
      $$('[data-more]').forEach(function (b) { b.onclick = function () { $$('[data-ann-older]').forEach(function (x) { x.hidden = false; }); b.remove(); }; });
      wireIcs(d.meetings || []);
      if (S.annId) { var t = $('#ann-' + S.annId); S.annId = null; if (t) { t.hidden = false; t.style.boxShadow = '0 0 0 3px var(--gold)'; setTimeout(function () { t.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 60); } }
    });
  };

  /* ── Online forms ── */
  var FORM_DEFS = {
    work_order: { group: 'Maintenance Request Online Forms', title: 'Service Request (work order)', intro: 'Report a building or common-area problem. You get a ticket number and every update by email.',
      fields: [['category', 'Category', 'list:requestCategories'], ['priority', 'Priority', ['Routine', 'Urgent']], ['subject', 'Summary', 'text', 1], ['description', 'Details', 'textarea', 1]], files: 'Add photos of the problem' },
    architectural: { group: 'ARC Request Online Forms', title: 'Architectural Request Form', intro: 'Ask the board before changing the exterior, signage, doors, windows, HVAC units or anything in common elements. The board reviews and votes.',
      fields: [['projectType', 'Type of project', 'text', 1, 'e.g. Entry door replacement, signage, rooftop HVAC'], ['location', 'Where on the building', 'text'], ['contractor', 'Contractor', 'text'],
        ['contractorLicense', 'Contractor license #', 'text'], ['startDate', 'Planned start', 'date'], ['endDate', 'Planned finish', 'date'], ['permitRequired', 'City permit needed?', ['Not sure', 'Yes', 'No']],
        ['description', 'Describe the work', 'textarea', 1]], files: 'Add plans, drawings, product sheets or photos' },
    violation_report: { group: 'Online Forms', title: 'Report a Violation', intro: 'Tell the board about a rules issue in the common areas. Reports go to the board; the person reported is not told who filed it.',
      fields: [['location', 'Where', 'text', 1], ['observedOn', 'When observed', 'date'], ['description', 'What happened', 'textarea', 1]], files: 'Add photos' },
    info_update: { group: 'Online Forms', title: 'Owner Information Update', intro: 'Ask the administrator to update the owner records (new phone, email, mailing address or company name).',
      fields: [['newPhone', 'New phone', 'text'], ['newEmail', 'New email', 'text'], ['newCompany', 'Company / owning entity', 'text'], ['newMailingAddress', 'Mailing address', 'text'],
        ['emergencyContact', 'After-hours emergency contact', 'text'], ['description', 'Notes', 'textarea', 1]] },
    parking: { group: 'Online Forms', title: 'Parking Permit Request', intro: 'Request a parking permit for an employee or visitor vehicle.',
      fields: [['permitType', 'Permit type', ['Employee', 'Visitor', 'Contractor', 'Overnight']], ['vehicle', 'Vehicle (make / model / color)', 'text', 1], ['plate', 'License plate', 'text', 1], ['state', 'State', 'text'],
        ['startDate', 'From', 'date'], ['endDate', 'To', 'date'], ['description', 'Notes', 'textarea', 1]] }
  };
  VIEWS.forms = function () {
    var type = S.formType; S.formType = null;
    if (type && FORM_DEFS[type]) return formView(type);
    var groups = {};
    Object.keys(FORM_DEFS).forEach(function (k) { if (k === 'architectural' && !isOwner()) return; var g = FORM_DEFS[k].group; (groups[g] = groups[g] || []).push(k); });
    pane('<div class="head"><h2>Online Forms</h2></div><div class="forms-list">' + Object.keys(groups).map(function (g) {
      return '<h3>' + E(g) + '</h3>' + groups[g].map(function (k) {
        return '<div class="card"><div><button class="flink" data-f="' + k + '">✎ ' + E(FORM_DEFS[k].title) + '</button><div class="small" style="margin-top:4px">' + E(FORM_DEFS[k].intro) + '</div></div></div>';
      }).join('');
    }).join('') + '</div>');
    $$('[data-f]').forEach(function (b) { b.onclick = function () { formView(b.getAttribute('data-f')); }; });
    return Promise.resolve();
  };

  function fieldHtml(f, prefix, value) {
    var k = f[0], type = f[2], opts = Array.isArray(type) ? type : (typeof type === 'string' && type.indexOf('list:') === 0 ? S.formLists[type.slice(5)] || [] : null);
    var id = prefix + k, v = value == null ? '' : value;
    var input = opts ? '<select id="' + id + '" name="' + k + '">' + opts.map(function (o) { return '<option' + (String(o) === String(v) ? ' selected' : '') + '>' + E(o) + '</option>'; }).join('') + '</select>'
      : type === 'textarea' ? '<textarea id="' + id + '" name="' + k + '">' + E(v) + '</textarea>'
      : '<input id="' + id + '" name="' + k + '" type="' + (type === 'date' ? 'date' : 'text') + '" value="' + E(v) + '"' + (f[4] ? ' placeholder="' + E(f[4]) + '"' : '') + '>';
    return '<label for="' + id + '">' + E(f[1]) + (f[3] ? '' : ' <span class="opt">(optional)</span>') + '</label>' + input;
  }

  function formView(type) {
    var F = FORM_DEFS[type];
    S.formLists = { requestCategories: ['Building / general maintenance', 'HVAC', 'Plumbing / water', 'Electrical / lighting', 'Parking & grounds', 'Snow & ice', 'Security & access', 'Janitorial / trash', 'Records request', 'Insurance / certificate request', 'Other'] };
    var u = S.user, fixedUnit = u.role !== 'board' && u.unit;
    pane('<div class="head"><h2>' + E(F.title) + '</h2><button class="btn ghost small" id="f-back">← All forms</button></div>' +
      (type === 'work_order' ? '<div class="card" style="border-left:4px solid var(--bad);margin-bottom:16px"><p><b style="color:var(--bad)">Emergency?</b> Call 911 first, then the building service provider. Online forms are not monitored around the clock.</p></div>' : '') +
      '<form id="nf" class="card" novalidate><p class="muted" style="margin-top:0">' + E(F.intro) + '</p>' +
      '<div class="row three"><div><label>Location (unit / suite)</label><input name="unit" value="' + E(u.unit || '') + '"' + (fixedUnit ? ' disabled' : '') + '></div>' +
      '<div><label>Your name</label><input name="name" value="' + E(u.name) + '"></div><div><label>Phone <span class="opt">(optional)</span></label><input name="phone" type="tel"></div></div>' +
      F.fields.map(function (f) { return fieldHtml(f, 'nf-'); }).join('') +
      (F.files ? dropHtml('nf-drop', F.files) : '') +
      '<div style="margin-top:18px"><button class="btn navy" type="submit">Submit</button></div><div class="msg" role="status"></div></form>');
    $('#f-back').onclick = function () { go('forms'); };
    var drop = F.files ? wireDrop('nf-drop') : null;
    $('#nf').onsubmit = function (e) {
      e.preventDefault();
      var f = e.target, b = f.querySelector('button[type=submit]'), body = { type: type, unit: f.unit.value.trim(), name: f.name.value.trim(), phone: f.phone.value.trim(), formData: {} }, missing = [];
      F.fields.forEach(function (fd) {
        var v = f.elements[fd[0]].value.trim();
        if (fd[3] && !v) missing.push(fd[1]);
        if (['category', 'priority', 'subject', 'description'].indexOf(fd[0]) >= 0) body[fd[0]] = v; else body.formData[fd[0]] = v;
      });
      if (!body.unit) missing.unshift('Location');
      if (missing.length) return FC.showMsg(f, 'Please fill in: ' + missing.join(', '), false);
      FC.busy(b, true, 'Submitting…');
      (drop ? drop.read() : Promise.resolve([])).then(function (att) { body.attachments = att; return call('request.create', body); }).then(function (r) {
        f.reset(); if (drop) drop.clear(); FC.busy(b, false);
        if (fixedUnit) f.unit.value = u.unit; f.name.value = u.name;
        FC.showMsg(f, 'Thank you. Your ' + F.title.toLowerCase() + ' is ' + r.ticket + '. A confirmation is on its way to ' + u.email + '. Follow it under My Requests.', true);
        FC.toast(r.ticket + ' submitted.');
      }).catch(function (err) { FC.showMsg(f, err.message, false); FC.busy(b, false); });
    };
  }

  /* ── My requests ── */
  VIEWS['my-requests'] = function () {
    return call('request.mine').then(function (d) {
      var rows = d.requests;
      pane('<div class="head"><h2>My Requests</h2><div class="toolbar"><select id="mr-t"><option value="">All types</option>' + d.types.map(function (t) { return '<option value="' + t.key + '">' + E(t.label) + '</option>'; }).join('') +
        '</select><button class="btn navy small" id="mr-new">+ New</button></div></div><div id="mr-list"></div><div id="mr-detail"></div>');
      function draw() {
        var t = $('#mr-t').value, list = rows.filter(function (r) { return !t || r.type === t; });
        $('#mr-list').innerHTML = list.length ? '<div class="lhead"><span>Request</span><span>Status</span><span>Dates</span><span></span></div>' + list.map(function (r) {
          return '<div class="lcard"><div><div class="num">#' + E(r.ticket) + ' · ' + E(r.typeLabel) + '</div><div class="ttl">' + E(r.subject) + '</div><div class="small">Unit ' + E(r.unit) + '</div></div>' +
            '<div>' + statusTag(r.status) + '</div><div class="dates"><b>Created:</b> ' + E(FC.date(r.createdAt)) + '<br><b>Updated:</b> ' + E(FC.date(r.lastUpdate)) + '</div>' +
            '<div><button class="btn details small" data-id="' + E(r.id) + '"> Details</button></div></div>';
        }).join('') : '<div class="empty">No requests yet. Use Online Forms to submit one.</div>';
        $$('#mr-list [data-id]').forEach(function (b) { b.onclick = function () { detail(rows.filter(function (r) { return r.id === b.getAttribute('data-id'); })[0]); }; });
      }
      function detail(r) {
        var fd = Object.keys(r.formData || {}).filter(function (k) { return r.formData[k]; });
        $('#mr-detail').innerHTML = '<div style="margin-top:22px"><div class="dhead">' + E(r.typeLabel) + ' #' + E(r.ticket) + ' (' + E(r.subject) + ')</div><div class="dbody">' +
          '<p>' + statusTag(r.status) + ' · Unit ' + E(r.unit) + ' · Submitted ' + E(FC.date(r.createdAt, true)) + '</p>' +
          (fd.length ? '<p>' + fd.map(function (k) { return '<b>' + E(k.replace(/([A-Z])/g, ' $1').replace(/^./, function (c) { return c.toUpperCase(); })) + ':</b> ' + E(r.formData[k]); }).join('<br>') + '</p>' : '') +
          '<p style="white-space:pre-wrap">' + E(r.description) + '</p>' + filesHtml(r.attachments, r.id) +
          '<form id="mr-note" style="margin-top:16px"><label>Add a note or files for the board</label><textarea name="note" style="min-height:80px"></textarea>' + dropHtml('mr-drop', 'Add image or PDF files') +
          '<div style="margin-top:12px"><button class="btn navy small" type="submit">Send note</button></div><div class="msg"></div></form>' +
          '<h4 style="color:var(--navy)">History</h4>' + histList(r.history) + '</div></div>';
        wireFiles($('#mr-detail'));
        var drop = wireDrop('mr-drop');
        $('#mr-note').onsubmit = function (e) {
          e.preventDefault(); var f = e.target, b = f.querySelector('button');
          FC.busy(b, true, 'Sending…');
          drop.read().then(function (att) { return call('request.comment', { id: r.id, note: f.note.value.trim(), attachments: att }); }).then(function (x) {
            rows = rows.map(function (y) { return y.id === r.id ? x.request : y; }); detail(x.request); FC.toast('Note sent to the board.');
          }).catch(function (err) { FC.showMsg(f, err.message, false); FC.busy(b, false); });
        };
        $('#mr-detail').scrollIntoView({ behavior: 'smooth' });
      }
      $('#mr-t').onchange = draw; $('#mr-new').onclick = function () { go('forms'); };
      draw();
    });
  };

  /* ── My account ── */
  VIEWS.account = function () {
    return call('owner.account').then(function (d) {
      var a = d.account, b = a.buckets;
      pane('<div class="head"><h2>My Account</h2><span class="muted">Unit ' + E(d.unit) + '</span></div>' +
        '<div class="card balance-card"><div><div class="small">Current balance</div><div class="big">' + money(a.balance) + '</div>' + (a.prepaid > 0 ? '<div class="small">Prepaid credit ' + money(a.prepaid) + '</div>' : '') + '</div>' +
        '<div class="tablewrap" style="flex:1;min-width:280px"><table class="data"><thead><tr><th class="money">Current</th><th class="money">31–60 days</th><th class="money">61–90 days</th><th class="money">Over 90</th></tr></thead><tbody><tr>' +
        [b.current, b.d30, b.d60, b.d90].map(function (x) { return '<td class="money">' + money(x) + '</td>'; }).join('') + '</tr></tbody></table></div></div>' +
        '<div class="card" style="margin-top:16px"><h3>How to pay</h3><p style="white-space:pre-wrap">' + E(d.paymentInstructions) + '</p><p class="small">Online payments are not taken on this website.</p></div>' +
        '<h3 style="color:var(--navy);margin-top:26px">Balance &amp; payment history</h3>' +
        (d.lines.length ? '<div class="tablewrap"><table class="data"><thead><tr><th>Date</th><th>Description</th><th>Type</th><th class="money">Charge</th><th class="money">Payment / credit</th><th class="money">Balance</th></tr></thead><tbody>' +
          d.lines.map(function (l) { return '<tr><td>' + E(day(l.date)) + '</td><td>' + E(l.description) + (l.ref ? ' <span class="small">(' + E(l.ref) + ')</span>' : '') + '</td><td>' + E(l.type) + '</td><td class="money">' + (l.credit ? '' : money(l.amount)) +
            '</td><td class="money">' + (l.credit ? money(l.amount) : '') + '</td><td class="money">' + money(l.balance) + '</td></tr>'; }).join('') + '</tbody></table></div>'
          : '<div class="empty">No charges or payments are recorded for your unit yet.</div>'));
    });
  };

  /* ── My notices ── */
  VIEWS['my-notices'] = function () {
    return call('owner.notices').then(function (d) {
      pane('<div class="head"><h2>Notices for my unit</h2></div>' + (d.rows.length ? d.rows.map(function (n) {
        return '<div class="card" style="margin-top:12px"><div class="small">#' + E(n.number) + ' · Unit ' + E(n.unit) + ' · ' + E(FC.date(n.createdAt)) + '</div><h3 style="margin:4px 0">' + E(n.title) + ' ' + statusTag(n.status) + '</h3>' +
          (n.rule ? '<div class="small">Reference: ' + E(n.rule) + '</div>' : '') + '<p style="white-space:pre-wrap;color:var(--ink)">' + E(n.description) + '</p>' + (n.cureBy ? '<p><b>Please resolve by ' + E(day(n.cureBy)) + '</b></p>' : '') +
          histList(n.history) + '<form data-respond="' + E(n.id) + '"><label>Respond to the board</label><textarea name="note" style="min-height:70px"></textarea><div style="margin-top:10px"><button class="btn navy small">Send response</button></div><div class="msg"></div></form></div>';
      }).join('') : '<div class="empty">There are no notices for your unit.</div>'));
      $$('[data-respond]').forEach(function (f) {
        f.onsubmit = function (e) {
          e.preventDefault(); var b = f.querySelector('button'); FC.busy(b, true, 'Sending…');
          call('owner.notice.respond', { id: f.getAttribute('data-respond'), note: f.note.value.trim() }).then(function () { FC.toast('Response sent.'); go('my-notices'); })
            .catch(function (err) { FC.showMsg(f, err.message, false); FC.busy(b, false); });
        };
      });
    });
  };

  VIEWS.calendar = function () {
    return call('owner.home').then(function (d) { pane('<div class="head"><h2>Calendar</h2></div>' + meetingsHtml(d.meetings || [])); wireIcs(d.meetings || []); });
  };

  VIEWS.documents = function () {
    return call('owner.home').then(function (d) {
      var docs = d.documents;
      pane('<div class="head"><h2>Document Library</h2></div>' + (docs.length ? '<div class="list">' + docs.map(function (x) {
        return '<div class="card doc"><div class="ic">📄</div><div class="grow"><h4>' + E(x.title) + '</h4><div class="small">' + E(x.category) + (x.effectiveDate ? ' · Effective ' + E(x.effectiveDate) : '') +
          (x.visibility === 'board' ? ' · <span class="tag grey">Board only</span>' : '') + '</div>' + (x.description ? '<p style="margin:6px 0 0">' + E(x.description) + '</p>' : '') +
          '</div><div>' + ((x.hasFile || x.hasUrl) ? '<button class="btn ghost small" data-doc="' + E(x.id) + '">Open</button>' : '<span class="small">Not attached yet</span>') + '</div></div>';
      }).join('') + '</div>' : '<div class="empty">No documents have been posted yet.</div>'));
      $$('[data-doc]').forEach(function (b) { b.onclick = function () { openDoc(b.getAttribute('data-doc')); }; });
    });
  };

  VIEWS.directory = function () {
    return call('owner.directory').then(function (d) {
      pane('<div class="head"><h2>Owner Directory</h2><button class="btn ghost small" data-go2="profile">My listing</button></div><p class="muted" style="margin-top:-8px">Only owners who opt in are listed. Turn your listing on or off under Profile.</p>' +
        (d.rows.length ? '<div class="tablewrap"><table class="data"><thead><tr><th>Unit</th><th>Name</th><th>Company</th><th>Phone</th><th>Email</th></tr></thead><tbody>' +
          d.rows.map(function (o) { return '<tr><td>' + E(o.unit) + '</td><td>' + E(o.name) + '</td><td>' + E(o.company) + '</td><td>' + (o.phone ? '<a class="link" href="tel:' + E(o.phone) + '">' + E(o.phone) + '</a>' : '') + '</td><td><a class="link" href="mailto:' + E(o.email) + '">' + E(o.email) + '</a></td></tr>'; }).join('') +
          '</tbody></table></div>' : '<div class="empty">No one has joined the directory yet.</div>'));
      $$('[data-go2]').forEach(function (b) { b.onclick = function () { go(b.getAttribute('data-go2')); }; });
    });
  };

  VIEWS.profile = function () {
    return call('owner.profile').then(function (d) {
      var p = d.profile;
      pane('<div class="head"><h2>Profile &amp; notifications</h2></div><form id="pf" class="card">' +
        '<p><b>' + E(p.name) + '</b> · ' + E(p.email) + (p.unit ? ' · Unit ' + E(p.unit) + ' · ' + E(p.relationship) : '') + '</p>' +
        '<div class="row"><div><label>Phone</label><input name="phone" value="' + E(p.phone) + '"></div><div><label>Company / owning entity</label><input name="company" value="' + E(p.company) + '"></div></div>' +
        '<label>Mailing address</label><input name="mailingAddress" value="' + E(p.mailingAddress) + '">' +
        '<label style="display:flex;gap:8px;align-items:center;font-weight:400;margin-top:16px"><input type="checkbox" name="directoryOptIn" style="width:auto"' + (p.directoryOptIn ? ' checked' : '') + '> List me in the owner directory (name, company, phone, email)</label>' +
        '<label style="display:flex;gap:8px;align-items:center;font-weight:400"><input type="checkbox" name="notices" style="width:auto"' + (p.notices ? ' checked' : '') + '> Email me association announcements and notices</label>' +
        '<p class="small">To change your name, email or unit, use Online Forms → Owner Information Update.</p>' +
        '<div style="margin-top:14px"><button class="btn navy" type="submit">Save</button></div><div class="msg"></div></form>');
      $('#pf').onsubmit = function (e) {
        e.preventDefault(); var f = e.target, b = f.querySelector('button'); FC.busy(b, true, 'Saving…');
        call('owner.profile', { update: { phone: f.phone.value.trim(), company: f.company.value.trim(), mailingAddress: f.mailingAddress.value.trim(), directoryOptIn: f.directoryOptIn.checked, notices: f.notices.checked } })
          .then(function () { FC.showMsg(f, 'Saved.', true); }).catch(function (err) { FC.showMsg(f, err.message, false); }).then(function () { FC.busy(b, false); });
      };
    });
  };

  /* ═════════════════════════ BOARD PORTAL ═════════════════════════ */

  VIEWS.dashboard = function () {
    return call('admin.dashboard').then(function (d) {
      S.lists = d.lists; S.dataUrl = d.dataUrl; buildTabs(d.counts);
      var c = d.counts;
      var tile = function (v, l, to, alert) { return '<button class="stat' + (alert ? ' alert' : '') + '" data-go2="' + to + '"><div class="v">' + v + '</div><div class="l">' + l + '</div></button>'; };
      var nm = d.nextMeeting;
      pane('<div class="head"><h2>Board Portal Dashboard</h2>' + (d.dataUrl ? '<a class="btn ghost small" target="_blank" rel="noopener" href="' + E(d.dataUrl) + '">Data spreadsheet ↗</a>' : '') + '</div>' +
        '<div class="grid five" style="margin-top:0">' +
        tile(c.workOrders, 'Open work orders' + (c.urgentOpen ? ' · ' + c.urgentOpen + ' urgent' : ''), 'notices-requests:work_order', c.urgentOpen) +
        tile(c.architectural, 'Architectural requests pending', 'notices-requests:architectural') +
        tile(c.openNotices, 'Open violation notices', 'notices-requests:notices') +
        tile(c.delinquentUnits, 'Delinquent units · ' + money(c.delinquentTotal), 'delinquencies', c.delinquentUnits) +
        tile(c.invoicesPending, 'Invoices to approve · ' + money(c.invoicesPendingTotal) + (c.myInvoiceVotes ? ' · ' + c.myInvoiceVotes + ' need your vote' : ''), 'invoices', c.myInvoiceVotes) +
        tile(c.openTasks, 'Open tasks · ' + c.myTasks + ' mine' + (c.overdueTasks ? ' · ' + c.overdueTasks + ' overdue' : ''), 'tasks', c.overdueTasks) +
        tile(c.pendingRegistrations, 'Registrations to approve', 'registrations', c.pendingRegistrations) +
        tile(c.newMessages, 'New website messages', 'messages', c.newMessages) +
        tile(c.otherForms, 'Other forms (violation reports, updates, parking)', 'notices-requests:other') +
        tile(c.owners, 'People with portal access', 'owners') + '</div>' +
        '<div class="grid two" style="align-items:start"><div><h3 style="color:var(--navy)">Recent open requests</h3>' + (d.recentRequests.length ? d.recentRequests.map(function (r) {
          return '<div class="card" style="padding:12px 16px;margin-top:8px;cursor:pointer" data-req="' + E(r.id) + '" data-type="' + E(r.type) + '"><div class="small">#' + E(r.ticket) + ' · ' + E(r.typeLabel) + ' · Unit ' + E(r.unit) + '</div><b>' + E(r.subject) + '</b> ' + statusTag(r.status) + (r.priority === 'Urgent' ? ' <span class="tag bad">Urgent</span>' : '') + '</div>';
        }).join('') : '<div class="empty">Nothing open.</div>') + '</div>' +
        '<div><h3 style="color:var(--navy)">Next meeting</h3>' + (nm ? '<div class="card"><b>' + E(nm.title) + '</b><div class="small">' + E(FC.date(nm.startsAt, true)) + ' ET' + (nm.location ? ' · ' + E(nm.location) : '') + '</div></div>' : '<div class="empty">None scheduled.</div>') +
        '<h3 style="color:var(--navy);margin-top:22px">My tasks</h3>' + (d.myTasks.length ? d.myTasks.map(function (t) { return '<div class="card" style="padding:12px 16px;margin-top:8px"><b>' + E(t.title) + '</b> ' + statusTag(t.status) + (t.dueDate ? '<div class="small">Due ' + E(day(t.dueDate)) + '</div>' : '') + '</div>'; }).join('') : '<div class="empty">No tasks assigned to you.</div>') + '</div></div>');
      $$('[data-go2]').forEach(function (b) { b.onclick = function () { var p = b.getAttribute('data-go2').split(':'); if (p[1]) S.sub.nr = p[1]; go(p[0]); }; });
      $$('[data-req]').forEach(function (el) { el.onclick = function () { S.sub.nr = el.getAttribute('data-type') === 'architectural' ? 'architectural' : el.getAttribute('data-type') === 'work_order' ? 'work_order' : 'other'; S.openReq = el.getAttribute('data-req'); go('notices-requests'); }; });
    });
  };

  /* ── Notices & Requests ── */
  var NR_TABS = [['notices', 'Violation Notices'], ['work_order', 'Work Orders'], ['architectural', 'Architectural Requests'], ['other', 'Other Forms']];
  VIEWS['notices-requests'] = function () {
    var tab = S.sub.nr || 'notices';
    return ensureLists().then(function () {
      pane('<div class="chips" id="nr-tabs">' + NR_TABS.map(function (t) { return '<button type="button" data-nr="' + t[0] + '"' + (t[0] === tab ? ' class="on"' : '') + '>' + t[1] + '</button>'; }).join('') + '</div><div id="nr-body"><p class="muted">Loading…</p></div>');
      $$('[data-nr]').forEach(function (b) { b.onclick = function () { S.sub.nr = b.getAttribute('data-nr'); go('notices-requests'); }; });
      return tab === 'notices' ? noticesList() : requestsList(tab);
    });
  };

  function filterBar(id, statuses, extra) {
    return '<form class="filters2" id="' + id + '"><select name="status"><option value="">Any Status</option><option value="__open">Open items</option>' + statuses.map(function (s) { return '<option>' + E(s) + '</option>'; }).join('') + '</select>' +
      '<input name="who" placeholder="Search by Name/Email"><input name="unit" placeholder="Search by Unit"><input name="from" type="date" title="From date"><input name="to" type="date" title="To date"><input name="num" placeholder="' + E(extra || 'Number') + '#" style="min-width:110px">' +
      '<button class="btn green small" type="submit">Filter</button><button class="btn ghost small" type="reset">Clear Filters</button></form>';
  }
  function applyFilter(f, r, closedRe) {
    var v = FC.formData(f);
    if (v.status === '__open' && closedRe.test(r.status)) return false;
    if (v.status && v.status !== '__open' && r.status !== v.status) return false;
    if (v.who && (String(r.name || r.ownerName) + ' ' + String(r.email || r.ownerEmail)).toLowerCase().indexOf(v.who.toLowerCase()) < 0) return false;
    if (v.unit && String(r.unit).toLowerCase().indexOf(v.unit.toLowerCase()) < 0) return false;
    if (v.num && String(r.ticket || r.number).toLowerCase().indexOf(v.num.toLowerCase()) < 0) return false;
    return inRange(r.createdAt, v.from, v.to);
  }

  function requestsList(tab) {
    return call('admin.list', { table: 'requests' }).then(function (d) {
      var all = d.rows.filter(function (r) { return tab === 'other' ? ['work_order', 'architectural'].indexOf(r.type) < 0 : r.type === tab; });
      var statuses = []; all.concat([]).forEach(function () {});
      (S.lists.types || []).forEach(function (t) { if (tab === 'other' ? ['work_order', 'architectural'].indexOf(t.key) < 0 : t.key === tab) t.statuses.forEach(function (s) { if (statuses.indexOf(s) < 0) statuses.push(s); }); });
      var label = tab === 'work_order' ? 'Work Order' : tab === 'architectural' ? 'ARC Request' : 'Request';
      $('#nr-body').innerHTML = filterBar('nr-f', statuses, 'WO') + '<div class="toolbar" style="margin-bottom:10px"><button class="btn ghost small" id="nr-csv">Export CSV</button>' +
        (tab === 'work_order' ? '<button class="btn navy small" id="nr-new">+ New work order</button>' : '') + '</div><div id="nr-list"></div><div id="nr-detail"></div>';
      var f = $('#nr-f'); f.status.value = '__open';
      function draw() {
        var rows = all.filter(function (r) { return applyFilter(f, r, /Resolved|Closed|Approved|Denied|Withdrawn|Completed|Notice issued/); });
        $('#nr-list').innerHTML = (rows.length ? '<div class="lhead"><span>' + label + '</span><span>Status</span><span>Dates</span><span>Mgmt</span></div>' + rows.map(function (r) {
          return '<div class="lcard"><div><div class="num">#' + E(r.ticket) + (tab === 'other' ? ' · ' + E(r.typeLabel) : '') + '</div><div class="ttl">' + E(r.subject) + (tab === 'work_order' ? '<br>' + E(r.category) : '') + '</div>' +
            '<div class="who"><a href="mailto:' + E(r.email) + '">' + E(r.name) + '</a><br>Unit ' + E(r.unit) + '</div></div>' +
            '<div>' + statusTag(r.status) + (r.priority === 'Urgent' ? '<br><span class="tag bad" style="margin-top:6px">Urgent</span>' : '') + (r.type === 'architectural' && r.votes.length ? '<div class="small" style="margin-top:6px">Votes: ' + r.tally.approve + ' approve · ' + r.tally.deny + ' deny</div>' : '') + '</div>' +
            '<div class="dates"><b>Created:</b> ' + E(FC.date(r.createdAt)) + '<br><b>Modified:</b> ' + E(FC.date(r.lastUpdate)) + (r.dueDate ? '<br><b>Due Date:</b> ' + E(day(r.dueDate)) : '') + '</div>' +
            '<div><button class="btn details small" data-id="' + E(r.id) + '"> Details</button></div></div>';
        }).join('') : '<div class="empty">No matching items.</div>') + '<div class="found">' + rows.length + ' found.</div>';
        $$('#nr-list [data-id]').forEach(function (b) { b.onclick = function () { requestDetail(all.filter(function (r) { return r.id === b.getAttribute('data-id'); })[0], function (u) { all = all.map(function (x) { return x.id === u.id ? u : x; }); draw(); }); }; });
      }
      f.onsubmit = function (e) { e.preventDefault(); draw(); };
      f.onreset = function () { setTimeout(draw, 0); };
      $('#nr-csv').onclick = function () { csv(tab + '.csv', all, ['ticket', 'type', 'createdAt', 'unit', 'name', 'email', 'phone', 'category', 'priority', 'subject', 'status', 'assignedTo', 'vendor', 'dueDate', 'lastUpdate', 'description']); };
      if ($('#nr-new')) $('#nr-new').onclick = function () { S.mode = 'owner'; S.formType = 'work_order'; buildTabs(); go('forms'); };
      draw();
      if (S.openReq) { var r0 = all.filter(function (r) { return r.id === S.openReq; })[0]; S.openReq = null; if (r0) requestDetail(r0, function () { go('notices-requests'); }); }
    });
  }

  function requestDetail(r, onUpdate) {
    var box = $('#nr-detail'), dtab = S.sub.dtab || 'details';
    var label = r.type === 'architectural' ? 'ARC Request' : r.type === 'work_order' ? 'Work Order' : r.typeLabel;
    var fd = Object.keys(r.formData || {}).filter(function (k) { return r.formData[k]; });
    var head = '<div style="margin-top:24px" id="rq-top"><div class="dhead">' + E(label) + ' #' + E(r.ticket) + ' (' + E(r.subject) + ')</div><div class="dtabs">' +
      [['details', 'Details'], ['status', 'Set Title &amp; Status']].concat(r.type === 'architectural' ? [['vote', 'Board Voting']] : []).map(function (t) { return '<button type="button" data-dt="' + t[0] + '"' + (t[0] === dtab ? ' class="on"' : '') + '>' + t[1] + '</button>'; }).join('') + '</div><div class="dbody">';
    var body;
    if (dtab === 'status') {
      body = '<form id="rq-st"><div class="row three"><div><label>Status</label><select name="status">' + r.statuses.map(function (s) { return '<option' + (s === r.status ? ' selected' : '') + '>' + E(s) + '</option>'; }).join('') + '</select></div>' +
        '<div><label>Priority</label><select name="priority"><option' + (r.priority === 'Routine' ? ' selected' : '') + '>Routine</option><option' + (r.priority === 'Urgent' ? ' selected' : '') + '>Urgent</option></select></div>' +
        '<div><label>Due date</label><input type="date" name="dueDate" value="' + E(r.dueDate || '') + '"></div></div>' +
        '<div class="row"><div><label>Vendor</label><input name="vendor" value="' + E(r.vendor || '') + '"></div><div><label>Assigned to</label><input name="assignedTo" value="' + E(r.assignedTo || '') + '"></div></div>' +
        '<label>Message to the owner <span class="opt">(optional)</span></label><textarea name="note" style="min-height:80px"></textarea>' +
        '<label style="display:flex;gap:8px;align-items:center;font-weight:400"><input type="checkbox" name="notify" checked style="width:auto"> Email the owner about this change</label>' +
        '<div style="margin-top:14px"><button class="btn navy" type="submit">Save</button></div><div class="msg"></div></form>';
    } else if (dtab === 'vote') {
      body = '<p>Status: ' + statusTag(r.status) + (r.status !== 'Board voting' ? ' <button class="pill-btn" id="rq-startvote" style="margin-left:8px">Start voting</button>' : '') + '</p>' +
        '<p><b>Tally:</b> ' + r.tally.approve + ' approve · ' + r.tally.deny + ' deny · ' + r.tally.abstain + ' abstain</p>' +
        '<div class="tablewrap"><table class="data"><thead><tr><th>Board member</th><th>Vote</th><th>Comment</th><th>When</th></tr></thead><tbody>' +
        (r.votes.length ? r.votes.map(function (v) { return '<tr><td>' + E(v.name || v.email) + '</td><td>' + statusTag(v.vote === 'approve' ? 'Approved' : v.vote === 'deny' ? 'Denied' : 'Closed').replace(/>[^<]+</, '>' + E(v.vote) + '<') + '</td><td>' + E(v.comment) + '</td><td class="small">' + E(FC.date(v.at, true)) + '</td></tr>'; }).join('') : '<tr><td colspan="4" class="muted">No votes yet.</td></tr>') +
        '</tbody></table></div><form id="rq-vote" style="margin-top:14px"><label>Your vote</label><div class="vote">' + ['approve', 'deny', 'abstain'].map(function (v) { return '<button type="button" data-v="' + v + '"' + (r.myVote === v ? ' class="on"' : '') + '>' + v[0].toUpperCase() + v.slice(1) + '</button>'; }).join('') + '</div>' +
        '<label>Comment <span class="opt">(optional, board only)</span></label><input name="comment"><div class="msg"></div></form>' +
        '<p class="small">When voting is done, record the decision under Set Title &amp; Status (Approved, Approved with conditions or Denied). The owner sees only the decision.</p>';
    } else {
      body = '<p><a class="link" href="mailto:' + E(r.email) + '">' + E(r.name) + '</a> (' + E(r.email) + ')' + (r.phone ? ' · ' + E(r.phone) : '') + '<br>Unit ' + E(r.unit) + '<br><b>Created:</b> ' + E(FC.date(r.createdAt, true)) +
        '<br><b>Status:</b> ' + statusTag(r.status) + (r.vendor ? '<br><b>Vendor:</b> ' + E(r.vendor) : '') + (r.dueDate ? '<br><b>Due:</b> ' + E(day(r.dueDate)) : '') + '</p>' +
        (fd.length ? '<p>' + fd.map(function (k) { return '<b>' + E(k.replace(/([A-Z])/g, ' $1').replace(/^./, function (c) { return c.toUpperCase(); })) + ':</b> ' + E(r.formData[k]); }).join('<br>') + '</p>' : '') +
        '<div class="card" style="box-shadow:none;background:var(--bg);white-space:pre-wrap">' + E(r.description) + '</div>' + filesHtml(r.attachments, r.id) +
        '<div class="toolbar" style="margin-top:16px"><button class="pill-btn" id="rq-addnote">Add note / image / document</button>' + (r.type === 'architectural' ? '<button class="pill-btn" id="rq-govote">Start voting</button>' : '') +
        (r.type === 'violation_report' ? '<button class="pill-btn" id="rq-notice">Issue violation notice</button>' : '') + '</div>' +
        '<form id="rq-note" hidden style="margin-top:12px"><label>Note</label><textarea name="note" style="min-height:80px"></textarea>' + dropHtml('rq-drop', 'Add image or document') +
        '<label style="display:flex;gap:8px;align-items:center;font-weight:400"><input type="checkbox" name="internal" style="width:auto"> Display for admins only (the owner does not see it)</label>' +
        '<div style="margin-top:10px"><button class="btn navy small" type="submit">Add</button></div><div class="msg"></div></form>' +
        r.history.slice().reverse().map(function (h) {
          return '<div class="entry' + (h.status && /changed|Status/.test(h.note || '') ? ' status' : '') + '"><div class="ar">→</div><div><div class="et">' + E(h.internal ? 'Note (display for admins only)' : h.owner ? 'Owner note' : h.note && h.note.indexOf('Attached:') >= 0 ? 'Attachment' : 'Update · ' + h.status) + '</div>' +
            '<div class="em">' + E(FC.date(h.at, true)) + ' by ' + E(h.by) + '</div>' + (h.note ? '<div style="white-space:pre-wrap;margin-top:6px">' + E(h.note) + '</div>' : '') + '</div></div>';
        }).join('');
    }
    box.innerHTML = head + body + '</div></div>';
    $$('[data-dt]', box).forEach(function (b) { b.onclick = function () { S.sub.dtab = b.getAttribute('data-dt'); requestDetail(r, onUpdate); }; });
    wireFiles(box);
    function saved(x, msg, stay) { FC.toast(msg); onUpdate(x.request); S.sub.dtab = stay || dtab; requestDetail(x.request, onUpdate); }
    if (dtab === 'status') $('#rq-st').onsubmit = function (e) {
      e.preventDefault(); var f = e.target, b = f.querySelector('button'); FC.busy(b, true, 'Saving…');
      call('admin.request.update', { id: r.id, status: f.status.value, priority: f.priority.value, dueDate: f.dueDate.value, vendor: f.vendor.value, assignedTo: f.assignedTo.value, note: f.note.value, notify: f.notify.checked })
        .then(function (x) { saved(x, 'Request ' + r.ticket + ' updated.', 'details'); }).catch(function (err) { FC.showMsg(f, err.message, false); FC.busy(b, false); });
    };
    if (dtab === 'vote') {
      $$('#rq-vote [data-v]').forEach(function (b) { b.onclick = function () {
        call('admin.request.vote', { id: r.id, vote: b.getAttribute('data-v'), comment: $('#rq-vote').comment.value }).then(function (x) { saved(x, 'Vote recorded.'); }).catch(function (err) { FC.showMsg($('#rq-vote'), err.message, false); });
      }; });
      if ($('#rq-startvote')) $('#rq-startvote').onclick = function () { call('admin.request.update', { id: r.id, status: 'Board voting', note: 'The board is reviewing and voting on this request.' }).then(function (x) { saved(x, 'Voting started.', 'vote'); }); };
    }
    if (dtab === 'details') {
      var drop = wireDrop('rq-drop');
      $('#rq-addnote').onclick = function () { $('#rq-note').hidden = !$('#rq-note').hidden; };
      if ($('#rq-govote')) $('#rq-govote').onclick = function () { S.sub.dtab = 'vote'; requestDetail(r, onUpdate); };
      if ($('#rq-notice')) $('#rq-notice').onclick = function () { noticeDrawer({ unit: r.unit, title: 'Rules violation', description: r.description + (r.formData.location ? '\nLocation: ' + r.formData.location : '') }, r.id); };
      $('#rq-note').onsubmit = function (e) {
        e.preventDefault(); var f = e.target, b = f.querySelector('button'); FC.busy(b, true, 'Adding…');
        drop.read().then(function (att) { return call('admin.request.update', { id: r.id, note: f.note.value, internal: f.internal.checked, attachments: att, notify: !f.internal.checked }); })
          .then(function (x) { saved(x, 'Added.'); }).catch(function (err) { FC.showMsg(f, err.message, false); FC.busy(b, false); });
      };
    }
    S.sub.dtab = null;
    $('#rq-top').scrollIntoView({ behavior: 'smooth' });
  }

  function noticesList() {
    return call('board.notices').then(function (d) {
      S.noticeData = d;
      $('#nr-body').innerHTML = filterBar('nt-f', d.statuses, 'Notice') + '<div class="toolbar" style="margin-bottom:10px"><button class="btn navy small" id="nt-new">+ New violation notice</button><button class="btn ghost small" id="nt-csv">Export CSV</button></div><div id="nt-list"></div>';
      var f = $('#nt-f');
      function draw() {
        var rows = d.rows.filter(function (n) { return applyFilter(f, n, /Cured|Closed/); });
        $('#nt-list').innerHTML = (rows.length ? '<div class="lhead"><span>Notice</span><span>Status</span><span>Dates</span><span>Mgmt</span></div>' + rows.map(function (n) {
          return '<div class="lcard"><div><div class="num">#' + E(n.number) + '</div><div class="ttl">' + E(n.rule ? n.rule + ' — ' : '') + E(n.title) + '</div><div class="who"><a href="mailto:' + E(n.ownerEmail) + '">' + E(n.ownerName || 'Owner') + '</a><br>Unit ' + E(n.unit) + '</div></div>' +
            '<div>' + statusTag(n.status) + '</div><div class="dates"><b>Created:</b> ' + E(FC.date(n.createdAt)) + '<br><b>Modified:</b> ' + E(FC.date(n.modifiedAt)) + (n.cureBy ? '<br><b>Cure by:</b> ' + E(day(n.cureBy)) : '') + '</div>' +
            '<div><button class="btn details small" data-id="' + E(n.id) + '"> Details</button></div></div>';
        }).join('') : '<div class="empty">No matching notices.</div>') + '<div class="found">' + rows.length + ' found.</div>';
        $$('#nt-list [data-id]').forEach(function (b) { b.onclick = function () { noticeDrawer(d.rows.filter(function (n) { return n.id === b.getAttribute('data-id'); })[0]); }; });
      }
      f.onsubmit = function (e) { e.preventDefault(); draw(); }; f.onreset = function () { setTimeout(draw, 0); };
      $('#nt-new').onclick = function () { noticeDrawer({}); };
      $('#nt-csv').onclick = function () { csv('violation-notices.csv', d.rows, ['number', 'unit', 'ownerName', 'ownerEmail', 'rule', 'title', 'status', 'createdAt', 'modifiedAt', 'cureBy', 'description']); };
      draw();
    });
  }

  function noticeDrawer(n, fromRequest) {
    var d = S.noticeData || { statuses: S.lists.noticeStatuses, owners: [] };
    var isNew = !n.id;
    var go_ = function () { (d.owners.length ? Promise.resolve(d) : call('board.notices').then(function (x) { S.noticeData = d = x; return x; })).then(render); };
    function render() {
      $('#drawer-panel').innerHTML = '<div class="head"><h3 style="margin:0">' + (isNew ? 'New violation notice' : 'Notice #' + E(n.number)) + '</h3><button class="btn ghost small" data-close>Close</button></div><form id="nt">' +
        (isNew ? '<label>Unit</label><select name="unit">' + d.owners.filter(function (o) { return !/tenant|occupant/i.test(o.relationship); }).map(function (o) { return '<option value="' + E(o.unit) + '"' + (String(o.unit) === String(n.unit) ? ' selected' : '') + '>Unit ' + E(o.unit) + ' — ' + E(o.name) + (o.company ? ' (' + E(o.company) + ')' : '') + '</option>'; }).join('') + '</select>'
          : '<p>Unit ' + E(n.unit) + ' · ' + E(n.ownerName) + ' &lt;' + E(n.ownerEmail) + '&gt;</p>') +
        '<label>Rule / reference</label><input name="rule" value="' + E(n.rule || '') + '" placeholder="e.g. Rules & Regulations §3.21">' +
        '<label>Title</label><input name="title" value="' + E(n.title || '') + '">' +
        '<label>Description</label><textarea name="description">' + E(n.description || '') + '</textarea>' +
        '<div class="row"><div><label>Status</label><select name="status">' + d.statuses.map(function (s) { return '<option' + (s === (n.status || 'Courtesy notice sent') ? ' selected' : '') + '>' + E(s) + '</option>'; }).join('') + '</select></div>' +
        '<div><label>Resolve by</label><input type="date" name="cureBy" value="' + E(n.cureBy || '') + '"></div></div>' +
        '<label>' + (isNew ? 'Note' : 'Add a note') + ' <span class="opt">(optional)</span></label><textarea name="note" style="min-height:70px"></textarea>' +
        (!isNew ? '<label style="display:flex;gap:8px;align-items:center;font-weight:400"><input type="checkbox" name="internal" style="width:auto"> Internal note (owner does not see it)</label>' : '') +
        '<label style="display:flex;gap:8px;align-items:center;font-weight:400"><input type="checkbox" name="notify" style="width:auto"' + (isNew ? ' checked' : '') + '> Email this notice to the unit owner</label>' +
        '<div style="margin-top:14px"><button class="btn navy" type="submit">' + (isNew ? 'Create notice' : 'Save') + '</button></div><div class="msg"></div></form>' +
        (!isNew ? '<h4 style="color:var(--navy)">History</h4>' + histList(n.history) : '');
      openDrawer();
      $('#nt').onsubmit = function (e) {
        e.preventDefault(); var f = e.target, b = f.querySelector('button[type=submit]'); FC.busy(b, true, 'Saving…');
        var rec = { id: n.id, rule: f.rule.value, title: f.title.value, description: f.description.value, status: f.status.value, cureBy: f.cureBy.value };
        if (isNew) rec.unit = f.unit.value;
        call('board.notice.save', { record: rec, note: f.note.value, internal: f.internal && f.internal.checked, notify: f.notify.checked, fromRequest: fromRequest })
          .then(function (x) { closeDrawer(); FC.toast('Notice ' + x.notice.number + ' saved' + (f.notify.checked ? ' and emailed.' : '.')); S.sub.nr = 'notices'; go('notices-requests'); })
          .catch(function (err) { FC.showMsg(f, err.message, false); FC.busy(b, false); });
      };
    }
    go_();
  }

  /* ── Delinquencies & aging & ledger ── */
  VIEWS.delinquencies = function () {
    return call('board.delinquencies').then(function (d) {
      pane('<div class="head"><h2>Delinquencies</h2><button class="btn ghost small" data-go2="ledger">Unit accounts &amp; ledger</button></div>' +
        '<form class="filters2" id="dq-f"><input name="who" placeholder="Search by Name/Email/Unit"><button class="btn green small" type="submit">Filter</button><button class="btn ghost small" type="reset">Clear Filters</button></form>' +
        '<div id="dq-list"></div><div class="toolbar" style="margin-top:16px"><button class="btn navy small" id="dq-csv">EXPORT CSV (Excel)</button></div>' +
        '<p class="small">Units whose oldest unpaid charge is more than ' + d.days + ' days old. Payments are applied to the oldest charges first. Change the number of days in Site settings.</p>');
      var f = $('#dq-f');
      function draw() {
        var q = f.who.value.toLowerCase();
        var rows = d.rows.filter(function (r) { return !q || (r.name + ' ' + r.email + ' ' + r.unit + ' ' + r.company).toLowerCase().indexOf(q) >= 0; });
        $('#dq-list').innerHTML = rows.length ? '<div class="tablewrap"><table class="data"><thead><tr><th>Name / Unit</th><th>Account #</th><th>Status</th><th>Oldest unpaid</th><th class="money">Past due</th><th class="money">Balance</th><th>Details</th></tr></thead><tbody>' +
          rows.map(function (r) { return '<tr><td><b>' + E(r.name || '—') + '</b>' + (r.company ? '<br>' + E(r.company) : '') + '<br>Unit ' + E(r.unit) + '</td><td>' + E(r.account) + '</td><td>' + statusTag(r.status) + '</td><td>' + E(day(r.oldestUnpaid)) +
            '</td><td class="money">' + money(r.pastDue) + '</td><td class="money"><b>' + money(r.balance) + '</b></td><td><button class="btn details small" data-unit="' + E(r.unit) + '"> Details</button></td></tr>'; }).join('') +
          '</tbody><tfoot><tr><td colspan="5">' + rows.length + ' delinquencies found.</td><td class="money">' + money(rows.reduce(function (t, r) { return t + r.balance; }, 0)) + '</td><td></td></tr></tfoot></table></div>'
          : '<div class="empty">No delinquent units.</div>';
        $$('[data-unit]').forEach(function (b) { b.onclick = function () { S.sub.unit = b.getAttribute('data-unit'); go('ledger'); }; });
      }
      f.onsubmit = function (e) { e.preventDefault(); draw(); }; f.onreset = function () { setTimeout(draw, 0); };
      $('#dq-csv').onclick = function () { csv('delinquencies.csv', d.rows.map(function (r) { return Object.assign({}, r, r.buckets); }), ['unit', 'account', 'name', 'company', 'email', 'status', 'oldestUnpaid', 'current', 'd30', 'd60', 'd90', 'pastDue', 'balance']); };
      $$('[data-go2]').forEach(function (b) { b.onclick = function () { go(b.getAttribute('data-go2')); }; });
      draw();
    });
  };

  VIEWS.aging = function () {
    return call('board.aging').then(function (d) {
      var t = d.totals;
      pane('<div class="head"><h2>Aging Report</h2><div class="toolbar"><span class="muted">As of ' + E(FC.date(d.asOf)) + '</span><button class="btn ghost small" id="ag-csv">Export CSV (Excel)</button></div></div>' +
        '<div class="tablewrap"><table class="data"><thead><tr><th>Unit</th><th>Owner</th><th class="money">Current</th><th class="money">31–60</th><th class="money">61–90</th><th class="money">Over 90</th><th class="money">Balance</th></tr></thead><tbody>' +
        d.rows.map(function (r) { return '<tr class="click" data-unit="' + E(r.unit) + '"><td>' + E(r.unit) + '</td><td>' + E(r.name) + (r.company ? '<div class="small">' + E(r.company) + '</div>' : '') + '</td>' +
          [r.buckets.current, r.buckets.d30, r.buckets.d60, r.buckets.d90].map(function (x) { return '<td class="money">' + (x ? money(x) : '—') + '</td>'; }).join('') + '<td class="money"><b>' + money(r.balance) + '</b></td></tr>'; }).join('') +
        '</tbody><tfoot><tr><td colspan="2">Totals (' + d.rows.length + ' units)</td>' + [t.current, t.d30, t.d60, t.d90, t.balance].map(function (x) { return '<td class="money">' + money(x) + '</td>'; }).join('') + '</tr></tfoot></table></div>' +
        '<p class="small">Click a unit to see its ledger. Negative balances are prepaid credits.</p>');
      $$('tr[data-unit]').forEach(function (tr) { tr.onclick = function () { S.sub.unit = tr.getAttribute('data-unit'); go('ledger'); }; });
      $('#ag-csv').onclick = function () { csv('aging-report.csv', d.rows.map(function (r) { return Object.assign({}, r, r.buckets); }), ['unit', 'name', 'company', 'current', 'd30', 'd60', 'd90', 'balance']); };
    });
  };

  VIEWS.ledger = function () {
    var unit = S.sub.unit || '';
    return call('board.ledger', { unit: unit }).then(function (d) {
      var units = d.owners.filter(function (o) { return !/tenant|occupant/i.test(o.relationship); });
      var today = new Date().toISOString().slice(0, 10);
      pane('<div class="head"><h2>Unit accounts &amp; ledger</h2><div class="toolbar"><select id="lg-unit"><option value="">All units</option>' + units.map(function (o) { return '<option value="' + E(o.unit) + '"' + (String(o.unit) === unit ? ' selected' : '') + '>Unit ' + E(o.unit) + ' — ' + E(o.name) + '</option>'; }).join('') + '</select></div></div>' +
        (d.account ? '<div class="card balance-card"><div><div class="small">Unit ' + E(unit) + ' balance</div><div class="big">' + money(d.account.balance) + '</div></div><div class="small">Current ' + money(d.account.buckets.current) + ' · 31–60 ' + money(d.account.buckets.d30) + ' · 61–90 ' + money(d.account.buckets.d60) + ' · 90+ ' + money(d.account.buckets.d90) + '</div></div>' : '') +
        '<div class="grid three" style="align-items:start;margin-top:16px">' +
        '<form id="lg-add" class="card"><h3>Add charge or payment</h3><label>Unit</label><select name="unit">' + units.map(function (o) { return '<option' + (String(o.unit) === unit ? ' selected' : '') + '>' + E(o.unit) + '</option>'; }).join('') + '</select>' +
        '<div class="row"><div><label>Date</label><input type="date" name="date" value="' + today + '"></div><div><label>Type</label><select name="type">' + d.types.map(function (t) { return '<option>' + E(t) + '</option>'; }).join('') + '</select></div></div>' +
        '<label>Description</label><input name="description"><div class="row"><div><label>Amount</label><input name="amount" inputmode="decimal" placeholder="0.00"></div><div><label>Ref / check #</label><input name="ref"></div></div>' +
        '<div style="margin-top:12px"><button class="btn navy small">Add line</button></div><div class="msg"></div></form>' +
        '<form id="lg-assess" class="card"><h3>Post assessment to all units</h3><p class="small">Uses each owner\'s monthly assessment from the roster, or one flat amount. Posting the same date and description twice is skipped.</p>' +
        '<label>Date</label><input type="date" name="date" value="' + today.slice(0, 8) + '01"><label>Description</label><input name="description" value="' + E(new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' })) + ' assessment">' +
        '<label>Flat amount <span class="opt">(blank = roster amounts)</span></label><input name="amount" inputmode="decimal"><div style="margin-top:12px"><button class="btn navy small">Post assessments</button></div><div class="msg"></div></form>' +
        '<form id="lg-imp" class="card"><h3>Import lines (CSV)</h3><p class="small"><code>unit, date, type, description, amount, ref</code> — types: ' + E(d.types.join(', ')) + '. Amounts are positive.</p>' +
        '<textarea name="csv" style="min-height:120px;font-family:monospace;font-size:12.5px"></textarea><div style="margin-top:10px"><button class="btn navy small">Import</button></div><div class="msg"></div></form></div>' +
        '<h3 style="color:var(--navy);margin-top:24px">' + (unit ? 'Unit ' + E(unit) + ' ledger' : 'All ledger lines') + '</h3>' +
        (d.lines.length ? '<div class="tablewrap"><table class="data"><thead><tr><th>Date</th><th>Unit</th><th>Type</th><th>Description</th><th>Ref</th><th class="money">Amount</th><th></th></tr></thead><tbody>' +
          d.lines.map(function (l) { var cr = /Payment|Credit/.test(l.type); return '<tr><td>' + E(day(l.date)) + '</td><td>' + E(l.unit) + '</td><td>' + E(l.type) + '</td><td>' + E(l.description) + '</td><td>' + E(l.ref) + '</td><td class="money">' + (cr ? '−' : '') + money(l.amount) + '</td><td><button class="btn danger small" data-del="' + E(l.id) + '">Delete</button></td></tr>'; }).join('') +
          '</tbody></table></div>' : '<div class="empty">No ledger lines yet.</div>'));
      $('#lg-unit').onchange = function () { S.sub.unit = this.value; go('ledger'); };
      function wire(id, action, build, done) {
        $(id).onsubmit = function (e) { e.preventDefault(); var f = e.target, b = f.querySelector('button'); FC.busy(b, true, 'Saving…');
          call(action, build(f)).then(function (r) { FC.busy(b, false); done(f, r); }).catch(function (err) { FC.showMsg(f, err.message, false); FC.busy(b, false); }); };
      }
      wire('#lg-add', 'board.ledger.add', function (f) { return { line: FC.formData(f) }; }, function (f) { FC.toast('Line added.'); S.sub.unit = f.unit.value; go('ledger'); });
      wire('#lg-assess', 'board.ledger.assess', function (f) { return FC.formData(f); }, function (f, r) {
        FC.showMsg(f, r.posted + ' units charged.' + (r.alreadyPosted ? ' ' + r.alreadyPosted + ' already posted.' : '') + (r.skippedNoAmount.length ? ' No roster amount for unit(s) ' + r.skippedNoAmount.join(', ') + '.' : ''), true); });
      wire('#lg-imp', 'board.ledger.import', function (f) { return { csv: f.csv.value }; }, function (f, r) {
        FC.showMsg(f, r.added + ' lines added.' + (r.skipped.length ? ' Skipped: ' + r.skipped.join('; ') : ''), !r.skipped.length); });
      $$('[data-del]').forEach(function (b) { b.onclick = function () {
        if (!confirm('Delete this ledger line? It is recorded in the activity log.')) return;
        call('board.ledger.delete', { id: b.getAttribute('data-del') }).then(function () { FC.toast('Deleted.'); go('ledger'); }).catch(function (e) { FC.toast(e.message); }); }; });
    });
  };

  /* ── Invoices ── */
  VIEWS.invoices = function () {
    return call('board.invoices').then(function (d) {
      pane('<div class="head"><h2>Invoices</h2><div class="toolbar"><select id="iv-s"><option value="">All statuses</option>' + d.statuses.map(function (s) { return '<option' + (s === 'Pending approval' ? ' selected' : '') + '>' + E(s) + '</option>'; }).join('') +
        '</select><button class="btn navy small" id="iv-new">+ New invoice</button><button class="btn ghost small" id="iv-csv">Export CSV</button></div></div>' +
        '<p class="small" style="margin-top:-6px">Vendor invoices need ' + d.required + ' board approvals; any rejection rejects the invoice. Approved invoices are marked paid with the check or payment reference.</p><div id="iv-list"></div>');
      function draw() {
        var st = $('#iv-s').value, rows = d.rows.filter(function (i) { return !st || i.status === st; });
        $('#iv-list').innerHTML = rows.length ? '<div class="lhead"><span>Invoice</span><span>Status</span><span>Dates</span><span>Mgmt</span></div>' + rows.map(function (i) {
          return '<div class="lcard"><div><div class="num">#' + E(i.number) + '</div><div class="ttl">' + E(i.vendor) + ' · ' + money(i.amount) + '</div><div class="small">' + E(i.description) + '</div></div>' +
            '<div>' + statusTag(i.status) + '<div class="small" style="margin-top:6px">' + i.approvals.filter(function (a) { return a.decision === 'approve'; }).length + ' of ' + d.required + ' approvals' + (i.myDecision ? ' · you: ' + E(i.myDecision) : '') + '</div></div>' +
            '<div class="dates"><b>Invoice:</b> ' + E(day(i.invoiceDate) || '—') + '<br><b>Due Date:</b> ' + E(day(i.dueDate) || '—') + (i.paidDate ? '<br><b>Paid:</b> ' + E(day(i.paidDate)) : '') + '</div>' +
            '<div><button class="btn details small" data-id="' + E(i.id) + '"> Details</button></div></div>';
        }).join('') : '<div class="empty">No invoices.</div>';
        $$('#iv-list [data-id]').forEach(function (b) { b.onclick = function () { invoiceDrawer(d.rows.filter(function (i) { return i.id === b.getAttribute('data-id'); })[0], d.required); }; });
      }
      $('#iv-s').onchange = draw; $('#iv-new').onclick = function () { invoiceDrawer({}, d.required); };
      $('#iv-csv').onclick = function () { csv('invoices.csv', d.rows, ['number', 'vendor', 'category', 'description', 'amount', 'invoiceDate', 'dueDate', 'status', 'paidDate', 'paidRef']); };
      draw();
    });
  };

  function invoiceDrawer(i, required) {
    var isNew = !i.id, editable = isNew || i.status !== 'Paid';
    $('#drawer-panel').innerHTML = '<div class="head"><h3 style="margin:0">' + (isNew ? 'New vendor invoice' : 'Invoice #' + E(i.number)) + '</h3><button class="btn ghost small" data-close>Close</button></div>' +
      (!isNew ? '<p>' + statusTag(i.status) + ' · ' + money(i.amount) + (i.hasFile ? ' · <button class="btn ghost small" id="iv-file">📎 Open invoice file</button>' : '') + '</p>' +
        '<div class="tablewrap"><table class="data"><thead><tr><th>Board member</th><th>Decision</th><th>Note</th><th>When</th></tr></thead><tbody>' + (i.approvals.length ? i.approvals.map(function (a) { return '<tr><td>' + E(a.name || a.email) + '</td><td>' + E(a.decision) + '</td><td>' + E(a.note) + '</td><td class="small">' + E(FC.date(a.at, true)) + '</td></tr>'; }).join('') : '<tr><td colspan="4" class="muted">No decisions yet.</td></tr>') + '</tbody></table></div>' +
        (i.status === 'Pending approval' ? '<form id="iv-dec" style="margin-top:12px"><label>Note <span class="opt">(optional)</span></label><input name="note"><div class="toolbar" style="margin-top:10px"><button class="btn navy small" type="button" data-dec="approve">Approve</button><button class="btn danger small" type="button" data-dec="reject">Reject</button></div><div class="msg"></div></form>' : '') +
        (i.status === 'Approved' ? '<form id="iv-pay" style="margin-top:12px"><div class="row"><div><label>Paid on</label><input type="date" name="paidDate" value="' + new Date().toISOString().slice(0, 10) + '"></div><div><label>Check / payment ref</label><input name="paidRef"></div></div><div style="margin-top:10px"><button class="btn navy small">Mark paid</button></div><div class="msg"></div></form>' : '') +
        (i.paidDate ? '<p>Paid ' + E(day(i.paidDate)) + (i.paidRef ? ' · ' + E(i.paidRef) : '') + '</p>' : '') + '<hr style="border:0;border-top:1px solid var(--line);margin:20px 0">' : '') +
      (editable ? '<form id="iv-ed"><div class="row"><div><label>Vendor</label><input name="vendor" value="' + E(i.vendor || '') + '"></div><div><label>Amount</label><input name="amount" inputmode="decimal" value="' + E(i.amount || '') + '"></div></div>' +
        '<div class="row"><div><label>Invoice #</label><input name="number" value="' + E(i.number || '') + '" placeholder="auto"></div><div><label>Category</label><input name="category" value="' + E(i.category || '') + '" placeholder="e.g. Repairs, Landscaping, Utilities"></div></div>' +
        '<div class="row"><div><label>Invoice date</label><input type="date" name="invoiceDate" value="' + E(i.invoiceDate || '') + '"></div><div><label>Due date</label><input type="date" name="dueDate" value="' + E(i.dueDate || '') + '"></div></div>' +
        '<label>Description</label><textarea name="description" style="min-height:70px">' + E(i.description || '') + '</textarea><label>Notes</label><textarea name="notes" style="min-height:60px">' + E(i.notes || '') + '</textarea>' +
        '<label>Invoice file (PDF or image, under 10 MB)</label><input type="file" name="file" accept=".pdf,.png,.jpg,.jpeg">' +
        '<div style="margin-top:14px"><button class="btn navy" type="submit">' + (isNew ? 'Submit for approval' : 'Save changes') + '</button></div><div class="msg"></div></form>' : '');
    openDrawer();
    if ($('#iv-file')) $('#iv-file').onclick = function () { openFile({ invoice: i.id }); };
    $$('[data-dec]').forEach(function (b) { b.onclick = function () {
      call('board.invoice.decide', { id: i.id, decision: b.getAttribute('data-dec'), note: $('#iv-dec').note.value }).then(function (x) { FC.toast('Recorded: ' + x.invoice.status); closeDrawer(); go('invoices'); }).catch(function (e) { FC.showMsg($('#iv-dec'), e.message, false); }); }; });
    if ($('#iv-pay')) $('#iv-pay').onsubmit = function (e) { e.preventDefault(); var f = e.target;
      call('board.invoice.decide', { id: i.id, decision: 'paid', paidDate: f.paidDate.value, paidRef: f.paidRef.value }).then(function () { FC.toast('Marked paid.'); closeDrawer(); go('invoices'); }).catch(function (er) { FC.showMsg(f, er.message, false); }); };
    if ($('#iv-ed')) $('#iv-ed').onsubmit = function (e) {
      e.preventDefault(); var f = e.target, b = f.querySelector('button[type=submit]'), file = f.file.files[0];
      if (file && file.size > 10 * 1024 * 1024) return FC.showMsg(f, 'The file must be under 10 MB.', false);
      FC.busy(b, true, 'Saving…');
      var rec = FC.formData(f); delete rec.file; rec.id = i.id;
      (file ? readB64(file).then(function (b64) { return { name: file.name, mimeType: file.type, base64: b64 }; }) : Promise.resolve(null))
        .then(function (fobj) { return call('board.invoice.save', { record: rec, file: fobj }); })
        .then(function () { FC.toast('Invoice saved.'); closeDrawer(); go('invoices'); }).catch(function (er) { FC.showMsg(f, er.message, false); FC.busy(b, false); });
    };
  }

  /* ── Board documents ── */
  VIEWS['board-documents'] = function () {
    return ensureLists().then(function () { return call('admin.list', { table: 'documents' }); }).then(function (d) {
      var show = S.sub.docs || 'board';
      pane('<div class="head"><h2>Board Documents</h2><div class="toolbar"><select id="bd-v"><option value="board">Board only</option><option value="owners">Shared with owners</option><option value="">All</option></select><button class="btn navy small" id="bd-add">+ Upload</button></div></div>' +
        '<p class="small" style="margin-top:-6px">Board-only files (bids, contracts, draft budgets, legal letters) are never visible to owners. Files stay private in the association\'s Google Drive.</p><div id="bd-list"></div>');
      $('#bd-v').value = show;
      function draw() {
        var v = $('#bd-v').value; S.sub.docs = v;
        var rows = d.rows.filter(function (x) { return x.status !== 'archived' && (!v || x.visibility === v); });
        $('#bd-list').innerHTML = rows.length ? '<div class="list">' + rows.map(function (x) {
          return '<div class="card doc"><div class="ic">📄</div><div class="grow"><h4>' + E(x.title) + '</h4><div class="small">' + E(x.category) + ' · ' + (x.visibility === 'board' ? '<span class="tag grey">Board only</span>' : '<span class="tag gold">Owners</span>') + (x.effectiveDate ? ' · ' + E(day(x.effectiveDate)) : '') + '</div>' +
            (x.description ? '<p style="margin:6px 0 0">' + E(x.description) + '</p>' : '') + '</div><div class="toolbar"><button class="btn ghost small" data-doc="' + E(x.id) + '">Open</button><button class="btn ghost small" data-ed="' + E(x.id) + '">Edit</button></div></div>';
        }).join('') + '</div>' : '<div class="empty">No documents here yet.</div>';
        $$('[data-doc]').forEach(function (b) { b.onclick = function () { openDoc(b.getAttribute('data-doc')); }; });
        $$('[data-ed]').forEach(function (b) { b.onclick = function () { editDrawer('documents', d.rows.filter(function (x) { return x.id === b.getAttribute('data-ed'); })[0], 'board-documents'); }; });
      }
      $('#bd-v').onchange = draw;
      $('#bd-add').onclick = function () { editDrawer('documents', { visibility: 'board', category: 'Other' }, 'board-documents'); };
      draw();
    });
  };

  /* ── Communication ── */
  VIEWS.communication = function () {
    return call('board.threads').then(function (d) {
      var units = d.owners.filter(function (o) { return !/tenant|occupant/i.test(o.relationship); }).map(function (o) { return String(o.unit); }).filter(function (u, i, a) { return a.indexOf(u) === i; });
      pane('<div class="head"><h2>Communication</h2><div class="toolbar"><button class="btn ghost small" data-go2="announcements">Announcements</button><button class="btn ghost small" data-go2="messages">Website messages</button></div></div>' +
        '<div class="grid two" style="align-items:start;margin-top:0"><div><h3 style="color:var(--navy);margin-top:0">Board discussions</h3><p class="small">Private to the board.</p>' +
        '<form id="th-new" class="card"><label>New discussion</label><input name="title" placeholder="Title"><textarea name="body" style="min-height:80px;margin-top:8px" placeholder="Message"></textarea>' +
        '<label style="display:flex;gap:8px;align-items:center;font-weight:400"><input type="checkbox" name="notify" checked style="width:auto"> Email the other board members</label><div style="margin-top:10px"><button class="btn navy small">Start discussion</button></div><div class="msg"></div></form>' +
        '<div id="th-list">' + (d.threads.length ? d.threads.map(function (t) { return '<div class="thread" data-th="' + E(t.id) + '"><b>' + E(t.title || '(untitled)') + '</b><div class="small">' + t.posts.length + ' message' + (t.posts.length === 1 ? '' : 's') + ' · last ' + E(FC.date(t.lastAt, true)) + '</div></div>'; }).join('') : '<div class="empty" style="margin-top:10px">No discussions yet.</div>') + '</div>' +
        '<div id="th-view"></div></div>' +
        '<div><h3 style="color:var(--navy);margin-top:0">Email owners</h3><form id="em" class="card"><label>Subject</label><input name="subject"><label>Message</label><textarea name="body" style="min-height:140px"></textarea>' +
        '<label>Send to</label><select name="aud"><option value="all">All owners</option><option value="units">Selected units</option></select>' +
        '<div id="em-units" hidden style="margin-top:8px;max-height:160px;overflow:auto;border:1px solid var(--line);border-radius:6px;padding:8px">' + units.map(function (u) { return '<label style="display:inline-flex;gap:6px;align-items:center;font-weight:400;margin:4px 14px 4px 0"><input type="checkbox" value="' + E(u) + '" style="width:auto"> Unit ' + E(u) + '</label>'; }).join('') + '</div>' +
        '<label style="display:flex;gap:8px;align-items:center;font-weight:400"><input type="checkbox" name="occ" style="width:auto"> Also include tenants / occupants</label>' +
        '<div class="toolbar" style="margin-top:12px"><button class="btn navy small">Preview recipients</button></div><div class="msg"></div></form>' +
        '<h4 style="color:var(--navy)">Sent</h4>' + (d.sent.length ? '<div class="tablewrap"><table class="data"><thead><tr><th>When</th><th>Subject</th><th>To</th><th>By</th></tr></thead><tbody>' + d.sent.map(function (x) { return '<tr><td class="small">' + E(FC.date(x.at, true)) + '</td><td>' + E(x.subject) + '</td><td>' + E(x.audience) + ' (' + E(x.count) + ')</td><td class="small">' + E(x.by) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="empty">Nothing sent yet.</div>') + '</div></div>');
      $$('[data-go2]').forEach(function (b) { b.onclick = function () { go(b.getAttribute('data-go2')); }; });
      function openThread(id) {
        var t = d.threads.filter(function (x) { return x.id === id; })[0];
        $('#th-view').innerHTML = '<div class="card" style="margin-top:14px"><h3>' + E(t.title) + '</h3>' + t.posts.map(function (p) { return '<div class="post"><div class="em">' + E(p.byName || p.by) + ' · ' + E(FC.date(p.at, true)) + '</div><div style="white-space:pre-wrap">' + E(p.body) + '</div></div>'; }).join('') +
          '<form id="th-reply" style="margin-top:12px"><textarea name="body" style="min-height:70px" placeholder="Reply"></textarea><label style="display:flex;gap:8px;align-items:center;font-weight:400"><input type="checkbox" name="notify" style="width:auto"> Email the other board members</label><div style="margin-top:8px"><button class="btn navy small">Reply</button></div><div class="msg"></div></form></div>';
        $('#th-reply').onsubmit = function (e) { e.preventDefault(); var f = e.target;
          call('board.thread.post', { threadId: id, body: f.body.value, notify: f.notify.checked }).then(function () { S.sub.thread = id; go('communication'); }).catch(function (er) { FC.showMsg(f, er.message, false); }); };
        $('#th-view').scrollIntoView({ behavior: 'smooth' });
      }
      $$('[data-th]').forEach(function (el) { el.onclick = function () { openThread(el.getAttribute('data-th')); }; });
      if (S.sub.thread) { var tid = S.sub.thread; S.sub.thread = null; if (d.threads.some(function (x) { return x.id === tid; })) openThread(tid); }
      $('#th-new').onsubmit = function (e) { e.preventDefault(); var f = e.target, b = f.querySelector('button'); FC.busy(b, true, 'Posting…');
        call('board.thread.post', { title: f.title.value, body: f.body.value, notify: f.notify.checked }).then(function (r) { S.sub.thread = r.threadId; go('communication'); }).catch(function (er) { FC.showMsg(f, er.message, false); FC.busy(b, false); }); };
      var em = $('#em');
      em.aud.onchange = function () { $('#em-units').hidden = em.aud.value !== 'units'; };
      em.onsubmit = function (e) {
        e.preventDefault();
        var body = { subject: em.subject.value, body: em.body.value, includeOccupants: em.occ.checked, units: em.aud.value === 'units' ? $$('#em-units input:checked').map(function (x) { return x.value; }) : [] };
        if (em.aud.value === 'units' && !body.units.length) return FC.showMsg(em, 'Choose at least one unit.', false);
        call('board.email.owners', body).then(function (r) {
          if (!confirm('Send “' + body.subject + '” to ' + r.count + ' recipient' + (r.count === 1 ? '' : 's') + ' now?')) return;
          body.confirm = true;
          return call('board.email.owners', body).then(function (x) { FC.toast('Sent to ' + x.sent + '.'); go('communication'); });
        }).catch(function (er) { FC.showMsg(em, er.message, false); });
      };
    });
  };

  /* ── Tasks ── */
  VIEWS.tasks = function () {
    return call('board.tasks').then(function (d) {
      S.taskData = d;
      pane('<div class="head"><h2>Tasks</h2><div class="toolbar"><select id="tk-s"><option value="__open">Not done</option><option value="">All</option>' + d.statuses.map(function (s) { return '<option>' + E(s) + '</option>'; }).join('') + '</select>' +
        '<label style="display:flex;gap:6px;align-items:center;font-weight:400;margin:0"><input type="checkbox" id="tk-mine" style="width:auto"> Mine</label><button class="btn navy small" id="tk-new">+ New task</button></div></div><div id="tk-list"></div>');
      function draw() {
        var st = $('#tk-s').value, mine = $('#tk-mine').checked;
        var rows = d.rows.filter(function (t) { return (st === '__open' ? t.status !== 'Done' : !st || t.status === st) && (!mine || String(t.assignee).toLowerCase() === S.user.email); });
        $('#tk-list').innerHTML = rows.length ? '<div class="tablewrap"><table class="data"><thead><tr><th>Task</th><th>Assigned to</th><th>Due</th><th>Priority</th><th>Status</th></tr></thead><tbody>' + rows.map(function (t) {
          var overdue = t.status !== 'Done' && t.dueDate && new Date(t.dueDate + 'T23:59') < new Date();
          return '<tr class="click" data-id="' + E(t.id) + '"><td><b>' + E(t.title) + '</b>' + (t.related ? '<div class="small">' + E(t.related) + '</div>' : '') + '</td><td>' + E(labelFor(t.assignee)) + '</td><td' + (overdue ? ' style="color:var(--bad);font-weight:700"' : '') + '>' + E(day(t.dueDate)) +
            '</td><td>' + (t.priority === 'High' ? '<span class="tag bad">High</span>' : E(t.priority)) + '</td><td>' + statusTag(t.status) + '</td></tr>';
        }).join('') + '</tbody></table></div>' : '<div class="empty">No tasks.</div>';
        $$('#tk-list tr[data-id]').forEach(function (tr) { tr.onclick = function () { taskDrawer(d.rows.filter(function (t) { return t.id === tr.getAttribute('data-id'); })[0]); }; });
      }
      function labelFor(em) { var b = d.board.filter(function (x) { return String(x.email).toLowerCase() === String(em).toLowerCase(); })[0]; return b ? b.label : em || '—'; }
      $('#tk-s').onchange = draw; $('#tk-mine').onchange = draw; $('#tk-new').onclick = function () { taskDrawer({}); };
      draw();
    });
  };
  function taskDrawer(t) {
    var d = S.taskData, isNew = !t.id;
    $('#drawer-panel').innerHTML = '<div class="head"><h3 style="margin:0">' + (isNew ? 'New task' : 'Task') + '</h3><button class="btn ghost small" data-close>Close</button></div><form id="tk">' +
      '<label>Title</label><input name="title" value="' + E(t.title || '') + '"><label>Details</label><textarea name="description" style="min-height:80px">' + E(t.description || '') + '</textarea>' +
      '<div class="row"><div><label>Assigned to</label><select name="assignee"><option value="">— unassigned —</option>' + d.board.map(function (b) { return '<option value="' + E(b.email) + '"' + (String(b.email).toLowerCase() === String(t.assignee || '').toLowerCase() ? ' selected' : '') + '>' + E(b.label) + '</option>'; }).join('') + '</select></div>' +
      '<div><label>Due date</label><input type="date" name="dueDate" value="' + E(t.dueDate || '') + '"></div></div>' +
      '<div class="row"><div><label>Priority</label><select name="priority">' + ['Normal', 'High', 'Low'].map(function (p) { return '<option' + (p === (t.priority || 'Normal') ? ' selected' : '') + '>' + p + '</option>'; }).join('') + '</select></div>' +
      '<div><label>Status</label><select name="status">' + d.statuses.map(function (s) { return '<option' + (s === (t.status || 'Open') ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div></div>' +
      '<label>Related to <span class="opt">(ticket, notice, invoice…)</span></label><input name="related" value="' + E(t.related || '') + '">' +
      '<label>Comment <span class="opt">(optional)</span></label><textarea name="comment" style="min-height:60px"></textarea>' +
      '<div style="margin-top:14px"><button class="btn navy" type="submit">Save</button></div><div class="msg"></div></form>' +
      (t.comments && t.comments.length ? '<h4 style="color:var(--navy)">Comments</h4>' + t.comments.slice().reverse().map(function (c) { return '<div class="post"><div class="em">' + E(c.name || c.by) + ' · ' + E(FC.date(c.at, true)) + '</div><div style="white-space:pre-wrap">' + E(c.text) + '</div></div>'; }).join('') : '');
    openDrawer();
    $('#tk').onsubmit = function (e) {
      e.preventDefault(); var f = e.target, b = f.querySelector('button'); FC.busy(b, true, 'Saving…');
      var rec = FC.formData(f); var comment = rec.comment; delete rec.comment; rec.id = t.id;
      call('board.task.save', { record: rec, comment: comment }).then(function () { closeDrawer(); FC.toast('Task saved.'); go('tasks'); }).catch(function (er) { FC.showMsg(f, er.message, false); FC.busy(b, false); });
    };
  }

  /* ── Admin: registrations ── */
  VIEWS.registrations = function () {
    return call('board.registrations').then(function (d) {
      var pend = d.rows.filter(function (r) { return r.status === 'pending'; }), done = d.rows.filter(function (r) { return r.status !== 'pending'; });
      pane('<div class="head"><h2>Portal registrations</h2></div><p class="muted" style="margin-top:-8px">' + (S.user.isAdmin ? 'Check each registration against the owner records, then approve or reject. The applicant is emailed either way.'
        : 'Only the association administrator (admin@fairfaxcrossroads.org) approves registrations. You can see the queue here.') + '</p>' +
        (pend.length ? pend.map(function (r) {
          return '<div class="card" style="margin-top:12px"><div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap"><div><b>' + E(r.name) + '</b> · ' + E(r.email) + (r.phone ? ' · ' + E(r.phone) : '') +
            '<div class="small">Unit ' + E(r.unit) + ' · ' + E(r.relationship) + (r.company ? ' · ' + E(r.company) : '') + ' · ' + E(FC.date(r.createdAt, true)) + '</div>' + (r.note ? '<p style="margin:6px 0 0;white-space:pre-wrap">' + E(r.note) + '</p>' : '') + '</div>' + statusTag('Pending') + '</div>' +
            (S.user.isAdmin ? '<form data-reg="' + E(r.id) + '" style="margin-top:10px"><div class="row three"><div><label>Unit</label><input name="unit" value="' + E(r.unit) + '"></div><div><label>Relationship</label><select name="relationship">' + d.relationships.map(function (x) { return '<option' + (x === r.relationship ? ' selected' : '') + '>' + E(x) + '</option>'; }).join('') + '</select></div>' +
              '<div><label>Reason if rejecting</label><input name="reason"></div></div><div class="toolbar" style="margin-top:10px"><button class="btn navy small" type="button" data-d="approve">Approve</button><button class="btn danger small" type="button" data-d="reject">Reject</button></div><div class="msg"></div></form>' : '') + '</div>';
        }).join('') : '<div class="empty">No registrations waiting.</div>') +
        (done.length ? '<h3 style="color:var(--navy);margin-top:28px">Decided</h3><div class="tablewrap"><table class="data"><thead><tr><th>Name</th><th>Email</th><th>Unit</th><th>Relationship</th><th>Decision</th><th>By</th><th>When</th></tr></thead><tbody>' +
          done.map(function (r) { return '<tr><td>' + E(r.name) + '</td><td>' + E(r.email) + '</td><td>' + E(r.unit) + '</td><td>' + E(r.relationship) + '</td><td>' + statusTag(r.status) + (r.reason ? '<div class="small">' + E(r.reason) + '</div>' : '') + '</td><td class="small">' + E(r.reviewedBy) + '</td><td class="small">' + E(FC.date(r.reviewedAt, true)) + '</td></tr>'; }).join('') + '</tbody></table></div>' : ''));
      $$('[data-reg]').forEach(function (f) {
        $$('[data-d]', f).forEach(function (b) { b.onclick = function () {
          var dec = b.getAttribute('data-d');
          if (dec === 'reject' && !f.reason.value.trim()) return FC.showMsg(f, 'Enter a reason; it is emailed to the applicant.', false);
          FC.busy(b, true, '…');
          call('admin.registration.decide', { id: f.getAttribute('data-reg'), decision: dec, unit: f.unit.value, relationship: f.relationship.value, reason: f.reason.value })
            .then(function () { FC.toast(dec === 'approve' ? 'Approved; the owner was emailed.' : 'Rejected; the applicant was emailed.'); go('registrations'); })
            .catch(function (er) { FC.showMsg(f, er.message, false); FC.busy(b, false); });
        }; });
      });
    });
  };

  /* ── Admin: website messages ── */
  VIEWS.messages = function () {
    return call('admin.list', { table: 'messages' }).then(function (d) {
      pane('<div class="head"><h2>Website messages</h2></div>' + (d.rows.length ? '<div class="list" style="margin-top:0">' + d.rows.map(function (m) {
        return '<div class="card"><div class="head" style="margin:0"><div><b>' + E(m.name) + '</b> &lt;' + E(m.email) + '&gt;' + (m.unit ? ' · Unit ' + E(m.unit) : '') +
          '<div class="small">To ' + E(m.topic || '—') + ' · ' + E(FC.date(m.createdAt, true)) + '</div></div><div>' + (m.status === 'new' ? '<span class="tag gold">New</span>' : '<span class="tag ok">Handled</span>') + '</div></div>' +
          '<p style="white-space:pre-wrap;color:var(--ink)">' + E(m.message) + '</p><div class="toolbar"><a class="btn ghost small" href="mailto:' + E(m.email) + '?subject=' + encodeURIComponent('Re: your message to Fairfax Crossroads') + '">Reply by email</a>' +
          '<button class="btn ghost small" data-mark="' + E(m.id) + '" data-st="' + (m.status === 'new' ? 'handled' : 'new') + '">Mark ' + (m.status === 'new' ? 'handled' : 'new') + '</button></div></div>';
      }).join('') + '</div>' : '<div class="empty">No messages yet.</div>'));
      $$('[data-mark]').forEach(function (b) { b.onclick = function () { call('admin.message.update', { id: b.getAttribute('data-mark'), status: b.getAttribute('data-st') }).then(function () { go('messages'); }); }; });
    });
  };

  /* ── Admin: generic tables ── */
  var TABLES = {
    announcements: { title: 'Announcements', cols: [['title', 'Title'], ['category', 'Category'], ['status', 'Status'], ['pinned', 'Pinned'], ['publishedAt', 'Published', 'date']],
      fields: [['title', 'Title', 'text', 1], ['category', 'Category', 'list:annCategories'], ['status', 'Status', ['draft', 'published', 'expired']], ['pinned', 'Pin to top of site', ['no', 'yes']],
        ['expiresAt', 'Hide after (optional)', 'date'], ['body', 'Text', 'textarea', 1]], help: 'The public site shows only headlines; owners read the full text in the portal. Publish, then use “Email this notice” to send it.' },
    meetings: { title: 'Meetings', cols: [['title', 'Title'], ['type', 'Type'], ['startsAt', 'When', 'datetime'], ['location', 'Location'], ['status', 'Status']],
      fields: [['title', 'Title', 'text', 1], ['type', 'Type', ['Board', 'Annual', 'Special', 'Committee', 'Owners']], ['startsAt', 'Starts (Eastern time)', 'datetime', 1], ['endsAt', 'Ends (optional)', 'datetime'],
        ['location', 'Location', 'text'], ['virtualLink', 'Online meeting link', 'url'], ['agendaUrl', 'Agenda link', 'url'], ['minutesUrl', 'Minutes link', 'url'], ['notes', 'Notes', 'textarea'], ['status', 'Status', ['scheduled', 'cancelled', 'draft']]],
      help: 'Meetings are shown only to signed-in owners and the board.' },
    documents: { title: 'All documents', cols: [['title', 'Title'], ['category', 'Category'], ['visibility', 'Visibility'], ['effectiveDate', 'Effective', 'date'], ['status', 'Status']],
      fields: [['title', 'Title', 'text', 1], ['category', 'Category', 'list:docCategories'], ['visibility', 'Who can open it', ['owners', 'board']], ['effectiveDate', 'Effective date', 'date'],
        ['description', 'Short description', 'textarea'], ['url', 'Link instead of upload (optional)', 'url'], ['status', 'Status', ['active', 'archived']], ['__file', 'Upload file (PDF, Word, up to 30 MB)', 'file']],
      help: 'Owners: signed-in owners and board. Board: board only. Files stay private in the association\'s Drive folder and every opening is logged.' },
    owners: { title: 'Owner roster', cols: [['unit', 'Unit'], ['name', 'Name'], ['company', 'Company'], ['relationship', 'Relationship'], ['email', 'Email'], ['monthlyAssessment', 'Monthly assessment'], ['status', 'Status']],
      fields: [['unit', 'Unit / suite', 'text', 1], ['name', 'Name', 'text', 1], ['email', 'Email (used to sign in)', 'email', 1], ['phone', 'Phone', 'text'], ['company', 'Company', 'text'],
        ['relationship', 'Relationship', ['Owner', 'Officer / agent of owning entity', 'Tenant / occupant']], ['monthlyAssessment', 'Monthly assessment ($)', 'text'], ['mailingAddress', 'Mailing address', 'text'],
        ['directoryOptIn', 'Listed in owner directory', ['no', 'yes']], ['status', 'Status', ['active', 'inactive']]],
      help: 'Only the administrator (admin@fairfaxcrossroads.org) can change the roster. New owners normally arrive through Registrations.' },
    board: { title: 'Board & admins', cols: [['role', 'Role'], ['name', 'Name'], ['email', 'Email'], ['visible', 'On website'], ['admin', 'Board portal access']],
      fields: [['role', 'Role / title', 'text', 1], ['name', 'Name', 'text'], ['email', 'Email', 'email', 1], ['termEnds', 'Term ends', 'date'], ['sort', 'Order', 'number'],
        ['visible', 'Show on website', ['yes', 'no']], ['admin', 'Can sign in to the board portal', ['yes', 'no']]],
      help: 'Only the administrator can change this list. admin@fairfaxcrossroads.org is the administrator and receives all admin notifications.' },
    subscribers: { title: 'Notice subscribers', cols: [['email', 'Email'], ['name', 'Name'], ['unit', 'Unit'], ['status', 'Status'], ['createdAt', 'Since', 'date']],
      fields: [['email', 'Email', 'email', 1], ['name', 'Name', 'text'], ['unit', 'Unit', 'text'], ['status', 'Status', ['active', 'unsubscribed']]] }
  };
  function toLocalInput(v) {
    if (!v) return ''; var d = new Date(v); if (isNaN(d)) return '';
    var p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function cell(v, type) {
    if (type === 'date') return E(v ? day(v) : '');
    if (type === 'datetime') return E(v ? FC.date(v, true) : '');
    if (v === 'published' || v === 'active' || v === 'scheduled') return '<span class="tag ok">' + E(v) + '</span>';
    if (v === 'draft' || v === 'inactive' || v === 'archived' || v === 'unsubscribed' || v === 'expired') return '<span class="tag grey">' + E(v) + '</span>';
    if (v === 'cancelled') return '<span class="tag bad">' + E(v) + '</span>';
    return E(v);
  }
  function tableView(name) {
    var T = TABLES[name];
    return ensureLists().then(function () { return call('admin.list', { table: name }); }).then(function (d) {
      var locked = (name === 'owners' || name === 'board') && !S.user.isAdmin;
      var tools = locked ? '' : '<button class="btn navy small" id="t-add">+ Add</button>';
      if (name === 'owners' && !locked) tools += ' <button class="btn ghost small" id="t-import">Import CSV</button>';
      if (name === 'owners' || name === 'subscribers') tools += ' <button class="btn ghost small" id="t-csv">Export CSV</button>';
      pane('<div class="head"><h2>' + E(T.title) + '</h2><div class="toolbar"><input id="t-q" placeholder="Search…">' + tools + '</div></div>' +
        (T.help ? '<p class="small" style="margin-top:-6px">' + E(T.help) + '</p>' : '') + '<div id="t-body"></div>');
      function draw() {
        var q = $('#t-q').value.toLowerCase();
        var rows = d.rows.filter(function (r) { return !q || JSON.stringify(r).toLowerCase().indexOf(q) >= 0; });
        $('#t-body').innerHTML = rows.length ? '<div class="tablewrap"><table class="data"><thead><tr>' + T.cols.map(function (c) { return '<th>' + E(c[1]) + '</th>'; }).join('') + '</tr></thead><tbody>' +
          rows.map(function (r) { return '<tr' + (locked ? '' : ' class="click"') + ' data-id="' + E(r.id) + '">' + T.cols.map(function (c) { return '<td>' + cell(r[c[0]], c[2]) + '</td>'; }).join('') + '</tr>'; }).join('') +
          '</tbody></table></div>' : '<div class="empty">Nothing here yet.</div>';
        if (!locked) $$('#t-body tr[data-id]').forEach(function (tr) { tr.onclick = function () { editDrawer(name, d.rows.filter(function (x) { return x.id === tr.getAttribute('data-id'); })[0]); }; });
      }
      $('#t-q').oninput = draw;
      if ($('#t-add')) $('#t-add').onclick = function () { editDrawer(name, {}); };
      if ($('#t-import')) $('#t-import').onclick = importDrawer;
      if ($('#t-csv')) $('#t-csv').onclick = function () { csv(name + '.csv', d.rows, T.fields.map(function (f) { return f[0]; }).filter(function (k) { return k[0] !== '_'; })); };
      draw();
    });
  }
  function editDrawer(name, rec, back) {
    var T = TABLES[name], isNew = !rec.id;
    var html = '<div class="head"><h3 style="margin:0">' + (isNew ? 'Add' : 'Edit') + ' — ' + E(T.title) + '</h3><button class="btn ghost small" data-close>Close</button></div><form id="ed" novalidate>';
    T.fields.forEach(function (f) {
      var k = f[0], label = f[1], type = f[2], v = rec[k] == null ? '' : rec[k];
      var opts = Array.isArray(type) ? type : (typeof type === 'string' && type.indexOf('list:') === 0 ? S.lists[type.slice(5)] || [] : null);
      html += '<label for="ed-' + k + '">' + E(label) + '</label>';
      if (opts) html += '<select id="ed-' + k + '" name="' + k + '">' + opts.map(function (o) { return '<option' + (String(o) === String(v) ? ' selected' : '') + '>' + E(o) + '</option>'; }).join('') + '</select>';
      else if (type === 'textarea') html += '<textarea id="ed-' + k + '" name="' + k + '">' + E(v) + '</textarea>';
      else if (type === 'datetime') html += '<input id="ed-' + k + '" name="' + k + '" type="datetime-local" value="' + E(toLocalInput(v)) + '">';
      else if (type === 'date') html += '<input id="ed-' + k + '" name="' + k + '" type="date" value="' + E(v ? String(v).slice(0, 10) : '') + '">';
      else if (type === 'file') html += '<input id="ed-' + k + '" name="' + k + '" type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg">' + (rec.fileId ? '<div class="small">A file is attached. Choose a new one to replace it.</div>' : '');
      else html += '<input id="ed-' + k + '" name="' + k + '" type="' + (type === 'url' ? 'url' : type === 'email' ? 'email' : type === 'number' ? 'number' : 'text') + '" value="' + E(v) + '">';
    });
    html += '<div style="margin-top:18px" class="toolbar"><button class="btn navy" type="submit">Save</button>' +
      (name === 'announcements' && rec.status === 'published' ? '<button class="btn ghost" type="button" id="ed-send">Email this notice…</button><label style="display:flex;gap:6px;align-items:center;font-weight:400;margin:0"><input type="checkbox" id="ed-owners" style="width:auto"> include all owners</label>' : '') +
      (!isNew ? '<button class="btn danger" type="button" id="ed-del" style="margin-left:auto">Delete</button>' : '') + '</div><div class="msg"></div></form>';
    $('#drawer-panel').innerHTML = html;
    openDrawer();
    var form = $('#ed'), dest = back || name;
    form.onsubmit = function (e) {
      e.preventDefault();
      var r = { id: rec.id }, missing = [];
      T.fields.forEach(function (f) {
        if (f[2] === 'file') return;
        var v = form.elements[f[0]].value.trim();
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
      p.then(function () { closeDrawer(); FC.toast('Saved.'); go(dest); }).catch(function (err) { FC.showMsg(form, err.message, false); FC.busy(b, false); });
    };
    if ($('#ed-del')) $('#ed-del').onclick = function () {
      if (!confirm('Delete this ' + (name === 'documents' ? 'document (and its uploaded file)' : 'entry') + '? This cannot be undone here.')) return;
      call('admin.delete', { table: name, id: rec.id }).then(function () { closeDrawer(); FC.toast('Deleted.'); go(dest); }).catch(function (err) { FC.showMsg(form, err.message, false); });
    };
    if ($('#ed-send')) $('#ed-send').onclick = function () {
      var owners = $('#ed-owners').checked;
      if (!confirm('Send “' + rec.title + '” by email now to ' + (owners ? 'subscribers and all owners' : 'notice subscribers only') + '?')) return;
      call('admin.notice.send', { id: rec.id, includeOwners: owners }).then(function (r) { FC.toast('Sent to ' + r.sent + ' recipients.'); closeDrawer(); }).catch(function (err) { FC.showMsg(form, err.message, false); });
    };
  }
  function importDrawer() {
    $('#drawer-panel').innerHTML = '<div class="head"><h3 style="margin:0">Import owner roster</h3><button class="btn ghost small" data-close>Close</button></div>' +
      '<p class="muted">Paste rows as CSV: <code>unit, name, email, phone, company</code>. A header row is fine. Existing emails are updated, new ones added.</p>' +
      '<form id="imp"><textarea name="csv" style="min-height:220px;font-family:monospace;font-size:13px" placeholder="101,Jane Doe,jane@example.com,703-555-0100,Doe Law PLLC"></textarea>' +
      '<label>…or choose a .csv file</label><input type="file" accept=".csv,text/csv" id="imp-file">' +
      '<div style="margin-top:14px"><button class="btn navy" type="submit">Import</button></div><div class="msg"></div></form>';
    openDrawer();
    $('#imp-file').onchange = function (e) { var f = e.target.files[0]; if (f) f.text().then(function (t) { $('#imp').csv.value = t; }); };
    $('#imp').onsubmit = function (e) {
      e.preventDefault(); var f = e.target, b = f.querySelector('button'); FC.busy(b, true, 'Importing…');
      call('admin.owners.import', { csv: f.csv.value }).then(function (r) {
        FC.showMsg(f, r.added + ' added, ' + r.updated + ' updated' + (r.skipped.length ? '. Skipped: ' + r.skipped.join('; ') : '.'), !r.skipped.length);
        FC.busy(b, false); tableView('owners');
      }).catch(function (err) { FC.showMsg(f, err.message, false); FC.busy(b, false); });
    };
  }

  /* ── Admin: settings & activity ── */
  var SETTINGS_FIELDS = [
    ['associationName', 'Association display name'], ['shortName', 'Short name'], ['tagline', 'Home page tagline', 'textarea'], ['city', 'City / location line'], ['propertyType', 'Property type'],
    ['propertyAddress', 'Property address (shown once filled in)'], ['associationLegalName', 'Association legal name'],
    ['managementCompany', 'Management company'], ['managementEmail', 'Management email'], ['managementPhone', 'Management phone'],
    ['showBoardNames', 'Show board members\' names on the website', ['no', 'yes']],
    ['adminEmail', 'Administrator email (approves registrations, receives all admin notices)'],
    ['requestNotify', 'Emails notified of new requests and forms (comma-separated)'],
    ['contactRouting', 'Contact form routing (Label=email; Label=email)', 'textarea'],
    ['paymentInstructions', 'How owners pay (shown on My Account)', 'textarea'],
    ['delinquencyDays', 'Days past due before a unit is listed as delinquent'], ['invoiceApprovals', 'Board approvals needed per vendor invoice'],
    ['emergencyNote', 'Emergency notice', 'textarea'], ['mailFromName', 'Email sender name'], ['siteUrl', 'Website address']];
  VIEWS.settings = function () {
    return call('admin.settings').then(function (d) {
      var s = d.settings;
      pane('<div class="head"><h2>Site settings</h2></div><form id="st" class="card">' + SETTINGS_FIELDS.map(function (f) {
        var v = s[f[0]] == null ? '' : s[f[0]];
        var input = Array.isArray(f[2]) ? '<select name="' + f[0] + '">' + f[2].map(function (o) { return '<option' + (o === v ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select>'
          : f[2] === 'textarea' ? '<textarea name="' + f[0] + '" style="min-height:80px">' + E(v) + '</textarea>' : '<input name="' + f[0] + '" value="' + E(v) + '">';
        return '<label>' + E(f[1]) + '</label>' + input;
      }).join('') + '<div style="margin-top:18px"><button class="btn navy" type="submit">Save settings</button></div><div class="msg"></div></form>');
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
      pane('<div class="head"><h2>Activity log</h2></div><div class="tablewrap"><table class="data"><thead><tr><th>When</th><th>Who</th><th>Action</th><th>Target</th><th>Detail</th></tr></thead><tbody>' +
        d.rows.map(function (r) { return '<tr><td class="small">' + E(FC.date(r.at, true)) + '</td><td>' + E(r.actor) + '</td><td>' + E(r.action) + '</td><td>' + E(r.target) + '</td><td>' + E(r.detail) + '</td></tr>'; }).join('') + '</tbody></table></div>');
    });
  };

  /* ═════════ utils ═════════ */
  function openDrawer() { $('#drawer').classList.add('open'); var f = $('#drawer-panel input:not([type=file]), #drawer-panel select, #drawer-panel textarea'); if (f) f.focus(); }
  function closeDrawer() { $('#drawer').classList.remove('open'); }
  function readB64(file) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(String(r.result).split(',')[1]); }; r.onerror = rej; r.readAsDataURL(file); }); }
  function csv(name, rows, cols) {
    var q = function (v) { v = String(v == null ? '' : v); if (/^[=+\-@]/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var text = '\ufeff' + [cols.join(',')].concat(rows.map(function (r) { return cols.map(function (c) { return q(r[c]); }).join(','); })).join('\r\n');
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
