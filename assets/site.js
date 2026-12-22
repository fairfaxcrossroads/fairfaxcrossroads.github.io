/* Public site: loads live association data and handles the public forms. */
(function () {
  var E = FC.esc;
  var data = null;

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
        '<p><a class="link" href="mailto:' + E(b.email) + '">' + E(b.email).replace('@', '<wbr>@') + '</a></p>' +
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

  /* ── announcements: headlines only; full text is in the owner portal ── */
  function renderAnnouncements(list) {
    var box = $('#ann-list');
    if (!list || !list.length) { box.innerHTML = '<div class="empty">There are no current announcements.</div>'; return; }
    box.innerHTML = list.map(function (a, i) {
      return '<a class="notice headline" href="/portal/?view=announcements&amp;a=' + encodeURIComponent(a.id) + '" data-member-link' + (i >= 6 ? ' data-older hidden' : '') + '>' +
        '<div><div class="meta">' + (a.pinned ? '<span class="tag gold">Latest</span> ' : '') + '<span class="tag">' + E(a.category || 'General') + '</span> · ' + E(FC.date(a.publishedAt)) + '</div>' +
        '<h3 style="margin-top:6px">' + E(a.title) + '</h3></div><span class="read">🔒 Sign in to read</span></a>';
    }).join('');
    var more = $('#ann-more');
    more.hidden = list.length <= 6;
    more.querySelector('button').onclick = function () { $$('[data-older]').forEach(function (x) { x.hidden = false; }); more.hidden = true; };
    var pin = list.filter(function (a) { return a.pinned; })[0];
    var bar = $('#pinned');
    if (pin && FC.get('dismiss') !== pin.id) {
      $('#pinned-title').textContent = pin.title;
      $('#pinned-text').textContent = '· ' + FC.date(pin.publishedAt);
      bar.hidden = false;
    } else bar.hidden = true;
    memberLinks();
    var lb = $('#lightbox');
    if (lb && lb.showModal) {
      $$('.g-item').forEach(function (b) {
        b.addEventListener('click', function () {
          lb.querySelector('img').src = b.getAttribute('data-full'); lb.querySelector('img').alt = b.getAttribute('data-cap');
          lb.querySelector('.lb-cap').textContent = b.getAttribute('data-cap'); lb.showModal();
        });
      });
      lb.querySelector('.lb-close').onclick = function () { lb.close(); };
      lb.addEventListener('click', function (e) { if (e.target === lb) lb.close(); });
    } else $$('.g-item').forEach(function (b) { b.addEventListener('click', function () { window.open(b.getAttribute('data-full'), '_blank'); }); });
  }

  function memberLinks() {
    if (!FC.get('session', true)) return;
    $$('[data-member-link]').forEach(function (a) {
      var r = a.querySelector('.read'); if (r) r.textContent = 'Read →';
      if (a.classList.contains('btn')) a.textContent = a.textContent.replace(/^Sign in to /, '').replace(/^./, function (c) { return c.toUpperCase(); }).replace('Owner Portal Sign-in', 'Open Owner Portal');
    });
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
    fillSelect($('#c-topic'), d.contactTopics);
    if (d.version) $('#ver').textContent = 'v' + d.version;
  }

  function load() {
    var cached = FC.get('site');
    if (cached && cached.version !== FC.version) { FC.set('site', null); cached = null; }       // new release: drop the old copy
    if (cached && (cached.meetings || cached.documents || (cached.announcements || []).some(function (a) { return a.body; }))) { FC.set('site', null); cached = null; }   // older cache held member data
    if (cached) render(cached);
    if (!FC.configured) return;
    FC.call('site', null, { get: true }).then(function (d) { FC.set('site', d); render(d); })
      .catch(function (e) { console.warn('Live data unavailable:', e.message); });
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

  document.addEventListener('DOMContentLoaded', function () {
    load();
    memberLinks();
    if (location.hash === '#track') location.replace('/portal/');
    var pinned = $('#pinned');
    pinned.addEventListener('dblclick', function () { var p = (data && data.announcements || []).filter(function (a) { return a.pinned; })[0]; if (p) FC.set('dismiss', p.id); pinned.hidden = true; });

    var params = new URLSearchParams(location.search);
    if (params.get('unsubscribe')) {
      FC.call('unsubscribe', { t: params.get('unsubscribe') }).then(function () { FC.toast('You have been unsubscribed from association notices.'); }).catch(function () {});
      history.replaceState(null, '', location.pathname + location.hash);
    }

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
