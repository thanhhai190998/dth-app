// =====================================================================
//  TÌM NHANH TOÀN APP
//   • Mở: ô "Tìm mọi thứ" trên thanh tiêu đề (máy tính), nút Tìm ở thanh dưới (điện thoại), phím Ctrl+K hoặc "/".
//   • Tìm cùng lúc: mục trong menu · thao tác (Thêm transmittal, đổi Sáng/Tối, khoá app…) · mọi bản ghi được phép xem.
//     Khớp dễ dãi như ô tìm của bảng (không dấu, bỏ gạch nối — U.match). Tìm trên dữ liệu đã có sẵn ở máy, không gọi máy chủ.
//   • Chưa gõ gì: các trang mở gần đây (chỉ nhớ địa chỉ trang trên máy này: localStorage 'pwa-recent|…') + thao tác hay dùng.
//   • Cột mã hoá (mật khẩu, CCCD, số tài khoản) không đưa vào tìm kiếm và không hiện ở kết quả.
//   • Phím: ↑ ↓ chọn, Enter mở, Esc đóng.
// =====================================================================
(function () {
  const esc = U.esc, enc = encodeURIComponent;
  const S = (window.Search = {});
  const PER = 5;   // số bản ghi hiện ở mỗi nhóm (còn lại: "Xem cả N kết quả")
  const TT = () => SCHEMA.tables;
  const lv = t => permTableLevel(App.user, t);
  const rkey = () => 'pwa-recent|' + window.APP_CONFIG.mode + '|' + ((App.user && App.user.email) || '');
  const recents = () => { try { return JSON.parse(localStorage.getItem(rkey()) || '[]'); } catch (e) { return []; } };
  let box = null, prevFocus = null;

  // Ghi nhớ trang vừa mở (main.js gọi khi đổi trang) — chỉ lưu địa chỉ, tên lấy từ dữ liệu lúc hiện ra
  S.visit = () => {
    const h = location.hash.split('?')[0];
    if (!/^#\/(r|i)\/./.test(h)) return;
    try { localStorage.setItem(rkey(), JSON.stringify([h, ...recents().filter(x => x !== h)].slice(0, 14))); } catch (e) { /* bỏ qua */ }
  };
  S.forget = () => { try { localStorage.removeItem(rkey()); } catch (e) { /* bỏ qua */ } };

  // ---------- Nguồn kết quả ----------
  const menuItems = () => Views.navGroups().flatMap(g => g.items.map(it => ({ k: 'go', href: Views.hrefOf(it), ic: it.ic || g.ic, c: it.color || g.color, l: it.label, s: g.label, table: it.table, key: it.key })));
  const recItem = (t, r) => { const m = Views.metaOf(t); return { k: 'rec', href: `#/r/${t}/${enc(DB.keyOf(t, r))}`, ic: m.ic, c: m.color, l: DB.title(t, r), s: DB.sub(t, r), b: DB.badge(t, r) }; };
  const QUICK = ['Cong_viec', 'Cong_viec_duoc_giao', 'Calendar', 'GIAODICH_THUCHI', 'Kiem_tra_hang'];
  const actions = () => {
    const seen = new Set(), add = [];
    menuItems().forEach(it => {
      if (!it.table || seen.has(it.table) || it.table === 'HINH_ANH' || it.table === 'ALBUM' || lv(it.table) !== 2) return;
      seen.add(it.table);
      add.push({ k: 'act', href: `#/f/${it.table}/new`, ic: 'plus', c: it.c, l: 'Thêm ' + it.l.toLowerCase(), t: it.table, x: 'tao moi nhap' });
    });
    const dark = document.documentElement.dataset.theme === 'dark' || (!document.documentElement.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches);
    return [...add,
      { k: 'act', ic: dark ? 'sun' : 'moon', c: 'var(--g7)', l: dark ? 'Đổi sang giao diện sáng' : 'Đổi sang giao diện tối', x: 'che do mau nen dark light', run: () => App.setTheme(dark ? 'light' : 'dark') },
      { k: 'act', ic: 'refresh', c: 'var(--g0)', l: 'Làm mới dữ liệu', x: 'dong bo tai lai cap nhat', run: () => App.refresh() },
      ...(window.Lock && Lock.hasPin() ? [{ k: 'act', ic: 'lock', c: 'var(--g6)', l: 'Khoá app ngay', x: 'ma pin', run: () => Lock.lock() }] : [])];
  };

  // Bảng được tìm: mọi bảng được xem, trừ bảng ghép chỉ để xem và danh mục album (đã có trong menu)
  const tables = () => Object.keys(TT()).filter(t => !TT()[t].virtual && t !== 'ALBUM' && lv(t) > 0)
    .sort((a, b) => (QUICK.indexOf(a) + 1 || 99) - (QUICK.indexOf(b) + 1 || 99));
  let hay = new WeakMap();   // chữ để tìm của từng dòng, dựng 1 lần mỗi lần mở ô tìm
  const hayOf = (t, r) => {
    let h = hay.get(r); if (h) return h;
    const txt = [], dates = [];
    [DB.title(t, r), DB.sub(t, r)].forEach(v => (U.isDateLike(v) ? dates : txt).push(v));
    TT()[t].fields.forEach(f => {
      if (f.enc || /^(image|file)$/.test(f.t)) return;
      const v = Grid.text(t, r, f.n); if (!v) return;
      (/^(date|datetime|expiry)$/.test(f.t) || U.isDateLike(v) ? dates : txt).push(v);
    });
    // Mỗi ô một đoạn riêng (không nối liền): số của 2 cột cạnh nhau không ghép thành số khác khi so bỏ dấu cách
    h = { x: [...new Set(txt.map(s => U.norm(s)).filter(Boolean))].map(s => [s, s.replace(/[^a-z0-9]/g, '')]), d: U.norm(dates.join(' ')) }; hay.set(r, h); return h;
  };
  // Mọi từ gõ vào đều phải có trong một ô nào đó của dòng ("t22 cap" = gói T22 và chữ "cáp"); từ có gạch nối / chấm so cả dạng bỏ dấu
  const wordsOf = q => U.norm(q).trim().split(/\s+/).filter(Boolean).map(w => [w, w.replace(/[^a-z0-9]/g, '')]);
  const hitRow = (h, ws) => ws.every(([w, c]) => h.x.some(([a, b]) => a.includes(w) || (c.length > 1 && b.includes(c))) || (/[/:]/.test(w) && h.d.includes(w)));   // ngày: chỉ so khi gõ có / hoặc : ("202" không khớp với năm 2026)
  const score = (title, q) => { const a = U.norm(title).replace(/[^a-z0-9]/g, ''), b = U.norm(q).replace(/[^a-z0-9]/g, ''); return !b ? 0 : a === b ? 4 : a.startsWith(b) ? 3 : a.includes(b) ? 2 : 1; };

  const build = q => {
    if (!q) {
      const cur = location.hash.split('?')[0], menu = menuItems();
      const rec = recents().filter(h => h !== cur).map(h => {
        const p = h.slice(2).split('/');
        try {
          if (p[0] === 'i') { const it = menu.find(m => m.href === h); return it && { ...it, s: it.s }; }
          const t = p[1]; if (!TT()[t] || lv(t) < 1) return null;
          const r = DB.get(t, decodeURIComponent(p[2])); return r && { ...recItem(t, r), s: [TT()[t].label, DB.sub(t, r)].filter(Boolean).join(' · ') };
        } catch (e) { return null; }
      }).filter(Boolean).slice(0, 6);
      const act = actions(), quick = QUICK.map(t => act.find(a => a.t === t)).filter(Boolean);
      return [rec.length && { l: 'Mở gần đây', items: rec }, quick.length && { l: 'Thao tác nhanh', items: quick }, !rec.length && { l: 'Đi tới', items: menu.slice(0, 6) }].filter(Boolean);
    }
    const rank = a => QUICK.indexOf(a.t) + 1 || 99;   // việc hay làm lên trước
    const out = [], hit = (a, extra) => U.match([a.l, extra].filter(Boolean).join(' '), q);
    const menu = menuItems(), go = menu.filter(m => hit(m, m.s)).sort((a, b) => score(b.l, q) - score(a.l, q)).slice(0, 6);
    const act = actions().filter(a => hit(a, a.x)).sort((a, b) => rank(a) - rank(b)).slice(0, 6);
    const ws = wordsOf(q);
    const groups = tables().map(t => {
      const L = TT()[t].list || {}, rows = DB.rows(t).filter(r => hitRow(hayOf(t, r), ws));
      if (!rows.length) return null;
      const val = r => L.sort ? String(DB.val(t, r, L.sort) || '') : '';
      const sc = new Map(rows.map(r => [r, score(DB.title(t, r), q)]));
      rows.sort((a, b) => sc.get(b) - sc.get(a) || val(b).localeCompare(val(a)));   // khớp tên trước, rồi mới nhất trước
      const it = t === 'HINH_ANH' ? null : menu.find(m => m.table === t) || (TT()[t].permOf ? { href: '#/i/' + enc(t) } : null);
      return { l: TT()[t].label, n: rows.length, best: Math.max(sc.get(rows[0]), t === 'Cong_viec' ? 2 : 0),   // transmittal là việc chính → luôn ở nhóm trên
         items: rows.slice(0, PER).map(r => recItem(t, r)),
        more: it && rows.length > PER ? { k: 'more', href: `${it.href}?q=${enc(q)}`, l: `Xem cả ${U.int(rows.length)} kết quả trong ${TT()[t].label}` } : null };
    }).filter(Boolean).sort((a, b) => b.best - a.best);
    // Gõ đúng tên mục ("lịch", "danh bạ") → mục lên đầu; gõ số / tên bản ghi → bản ghi lên đầu
    const goTop = go.length && score(go[0].l, q) >= 3;
    if (goTop) out.push({ l: 'Đi tới', items: go });
    if (act.length && /^(them|tao|doi|khoa|lam)\b/.test(U.norm(q).trim())) out.unshift({ l: 'Thao tác', items: act.splice(0) });
    out.push(...groups);
    if (go.length && !goTop) out.push({ l: 'Đi tới', items: go });
    if (act.length) out.push({ l: 'Thao tác', items: act });
    return out;
  };

  // Tô đậm phần khớp trong tên (so không dấu)
  const mark = (s, q) => {
    s = String(s || ''); const words = U.norm(q).trim().split(/\s+/).filter(w => w.length > 0); if (!words.length) return esc(s);
    const ch = [...s], nm = [], ix = []; ch.forEach((c, i) => { for (const x of U.norm(c)) { nm.push(x); ix.push(i); } });
    const flat = nm.join(''), on = new Array(ch.length).fill(false);
    words.forEach(w => { const p = flat.indexOf(w); if (p >= 0) for (let i = p; i < p + w.length; i++) on[ix[i]] = true; });
    let h = '', open = false;
    ch.forEach((c, i) => { if (on[i] !== open) { h += on[i] ? '<mark>' : '</mark>'; open = on[i]; } h += esc(c); });
    return h + (open ? '</mark>' : '');
  };

  // ---------- Hộp tìm ----------
  S.close = () => {
    if (!box) return;
    clearInterval(box._t); box.remove(); box = null; document.body.classList.remove('sk-open');
    if (prevFocus && prevFocus.isConnected) prevFocus.focus({ preventScroll: true });
    prevFocus = null;
  };
  S.open = () => {
    if (box || !App.user || document.body.classList.contains('locked') || document.querySelector('.modal-bg, .lightbox')) return;
    App.closeDrawer(); hay = new WeakMap(); prevFocus = document.activeElement;
    box = document.createElement('div'); box.className = 'skbg';
    box.innerHTML = `<div class="sk" role="dialog" aria-modal="true" aria-label="Tìm trong app">
      <div class="sk-h">${Icon('search')}<input type="search" placeholder="Tìm transmittal, tài liệu, lịch, danh bạ, mục…" autocomplete="off" spellcheck="false" enterkeyhint="go"
        role="combobox" aria-expanded="true" aria-controls="sk-list" aria-label="Tìm trong app"><button type="button" class="sk-x">Đóng</button></div>
      <div class="sk-l" id="sk-list" role="listbox"></div>
      <div class="sk-f"><span><kbd>↑</kbd><kbd>↓</kbd> chọn</span><span><kbd>Enter</kbd> mở</span><span><kbd>Esc</kbd> đóng</span></div></div>`;
    document.body.appendChild(box); document.body.classList.add('sk-open');
    const inp = box.querySelector('input'), list = box.querySelector('.sk-l');
    let flat = [], cur = 0;
    const select = (i, scroll) => {
      cur = flat.length ? (i + flat.length) % flat.length : 0;
      list.querySelectorAll('.sk-i').forEach((el, j) => { el.classList.toggle('on', j === cur); el.setAttribute('aria-selected', j === cur); if (j === cur) { inp.setAttribute('aria-activedescendant', el.id); if (scroll) el.scrollIntoView({ block: 'nearest' }); } });
    };
    const run = i => { const x = flat[i]; if (!x) return; prevFocus = null; S.close(); if (x.run) x.run(); else location.hash = x.href; };
    const missing = () => tables().filter(t => !DB.data[t]);
    const draw = keep => {
      if (!box) return;
      const q = inp.value.trim(), gs = build(q); flat = [];
      const item = x => { const i = flat.push(x) - 1;
        return `<div class="sk-i ${x.k}" id="sk-${i}" role="option" data-i="${i}" style="--gc:${x.c || 'var(--pri)'}">${x.k === 'more' ? '' : `<span class="sk-ic">${Icon(x.ic || 'folder', 'sm')}</span>`}
          <span class="sk-t"><b>${mark(x.l, q)}</b>${x.s ? `<small>${mark(x.s, q)}</small>` : ''}</span>${x.b ? Views.badgeHtml(x.b) : ''}${Icon('chevron', 'sm')}</div>`; };
      list.innerHTML = gs.map(g => `<div class="sk-g">${esc(g.l)}${g.n ? ` <i>${U.int(g.n)}</i>` : ''}</div>${g.items.map(item).join('')}${g.more ? item(g.more) : ''}`).join('')
        || `<div class="sk-e">${Icon('search')}<b>Không thấy “${esc(q)}”</b><span>Thử gõ ít chữ hơn, ví dụ chỉ số transmittal hoặc một phần mã tài liệu.</span></div>`;
      if (q && missing().length) list.insertAdjacentHTML('beforeend', '<div class="sk-w"><span class="spin"></span> Đang tải thêm dữ liệu…</div>');
      select(keep ? Math.min(cur, Math.max(0, flat.length - 1)) : 0); if (!keep) list.scrollTop = 0;
    };
    let qt = null;
    inp.oninput = () => { clearTimeout(qt); qt = setTimeout(draw, 90); };
    box.onkeydown = e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); select(cur + 1, true); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); select(cur - 1, true); }
      else if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); clearTimeout(qt); if (qt) draw(true); run(cur); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); S.close(); }
      else if (e.key === 'Tab') { e.preventDefault(); inp.focus(); }
    };
    list.onpointermove = e => { const el = e.target.closest('.sk-i'); if (el && +el.dataset.i !== cur) select(+el.dataset.i); };
    list.onclick = e => { const el = e.target.closest('.sk-i'); if (el) run(+el.dataset.i); };
    box.onclick = e => { if (e.target === box) S.close(); };
    box.querySelector('.sk-x').onclick = () => S.close();
    draw(); inp.focus();
    // Bảng chưa có trong bộ nhớ (vừa mở app): lấy bản lưu trên máy, rồi vẽ lại khi có thêm dữ liệu
    let left = missing().length;
    if (left) {
      missing().forEach(t => DB.fromDisk(t).catch(() => {}));
      let n = 0; box._t = setInterval(() => { const m = missing().length; if (m !== left) { left = m; draw(true); } if (!m || ++n > 40) clearInterval(box && box._t); }, 500);
    }
  };

  S.init = () => {
    if (S._init) return; S._init = true;
    const b = document.getElementById('find');
    if (b) { b.innerHTML = `${Icon('search')}<span>Tìm mọi thứ…</span><kbd>${/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K'}</kbd>`; b.hidden = false; b.onclick = S.open; }
    document.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') { e.preventDefault(); if (box) S.close(); else S.open(); return; }
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && !document.activeElement.isContentEditable) { e.preventDefault(); S.open(); }
    });
    window.addEventListener('hashchange', () => { S.close(); S.visit(); });
    // Khoá app (mã PIN) khi đang mở ô tìm → đóng ngay, không để kết quả nằm lại dưới màn khoá
    new MutationObserver(() => { if (box && document.body.classList.contains('locked')) { prevFocus = null; S.close(); } }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    S.visit();
  };
})();
