/* skill-opsec (SOPS) v3 — renderer & interactions
   Reads every string and number from window.SOPS_CONTENT (content.js).
   Lettering comes from window.drawSopsMark (sops-mark.js). */

(function () {
  'use strict';

  var C = window.SOPS_CONTENT;
  if (!C) return;
  var ui = C.ui;
  var root = document.documentElement;
  var locale = root.lang === 'en' ? 'en-US' : root.lang;

  var MONO = '"JetBrainsMonoNL Nerd Font Mono", "JetBrains Mono", "IBM Plex Mono", "DejaVu Sans Mono", monospace';
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var $ = function (id) { return document.getElementById(id); };
  var fmt = function (n) { return n.toLocaleString(locale); };
  var estTok = function (bytes) { return Math.ceil(bytes / 3.8); };

  // ---------------------------------------------------------------- rich text
  var TOKEN_RE = /(\[HL:([^\]]+)\]|\[SOFT:([^\]]+)\]|\[CODE:([^\]]+)\]|`([^`]+)`|\*\*([^*]+)\*\*)/g;

  function rich(el, text) {
    if (!el) return;
    el.textContent = '';
    if (!text) return;
    var last = 0, m;
    TOKEN_RE.lastIndex = 0;
    while ((m = TOKEN_RE.exec(text)) !== null) {
      if (m.index > last) el.appendChild(document.createTextNode(text.slice(last, m.index)));
      var node;
      if (m[2]) {
        var parts = m[2].split('|');
        node = document.createElement(parts[1] ? 'a' : 'span');
        node.className = 'hl';
        if (parts[1]) node.setAttribute('href', parts[1]);
        node.textContent = parts[0];
      } else if (m[3]) {
        node = document.createElement('span');
        node.className = 'hl-soft';
        node.textContent = m[3];
      } else if (m[4] || m[5]) {
        node = document.createElement('code');
        node.textContent = m[4] || m[5];
      } else {
        node = document.createElement('strong');
        node.textContent = m[6];
      }
      el.appendChild(node);
      last = TOKEN_RE.lastIndex;
    }
    if (last < text.length) el.appendChild(document.createTextNode(text.slice(last)));
  }

  function paragraphs(el, lines) {
    if (!el) return;
    el.textContent = '';
    lines.forEach(function (line) {
      var p = document.createElement('p');
      rich(p, line);
      el.appendChild(p);
    });
  }

  function table(el, spec) {
    if (!el) return;
    el.textContent = '';
    var thead = document.createElement('thead');
    var tr = document.createElement('tr');
    spec.headers.forEach(function (h) {
      var th = document.createElement('th');
      th.setAttribute('scope', 'col');
      rich(th, h);
      tr.appendChild(th);
    });
    thead.appendChild(tr);
    el.appendChild(thead);
    var tbody = document.createElement('tbody');
    spec.rows.forEach(function (row) {
      var r = document.createElement('tr');
      row.forEach(function (cell) {
        var td = document.createElement('td');
        rich(td, cell);
        r.appendChild(td);
      });
      tbody.appendChild(r);
    });
    el.appendChild(tbody);
  }

  function setCmd(pre, text) {
    if (!pre) return;
    pre.textContent = text;
    pre.setAttribute('data-copy', text);
  }

  function head(prefix, data) {
    rich($(prefix + '-eyebrow'), data.eyebrow);
    rich($('h-' + prefix), data.title);
    rich($(prefix + '-lede'), data.lede);
  }

  // ---------------------------------------------------------------- tablists
  function tablist(container, onActivate) {
    var tabs = Array.prototype.slice.call(container.querySelectorAll('[role="tab"]'));
    function activate(tab, focus) {
      if (onActivate(tab) === false) return;
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
      });
      if (focus) tab.focus();
    }
    tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () { activate(tab, false); });
      tab.addEventListener('keydown', function (e) {
        var n = null;
        if (e.key === 'ArrowRight') n = (i + 1) % tabs.length;
        else if (e.key === 'ArrowLeft') n = (i - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') n = 0;
        else if (e.key === 'End') n = tabs.length - 1;
        if (n !== null) { e.preventDefault(); activate(tabs[n], true); }
      });
    });
    return activate;
  }

  function makeTab(label, id, controls, selected) {
    var b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'tab');
    b.id = id;
    b.setAttribute('aria-controls', controls);
    b.setAttribute('aria-selected', String(selected));
    b.tabIndex = selected ? 0 : -1;
    b.textContent = label;
    return b;
  }

  // ---------------------------------------------------------------- hero + results + reference
  function hydrateStatic() {
    rich($('hero-lead'), C.hero.lead);
    rich($('hero-note'), C.hero.note);
    setCmd($('pre-setup-terminal'), C.hero.quickstart.terminal);
    setCmd($('pre-setup-agent'), C.hero.quickstart.agent);

    var setup = document.querySelector('.hero-start [role="tablist"]');
    if (setup) {
      tablist(setup, function (tab) {
        setup.querySelectorAll('[role="tab"]').forEach(function (t) {
          $(t.getAttribute('aria-controls')).hidden = t !== tab;
        });
      });
    }

    var R = C.reference;
    rich($('reference-eyebrow'), R.eyebrow);
    rich($('h-reference'), R.title);
    rich($('reference-intro'), R.intro);

    rich($('h-ref-quarantine'), R.quarantineProof.heading);
    paragraphs($('ref-quarantine-prose'), R.quarantineProof.paragraphs);
    table($('ref-quarantine-table'), R.quarantineProof.hostTable);
    var cost = $('ref-cost-output');
    cost.textContent = R.quarantineProof.cliOutput;
    cost.setAttribute('data-copy', 'sops cost');

    rich($('h-ref-rules'), R.auditRules.heading);
    rich($('ref-rules-intro'), R.auditRules.intro);
    table($('ref-rules-table'), R.auditRules.table);

    rich($('h-ref-hooks'), R.agentHooks.heading);
    rich($('ref-hooks-intro'), R.agentHooks.intro);
    table($('ref-hooks-table'), R.agentHooks.table);

    rich($('h-ref-cli'), R.cliManual.heading);
    var pb = $('ref-playbooks');
    R.cliManual.playbooks.forEach(function (p) {
      var wrap = document.createElement('div');
      var h = document.createElement('h4');
      h.className = 'playbook-title';
      rich(h, p.title);
      var box = document.createElement('div');
      box.className = 'cmd-box';
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'copy-btn';
      btn.setAttribute('aria-label', ui.copyPlaybook + p.title);
      btn.textContent = ui.copy;
      var pre = document.createElement('pre');
      setCmd(pre, p.cmd);
      box.appendChild(btn);
      box.appendChild(pre);
      wrap.appendChild(h);
      wrap.appendChild(box);
      pb.appendChild(wrap);
    });
    table($('ref-cli-table'), R.cliManual.commandsTable);
  }

  // ---------------------------------------------------------------- theme
  var themeBtn = $('theme-toggle');
  var theme = 'paper';

  function applyTheme(next) {
    theme = next;
    root.setAttribute('data-theme', theme);
    themeBtn.textContent = ui[theme];
    themeBtn.setAttribute('aria-pressed', String(theme === 'carbon'));
    scheduleHero();
  }
  themeBtn.addEventListener('click', function () { applyTheme(theme === 'paper' ? 'carbon' : 'paper'); });

  // ---------------------------------------------------------------- hero canvas
  // Lives in hero-ascii.js; it follows data-theme, so only a redraw hook is needed here.
  function scheduleHero() {
    if (window.sopsHero) window.sopsHero.redraw();
  }

  // ---------------------------------------------------------------- copy buttons
  function copyText(text, onOk, onFail) {
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-9999px';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ta.setSelectionRange(0, text.length);
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) onOk();
        else onFail();
      } catch (err) {
        onFail();
      }
    }
    if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(onOk, fallback);
    } else {
      fallback();
    }
  }

  document.addEventListener('click', function (e) {
    var btn = e.target.closest('.copy-btn');
    if (!btn) return;
    var text = btn.getAttribute('data-copy');
    if (!text) {
      var pre = btn.parentElement.querySelector('pre');
      if (!pre) return;
      text = pre.getAttribute('data-copy') || pre.textContent.trim();
    }
    var flash = function (label, copied) {
      btn.dataset.copied = copied ? 'true' : 'false';
      btn.textContent = label;
      setTimeout(function () { btn.dataset.copied = 'false'; btn.textContent = ui.copy; }, 1400);
    };
    copyText(text, function () { flash(ui.copied, true); }, function () { flash(ui.copyFailed, false); });
  });

  // ---------------------------------------------------------------- airlock
  function initAirlock() {
    var A = C.airlock;
    head('airlock', A);
    var lock = $('lock');
    var token = $('lock-token');
    var tag = $('lock-tag');
    var zones = {};
    lock.querySelectorAll('.lock-zone').forEach(function (z) {
      var key = z.dataset.zone;
      zones[key] = z;
      z.querySelector('.zone-name').textContent = A.zones[key].name;
      z.querySelector('.zone-path').textContent = A.zones[key].path;
    });
    var doors = {};
    lock.querySelectorAll('.lock-door').forEach(function (d) { doors[d.dataset.door] = d; });

    var stepper = $('lock-steps');
    var panel = $('lock-panel');
    var errEl = $('lock-error');
    var stepBtns = A.steps.map(function (s, i) {
      var b = makeTab('', 'lock-step-' + s.key, 'lock-panel', i === 0);
      b.className = 'step-btn';
      b.dataset.step = String(i);
      var n = document.createElement('span');
      n.textContent = '0' + (i + 1);
      b.appendChild(n);
      b.appendChild(document.createTextNode(s.label));
      stepper.appendChild(b);
      return b;
    });

    var currentIdx = 0;
    var current = A.steps[0];

    function stepName(idx) {
      return '0' + (idx + 1) + ' ' + A.steps[idx].label;
    }

    function updateDisabledStates() {
      stepBtns.forEach(function (btn, idx) {
        if (idx > currentIdx + 1) btn.setAttribute('aria-disabled', 'true');
        else btn.removeAttribute('aria-disabled');
      });
    }

    function pulseShake(el) {
      if (!el) return;
      el.classList.remove('is-shaking');
      void el.offsetWidth;
      el.classList.add('is-shaking');
      el.addEventListener('animationend', function onEnd() {
        el.classList.remove('is-shaking');
        el.removeEventListener('animationend', onEnd);
      });
    }

    function showBlocked(targetIdx) {
      var missing = [];
      for (var i = currentIdx + 1; i < targetIdx; i++) missing.push(stepName(i));
      if (errEl) {
        errEl.textContent = '';
        var tagEl = document.createElement('strong');
        tagEl.textContent = ui.airlockSealed;
        errEl.appendChild(tagEl);
        errEl.appendChild(document.createTextNode(ui.completeSteps(missing, stepName(targetIdx))));
        errEl.hidden = false;
      }
      pulseShake(stepBtns[targetIdx]);
      Object.keys(doors).forEach(function (k) {
        if (!doors[k].classList.contains('is-open')) pulseShake(doors[k]);
      });
    }

    function clearError() {
      if (errEl) {
        errEl.hidden = true;
        errEl.textContent = '';
      }
    }

    function place() {
      var slot = zones[current.zone].querySelector('.slot');
      var lr = lock.getBoundingClientRect();
      var sr = slot.getBoundingClientRect();
      var tw = token.offsetWidth, th = token.offsetHeight;
      var x = sr.left - lr.left + (sr.width - tw) / 2;
      var y = sr.top - lr.top + (sr.height - th) / 2;
      token.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
    }

    function show(idx) {
      currentIdx = idx;
      current = A.steps[idx];
      clearError();
      updateDisabledStates();
      Object.keys(zones).forEach(function (k) { zones[k].classList.toggle('is-here', k === current.zone); });
      Object.keys(doors).forEach(function (k) { doors[k].classList.toggle('is-open', current.open.indexOf(Number(k)) !== -1); });
      token.classList.toggle('is-pinned', current.zone === 'remote');
      token.classList.toggle('is-scanning', !!current.scanning);
      tag.textContent = current.tag;
      panel.setAttribute('aria-labelledby', 'lock-step-' + current.key);
      rich($('lock-caption'), current.caption);
      setCmd($('lock-cmd'), current.cmd);
      place();
    }

    tablist(stepper, function (tab) {
      var nextIdx = Number(tab.dataset.step);
      if (nextIdx > currentIdx + 1) {
        showBlocked(nextIdx);
        return false;
      }
      show(nextIdx);
      return true;
    });
    token.style.transition = 'none';
    show(0);
    token.offsetWidth; // commit initial position before enabling motion
    token.style.transition = '';
    window.addEventListener('resize', place);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
  }

  // ---------------------------------------------------------------- quarantine
  function initQuarantine() {
    var Q = C.quarantine;
    head('quarantine', Q);
    rich($('vault-switch-label'), Q.switchLabel);
    rich($('vault-label-prompt'), Q.rows.prompt);
    rich($('vault-label-vault'), Q.rows.vault);
    rich($('vault-note'), Q.note);
    setCmd($('vault-cmd'), Q.cmd);

    var total = Q.totalBytes;
    var activeBytes = Q.active.reduce(function (s, a) { return s + a[1]; }, 0);
    var parkedBytes = Q.parked.reduce(function (s, a) { return s + a[1]; }, 0);
    var barP = $('vault-bar-prompt');
    var barV = $('vault-bar-vault');
    var hover = $('vault-hover');
    var idle = ui.vaultOverview(Q.active.length, Q.parked.length);
    var parkedInPrompt = [];
    var parkedInVault = [];

    function seg(entry, state) {
      var s = document.createElement('span');
      s.className = 'seg';
      s.style.width = (entry[1] / total * 100) + '%';
      s.addEventListener('mouseenter', function () {
        hover.textContent = entry[0] + ' · ' + fmt(entry[1]) + ' ' + ui.perTurn + ' · ~' + estTok(entry[1]) + ' tok · ' + state;
      });
      s.addEventListener('mouseleave', function () { hover.textContent = idle; });
      return s;
    }

    Q.active.forEach(function (a) { barP.appendChild(seg(a, ui.active)); });
    Q.parked.forEach(function (p) {
      var sP = seg(p, ui.active);
      var sV = seg(p, ui.parked);
      barP.appendChild(sP);
      barV.appendChild(sV);
      parkedInPrompt.push([sP, p]);
      parkedInVault.push([sV, p]);
    });
    hover.textContent = idle;

    var sw = $('vault-switch');
    function render(on) {
      idle = ui.vaultOverview(on ? Q.active.length : Q.active.length + Q.parked.length, on ? Q.parked.length : 0);
      hover.textContent = idle;
      sw.setAttribute('aria-checked', String(on));
      $('vault-switch-state').textContent = on ? ui.on : ui.off;
      parkedInPrompt.forEach(function (x) { x[0].style.width = on ? '0%' : (x[1][1] / total * 100) + '%'; });
      parkedInVault.forEach(function (x) { x[0].style.width = on ? (x[1][1] / total * 100) + '%' : '0%'; });
      $('vault-num-prompt').textContent = fmt(on ? activeBytes : activeBytes + parkedBytes) + ' B';
      $('vault-num-vault').textContent = fmt(on ? parkedBytes : 0) + ' B';
      $('vault-delta').textContent = on
        ? '−' + (parkedBytes / total * 100).toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%'
        : '0%';
    }
    sw.addEventListener('click', function () { render(sw.getAttribute('aria-checked') !== 'true'); });
    render(true);
  }

  // ---------------------------------------------------------------- x-ray
  function buildCells(k, spec) {
    var cells = [];
    var plain = function (str) { Array.from(str).forEach(function (ch) { cells.push({ s: ch, x: ch }); }); };
    var hidden = function (str) { Array.from(str).forEach(function (ch) { cells.push({ s: ' ', x: ch, hidden: true }); }); };
    if (k === 'binary') {
      spec.bytes.forEach(function (hx, i) {
        var code = parseInt(hx, 16);
        var asc = code >= 0x21 && code < 0x7f ? String.fromCharCode(code) : '·';
        cells.push({ s: asc, x: hx.toUpperCase(), hidden: i < spec.flagged, wide: true });
      });
      return cells;
    }
    plain(spec.text || '');
    if (spec.hidden) hidden(spec.hidden);
    if (spec.comment) hidden(spec.comment);
    if (spec.tail) plain(spec.tail);
    return cells;
  }

  function initXray() {
    var X = C.xray;
    head('xray', X);
    var tabsEl = $('xray-tabs');
    var keys = Object.keys(X.cases);
    keys.forEach(function (k, i) {
      var b = makeTab(X.cases[k].tab, 'xray-tab-' + k, 'panel-xray', i === 0);
      b.className = 'tab-btn';
      b.dataset.case = k;
      tabsEl.appendChild(b);
    });

    var film = $('xray-film');
    var cellsEl = $('xray-cells');
    var lens = $('xray-lens');
    var slider = $('xray-slider');
    var state = null;

    function render() {
      var start = Number(slider.value);
      var end = start + state.lensLen;
      state.nodes.forEach(function (n, i) {
        var c = state.cells[i];
        var inLens = i >= start && i < end;
        n.classList.toggle('in-lens', inLens);
        n.textContent = inLens ? c.x : c.s;
      });
      var first = state.nodes[start];
      var last = state.nodes[Math.min(state.nodes.length, end) - 1];
      var pad = 6;
      var left = first.offsetLeft - pad;
      lens.style.width = (last.offsetLeft + last.offsetWidth - first.offsetLeft + pad * 2) + 'px';
      lens.style.transform = 'translateX(' + left + 'px)';
    }

    function setCase(k) {
      var spec = X.cases[k];
      var cells = buildCells(k, spec);
      cellsEl.textContent = '';
      var nodes = cells.map(function (c) {
        var s = document.createElement('span');
        s.className = 'cell' + (c.wide ? ' w2' : '') + (c.hidden ? ' is-hidden' : '');
        cellsEl.appendChild(s);
        return s;
      });
      var lensLen = k === 'binary' ? 4 : 10;
      var firstHidden = cells.findIndex(function (c) { return c.hidden; });
      var maxStart = Math.max(0, cells.length - lensLen);
      state = { cells: cells, nodes: nodes, lensLen: lensLen };
      slider.max = String(maxStart);
      slider.value = String(firstHidden < 0 ? 0 : Math.min(maxStart, Math.max(0, firstHidden - 2)));
      $('xray-file').textContent = spec.file;
      var verdict = $('xray-verdict');
      verdict.textContent = spec.verdict;
      verdict.classList.toggle('is-blocked', !!spec.blocked);
      var copyBtn = $('xray-copy');
      if (copyBtn) {
        var payload = k === 'binary'
          ? spec.bytes.map(function (b) { return b.toUpperCase(); }).join(' ')
          : cells.map(function (c) { return c.hidden ? '<HIDDEN:' + c.x + '>' : c.x; }).join('');
        copyBtn.setAttribute('data-copy', payload);
      }
      rich($('xray-finding'), spec.finding);
      $('panel-xray').setAttribute('aria-labelledby', 'xray-tab-' + k);
      lens.style.transition = 'none';
      render();
      lens.offsetWidth;
      lens.style.transition = '';
    }

    function moveTo(clientX) {
      var r0 = state.nodes[0].getBoundingClientRect();
      var cw = r0.width;
      var idx = Math.floor((clientX - r0.left) / cw);
      var v = Math.max(0, Math.min(Number(slider.max), idx - Math.floor(state.lensLen / 2)));
      if (String(v) !== slider.value) { slider.value = String(v); render(); }
    }

    var dragging = false;
    film.addEventListener('pointerdown', function (e) {
      dragging = true;
      film.setPointerCapture(e.pointerId);
      moveTo(e.clientX);
    });
    film.addEventListener('pointermove', function (e) { if (dragging) moveTo(e.clientX); });
    film.addEventListener('pointerup', function () { dragging = false; });
    film.addEventListener('pointercancel', function () { dragging = false; });
    film.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      slider.value = String(Math.max(0, Math.min(Number(slider.max), Number(slider.value) + d)));
      render();
    });
    slider.addEventListener('input', render);
    window.addEventListener('resize', render);

    tablist(tabsEl, function (tab) { setCase(tab.dataset.case); });
    setCase(keys[0]);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(render);
  }

  // ---------------------------------------------------------------- boot
  hydrateStatic();
  initAirlock();
  initQuarantine();
  initXray();
})();
