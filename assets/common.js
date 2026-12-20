/* Shared helpers for the public site and the portal. */
(function () {
  var CFG = window.FC_CONFIG || {};
  var qsApi = new URLSearchParams(location.search).get('api');      // local testing: ?api=http://localhost:8787/exec
  var LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)[:/]/;
  try { if (qsApi && LOCAL.test(qsApi)) sessionStorage.setItem('fc.apiOverride', qsApi); qsApi = sessionStorage.getItem('fc.apiOverride'); } catch (e) {}
  var API = (qsApi && LOCAL.test(qsApi)) ? qsApi : CFG.api;

  function store(kind) {
    try { var s = window[kind]; var k = '__t'; s.setItem(k, '1'); s.removeItem(k); return s; } catch (e) { return null; }
  }
  var LS = store('localStorage'), SS = store('sessionStorage');

  var FC = window.FC = {
    api: API,
    version: CFG.version || '',
    configured: !!API && !/__API_URL__/.test(API),
    get: function (k, session) { var s = session ? SS : LS; try { return s ? JSON.parse(s.getItem('fc.' + k)) : null; } catch (e) { return null; } },
    set: function (k, v, session) { var s = session ? SS : LS; try { if (s) { if (v === null) s.removeItem('fc.' + k); else s.setItem('fc.' + k, JSON.stringify(v)); } } catch (e) {} },

    call: function (action, body, opts) {
      if (!FC.configured) return Promise.reject(new Error('The association service is not connected yet.'));
      opts = opts || {};
      var req;
      if (opts.get) {
        req = fetch(API + (API.indexOf('?') < 0 ? '?' : '&') + 'action=' + encodeURIComponent(action), { method: 'GET', redirect: 'follow' });
      } else {
        var payload = Object.assign({ action: action }, body || {});
        req = fetch(API, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload) });
      }
      return req.then(function (r) {
        if (!r.ok) throw new Error('The association service did not respond (' + r.status + ').');
        return r.text();
      }).then(function (t) {
        var d;
        try { d = JSON.parse(t); } catch (e) { throw new Error('The association service returned an unexpected answer. It may still be starting up — please try again.'); }
        if (!d.ok) { var err = new Error(d.error || 'Request failed.'); err.auth = d.auth === false; throw err; }
        return d;
      });
    },

    esc: function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); },
    date: function (v, withTime) {
      if (!v) return ''; var d = new Date(v); if (isNaN(d)) return String(v);
      var o = { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'America/New_York' };
      if (withTime) { o.hour = 'numeric'; o.minute = '2-digit'; }
      return d.toLocaleString('en-US', o);
    },
    safeUrl: function (u) { u = String(u || '').trim(); return /^(https?:|mailto:|tel:)/i.test(u) ? u : ''; },
    toast: function (msg) {
      var t = document.getElementById('toast'); if (!t) return;
      t.textContent = msg; t.classList.add('show');
      clearTimeout(FC._tt); FC._tt = setTimeout(function () { t.classList.remove('show'); }, 3200);
    },
    formData: function (form) { var o = {}; new FormData(form).forEach(function (v, k) { o[k] = typeof v === 'string' ? v.trim() : v; }); return o; },
    showMsg: function (form, text, ok) {
      var m = form.querySelector('.msg'); if (!m) return;
      m.className = 'msg show ' + (ok ? 'ok' : 'err'); m.textContent = text;
    },
    busy: function (btn, on, label) {
      if (!btn) return;
      if (on) { btn.dataset.label = btn.textContent; btn.disabled = true; btn.textContent = label || 'Working…'; }
      else { btn.disabled = false; if (btn.dataset.label) btn.textContent = btn.dataset.label; }
    },
    validEmail: function (e) { return /^[^\s@<>,;]+@[^\s@<>,;]+\.[a-z]{2,}$/i.test(e || ''); },
    download: function (name, mime, base64) {
      var bin = atob(base64), bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      var url = URL.createObjectURL(new Blob([bytes], { type: mime || 'application/octet-stream' }));
      var a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1000);
    },
    ics: function (m) {
      function f(d) { return new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); }
      var end = m.endsAt || new Date(new Date(m.startsAt).getTime() + 3600e3).toISOString();
      var esc = function (s) { return String(s || '').replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n'); };
      var body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Fairfax Crossroads//Meetings//EN', 'BEGIN:VEVENT',
        'UID:' + m.id + '@fairfaxcrossroads.org', 'DTSTAMP:' + f(new Date()), 'DTSTART:' + f(m.startsAt), 'DTEND:' + f(end),
        'SUMMARY:' + esc('Fairfax Crossroads — ' + m.title), 'LOCATION:' + esc(m.location || m.virtualLink || ''),
        'DESCRIPTION:' + esc((m.notes || '') + (m.virtualLink ? '\nJoin: ' + m.virtualLink : '')), 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
      var url = URL.createObjectURL(new Blob([body], { type: 'text/calendar' }));
      var a = document.createElement('a'); a.href = url; a.download = 'fairfax-crossroads-meeting.ics'; document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1000);
    },
    statusTag: function (s) {
      var cls = { 'Received': 'gold', 'In review': '', 'Scheduled': '', 'In progress': 'warn', 'Waiting on owner': 'warn', 'Resolved': 'ok', 'Closed': 'grey' }[s];
      return '<span class="tag ' + (cls == null ? '' : cls) + '">' + FC.esc(s) + '</span>';
    }
  };
  FC.STATUS_ORDER = ['Received', 'In review', 'Scheduled', 'In progress', 'Resolved'];

  document.addEventListener('DOMContentLoaded', function () {
    var y = document.getElementById('year'); if (y) y.textContent = new Date().getFullYear();
    var btn = document.querySelector('.menu-btn'), nav = document.getElementById('mainnav');
    if (btn && nav) {
      btn.addEventListener('click', function () { var o = nav.classList.toggle('open'); btn.setAttribute('aria-expanded', o); });
      nav.addEventListener('click', function (e) { if (e.target.tagName === 'A') { nav.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); } });
    }
  });
})();
