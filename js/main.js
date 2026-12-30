// Khởi động app, điều hướng (router), thanh tiêu đề
(function () {
  const C = window.APP_CONFIG;
  window.API = C.mode === 'live' ? window.LiveAPI : window.MockAPI;

  const App = (window.App = {
    user: null, installPrompt: null,
    main: document.getElementById('view'),

    head(title, opt = {}) {
      const tic = App.headIcon();
      document.getElementById('title').innerHTML = (tic ? `<span class="tchip" style="--gc:${tic.color}">${Icon(tic.ic, 'sm')}</span>` : '') + `<span class="ttx">${U.esc(title)}</span>`;
      document.getElementById('back').hidden = !opt.back;
      document.getElementById('logo').hidden = !!opt.back;
      document.querySelector('.top').classList.toggle('flat', !!opt.home);
      if (!opt.home) App.hero('');
      document.title = opt.home ? C.appName : title + ' · ' + C.appName;
      App.lockIcon();
      App.navActive();
    },
    // Biểu tượng + màu nhóm của trang đang xem (thanh tiêu đề), theo menu trong schema.js
    headIcon() {
      const p = (location.hash.replace(/^#/, '').split('?')[0]).split('/').filter(Boolean).map(s => { try { return decodeURIComponent(s); } catch (e) { return s; } });
      if (p[0] === 'settings') return { ic: 'gear', color: 'var(--g6)' };
      if (p[0] === 'admin') return { ic: p[1] === 'online' ? 'wifi' : 'users', color: 'var(--g7)' };
      let k = p[1]; if (!k || !window.SCHEMA) return null;
      if (SCHEMA.tables[k] && SCHEMA.tables[k].permOf) k = SCHEMA.tables[k].permOf;
      if (/^HINH_ANH|^ALBUM$/.test(k)) return { ic: 'image', color: 'var(--g5)' };
      for (const g of SCHEMA.groups) for (const it of g.items) if (it.key === k || it.table === k) return { ic: it.ic, color: g.color };
      return null;
    },
    // Màu chủ đạo (riêng từng máy, localStorage pwa-accent): p = màu chính, p2 = màu thứ 2 của dải màu, dk = màu sẫm mép trên ảnh trang chủ
    accents: [
      { k: '', l: 'Xanh dương', p: C.primaryColor, p2: '#5b5bd6', dk: '#0454a4' },
      { k: 'violet', l: 'Tím', p: '#7c3aed', p2: '#c026d3', dk: '#3b1a7a' },
      { k: 'teal', l: 'Xanh ngọc', p: '#0d9488', p2: '#2563eb', dk: '#0f4f4a' },
      { k: 'rose', l: 'Hồng', p: '#e11d48', p2: '#9333ea', dk: '#7a1230' },
      { k: 'sunset', l: 'Cam hoàng hôn', p: '#ea580c', p2: '#db2777', dk: '#7c2d12' }
    ],
    accent() { let k = ''; try { k = localStorage.getItem('pwa-accent') || ''; } catch (e) { /* bỏ qua */ } return App.accents.find(a => a.k === k) || App.accents[0]; },
    setAccent(k) {
      try { if (k) localStorage.setItem('pwa-accent', k); else localStorage.removeItem('pwa-accent'); } catch (e) { /* bỏ qua */ }
      const a = App.accent(), st = document.documentElement.style;
      st.setProperty('--pri', a.p); st.setProperty('--pri2', a.p2);
      if (App.topTint) App.topTint();
    },
    // Vùng nền màu phía trên (chỉ trang chủ)
    hero(html) { const h = document.getElementById('hero'); h.innerHTML = html; h.hidden = !html; if (App.topTint) App.topTint(); },
    // Thanh điều hướng dưới cùng (điện thoại) + menu trượt (máy tính: cố định bên trái)
    buildNav() {
      const q = App.user.quyen || {}, can = k => App.user.admin || Perm.rank(q[k]) > 0;
      const items = [
        { href: '#/', ic: 'home', l: 'Trang chủ' },
        can('Cong_viec') && { href: '#/i/Cong_viec', ic: 'box', l: 'Transmittal' },
        { href: '#find', ic: 'search', l: 'Tìm', find: true },
        can('DASH_CANHBAO') && { href: '#/i/DASH_CANHBAO', ic: 'bell', l: 'Nhắc việc' },
        { href: '#menu', ic: 'menu', l: 'Menu', menu: true }
      ].filter(Boolean);
      const bn = document.getElementById('bnav');
      bn.innerHTML = items.map(i => `<a href="${i.href}" ${i.menu ? 'data-menu' : i.find ? 'data-find' : ''}>${Icon(i.ic)}<span>${i.l}</span></a>`).join('');
      bn.querySelector('[data-menu]').onclick = e => { e.preventDefault(); App.toggleDrawer(); };
      bn.querySelector('[data-find]').onclick = e => { e.preventDefault(); Search.open(); };   // ô tìm toàn app (js/search.js)
      document.getElementById('menuBtn').innerHTML = Icon('menu');
      document.getElementById('menuBtn').onclick = () => App.toggleDrawer();
      document.getElementById('scrim').onclick = () => App.closeDrawer();
      if (!App._escBound) { App._escBound = true; document.addEventListener('keydown', e => { if (e.key === 'Escape') App.closeDrawer(); }); }
      document.body.classList.add('has-bnav', 'has-drawer');
      App.navInit();
      App.renderDrawer();
    },
    renderDrawer() {
      const esc = U.esc, dr = document.getElementById('drawer');
      // Nhóm nào đang mở (mặc định gập hết cho gọn; nhóm chứa trang đang xem tự mở)
      const opened = App.drOpened();
      // "Cài đặt" đã có ở chân menu → không lặp lại trong nhóm Quản trị
      const groups = Views.navGroups().map(g => ({ ...g, items: g.items.filter(it => it.href !== '#/settings') }));
      dr.innerHTML = `<div class="dr-h"><img src="icons/icon.svg" width="30" height="30" alt=""><b>${esc(C.appName)}</b>
          <button type="button" class="dr-x" aria-label="Đóng menu">${Icon('x')}</button></div>
        <label class="dr-search">${Icon('search')}<input type="search" placeholder="Tìm mục…" autocomplete="off"></label>
        <nav class="dr-nav"><a class="dr-i" href="#/" title="Trang chủ"><span class="dr-ic">${Icon('home', 'sm')}</span><span>Trang chủ</span></a>
        ${groups.map(g => `<div class="dr-g ${opened.includes(g.key) ? '' : 'closed'}" data-g="${g.key}" style="--gc:${g.color}">
          <button type="button" class="dr-gh"><span class="gic">${Icon(g.ic)}</span><span class="dr-gl">${esc(g.label)}</span>
            <span class="cnt">${g.items.length}</span><span class="dr-ch">${Icon('chevron')}</span></button>
          <div class="dr-items" data-l="${esc(g.label)}">${g.items.map(it => `<a class="dr-i" href="${Views.hrefOf(it)}" data-s="${esc(U.norm(it.label + ' ' + (it.desc || '')))}">
            <span class="dr-ic">${Icon(it.ic, 'sm')}</span><span>${esc(it.label)}</span></a>`).join('')}</div></div>`).join('')}
        </nav>
        <div class="dr-f"><a class="dr-i" href="#/settings" title="Cài đặt"><span class="dr-ic">${Icon('gear', 'sm')}</span><span>Cài đặt</span></a></div>`;
      dr.querySelector('.dr-x').onclick = () => App.closeDrawer();
      dr.querySelectorAll('.dr-gh').forEach(b => b.onclick = () => {
        const g = b.closest('.dr-g'), open = !g.classList.toggle('closed');
        const now = App.drOpened().filter(k => k !== g.dataset.g).concat(open ? [g.dataset.g] : []);
        try { localStorage.setItem('pwa-drawer-open', JSON.stringify(now)); } catch (e) { /* bỏ qua */ }
      });
      const inp = dr.querySelector('.dr-search input');
      inp.oninput = () => {
        const s = U.norm(inp.value.trim());
        dr.classList.toggle('searching', !!s);
        dr.querySelectorAll('.dr-g').forEach(g => {
          let n = 0;
          g.querySelectorAll('.dr-i').forEach(a => { const on = !s || U.match(a.dataset.s, s); a.hidden = !on; if (on) n++; });
          g.hidden = !n;
        });
      };
      dr.querySelectorAll('a.dr-i').forEach(a => a.addEventListener('click', () => {
        inp.value = ''; inp.oninput(); App.closeDrawer();
        // Dải biểu tượng: chọn xong thì cất danh sách bung ra — bỏ focus (giữ :focus-within) và tạm tắt bung khi rê
        // tới lúc chuột rời nhóm (hoặc chuột vào lại, khi chọn bằng bàn phím)
        const g = a.closest('.dr-g');
        if (!g || !document.body.classList.contains('nav-mini')) return;
        a.blur(); g.classList.add('fly-off');
        const clear = () => { g.classList.remove('fly-off'); g.removeEventListener('mouseleave', clear); g.removeEventListener('mouseenter', clear); };
        g.addEventListener('mouseleave', clear); g.addEventListener('mouseenter', clear);
      }));
      App.navActive();
    },
    // Nhóm trong menu người dùng tự mở (mặc định gập hết cho gọn)
    drOpened() { try { return JSON.parse(localStorage.getItem('pwa-drawer-open') || '[]'); } catch (e) { return []; } },
    // Menu trái trên máy tính (≥1100 px): mặc định thu thành dải biểu tượng, nút ☰ mở menu đầy đủ / thu lại.
    // Máy nhớ lần chọn cuối ('pwa-nav-mini'). Màn hình hẹp hơn: ☰ mở menu trượt đè lên trang như cũ.
    navInit() {
      if (App._navInit) return; App._navInit = true;
      let v = null; try { v = localStorage.getItem('pwa-nav-mini'); } catch (e) { /* bỏ qua */ }
      document.body.classList.toggle('nav-mini', v !== '0');
      App.navBtn();
      matchMedia('(min-width: 1100px)').addEventListener('change', App.navBtn);
    },
    wideNav: () => matchMedia('(min-width: 1100px)').matches,
    // Chữ gợi ý của nút ☰ theo trạng thái menu
    navBtn() {
      const b = document.getElementById('menuBtn'), mini = document.body.classList.contains('nav-mini');
      if (!b) return;
      if (!App.wideNav()) { b.title = 'Menu'; b.removeAttribute('aria-expanded'); return; }
      b.title = mini ? 'Mở menu đầy đủ' : 'Thu gọn menu'; b.setAttribute('aria-expanded', String(!mini));
    },
    toggleDrawer() {
      if (App.wideNav()) {   // máy tính: ☰ thu / mở menu cố định bên trái
        const b = document.body, mini = !b.classList.contains('nav-mini');
        b.classList.add('nav-anim'); b.classList.toggle('nav-mini', mini);
        try { localStorage.setItem('pwa-nav-mini', mini ? '1' : '0'); } catch (e) { /* bỏ qua */ }
        App.navBtn();
        setTimeout(() => { b.classList.remove('nav-anim'); window.dispatchEvent(new Event('resize')); }, 260);   // trang chủ tính lại theo bề rộng mới
        return;
      }
      document.body.classList.contains('dr-open') ? App.closeDrawer() : App.openDrawer();
    },
    openDrawer() { document.body.classList.add('dr-open'); },
    closeDrawer() { document.body.classList.remove('dr-open'); },
    navActive() {
      const nav = document.getElementById('bnav'), h = location.hash || '#/';
      const isHome = h === '#/' || h === '#' || h === '';
      nav.hidden = /^#\/(f|admin\/u)\//.test(h);
      nav.querySelectorAll('a').forEach(a => {
        const href = a.getAttribute('href');
        a.classList.toggle('on', href === '#menu' || href === '#find' ? false : href === '#/' ? isHome : h.startsWith(href));
      });
      document.querySelectorAll('#drawer a.dr-i').forEach(a => {
        const href = a.getAttribute('href');
        a.classList.toggle('on', href === '#/' ? isHome : h === href || h.startsWith(href + '?'));
      });
      // Nhóm chứa trang đang xem tự mở; rời trang thì trả về trạng thái người dùng đã chọn
      const opened = App.drOpened();
      document.querySelectorAll('#drawer .dr-g').forEach(g =>
        g.classList.toggle('closed', !opened.includes(g.dataset.g) && !g.querySelector('a.dr-i.on')));
    },
    // Đang tải: khung xương mờ nhấp nháy đúng bố cục thẻ (giao diện mềm); không có .soft thì vòng quay
    loading() {
      App.main.innerHTML = document.body.classList.contains('soft') ? '<div class="skp" aria-label="Đang tải"><i class="s1"></i><i class="s2"></i><i class="s3"></i><i class="s4"></i></div>'
        : '<div class="center pad"><span class="spin"></span></div>';
    },
    // Số liệu đếm lên khi vừa mở trang (giao diện mềm) — mỗi ô (key) chỉ đếm 1 lần mỗi lần đổi trang; vẽ lại ngầm thì đặt thẳng số
    countTo(el, n, key) {
      if (!el) return;
      if (App._cntAt !== App.navAt) { App._cntAt = App.navAt; App._cntKeys = new Set(); }
      const again = key != null && App._cntKeys.has(key); if (key != null) App._cntKeys.add(key);
      if (again || !document.body.classList.contains('soft') || Date.now() - (App.navAt || 0) > 4000 || !(n > 0) || (window.Fx && Fx.off()) || matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = U.int(n); return; }
      const t0 = performance.now(), D = App.cntD || 800;
      const step = t => { const k = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - k, 3); el.textContent = U.int(Math.round(n * e)); if (k < 1 && el.isConnected) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    },
    // Chân trang: bản quyền + chính sách bảo mật + phiên bản (cả màn hình đăng nhập)
    footer() {
      const y = new Date().getFullYear(), since = C.copyrightSince || y;
      const owner = U.esc(C.copyright || C.appName), yr = since < y ? `${since}–${y}` : y;
      document.getElementById('foot').innerHTML = `<div class="foot-in"><span>© ${yr} ${owner}. Bảo lưu mọi quyền.</span>
        <span><a href="privacy.html">Chính sách bảo mật</a> · Phiên bản ${U.esc(C.version)}</span></div>`;
      document.getElementById('lfoot').innerHTML = `© ${yr} ${owner} · <a href="privacy.html">Chính sách bảo mật</a>`;
    },
    // Giao diện: '' = theo máy, 'light', 'dark' (nhớ trên từng máy)
    theme() { try { return localStorage.getItem('pwa-theme') || ''; } catch (e) { return ''; } },
    setTheme(t) {
      try { if (t) localStorage.setItem('pwa-theme', t); else localStorage.removeItem('pwa-theme'); } catch (e) { /* bỏ qua */ }
      if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme;
    },
    notFound() { App.head('Không tìm thấy', { back: true }); App.main.innerHTML = '<div class="empty">Không có trang này hoặc bạn không có quyền truy cập.</div>'; },
    // Nút 🔒: có mã PIN → khoá app ngay (kèm khoá dữ liệu mã hoá); chưa có PIN → bật/tắt khoá dữ liệu mã hoá như trước
    lockIcon() {
      const b = document.getElementById('lock'), pin = window.Lock && Lock.hasPin();
      b.hidden = !pin && !Vault.isSet();
      b.innerHTML = Icon('lock');
      b.classList.toggle('vopen', !pin && Vault.isOpen());
      b.title = pin ? 'Khoá app ngay (cần mã PIN để mở lại)'
        : Vault.isOpen() ? 'Đang mở khoá dữ liệu bảo mật — bấm để khoá' : 'Dữ liệu bảo mật đang khoá — bấm để mở';
    }
  });

  // keep = vẽ lại trang đang xem (dữ liệu vừa cập nhật ngầm), giữ nguyên vị trí cuộn
  async function route(keep) {
    const h = location.hash.replace(/^#/, '') || '/';
    const [path, qs] = h.split('?');
    const p = path.split('/').filter(Boolean).map(decodeURIComponent);
    const params = new URLSearchParams(qs || '');
    const y = window.scrollY;
    DB.track = new Set();
    if (!keep) { window.scrollTo(0, 0); App.navAt = Date.now(); }
    try {
      if (!p.length) await Views.home();
      else if (p[0] === 'i') await Views.list(p[1]);
      else if (p[0] === 'r') await Views.detail(p[1], p[2]);
      else if (p[0] === 'f') await Views.form(p[1], p[2], params);
      else if (p[0] === 'admin' && !p[1]) await Admin.users();
      else if (p[0] === 'admin' && p[1] === 'u') await Admin.user(p[2]);
      else if (p[0] === 'admin' && p[1] === 'online') await Admin.online();
      else if (p[0] === 'settings') await Admin.settings();
      else App.notFound();
      if (keep) window.scrollTo(0, y);
      else if (document.body.classList.contains('soft')) {   // giao diện mềm: hiệu ứng vào trang (chỉ khi đổi trang, không khi vẽ lại ngầm)
        const b = document.body; b.classList.remove('vin'); void b.offsetWidth; b.classList.add('vin');
        clearTimeout(App._vinT); App._vinT = setTimeout(() => b.classList.remove('vin'), 900);
      }
      if (window.Fx) Fx.afterRoute(keep);   // hiệu ứng vào trang (js/fx.js)
      try { performance.mark('route:' + location.hash); } catch (e) { /* đo thời gian mở trang (DevTools → Performance) */ }
    } catch (e) {
      console.error(e);
      App.main.innerHTML = `<div class="empty err">⚠️ ${U.esc(e.message)}<br><button class="btn" onclick="location.reload()">Thử lại</button></div>`;
    }
  }
  App.route = route;

  // Dữ liệu cập nhật ngầm có thay đổi → vẽ lại trang đang xem (trừ khi người dùng đang nhập liệu);
  // đang cuộn thì chờ dừng cuộn rồi mới vẽ lại, không làm giật trang
  let lastScroll = 0, waitT = null;
  const waiting = new Set();
  window.addEventListener('scroll', () => { lastScroll = Date.now(); }, { passive: true });
  window.addEventListener('touchmove', () => { lastScroll = Date.now(); }, { passive: true });
  DB.onChange = changed => {
    if (changed.includes('ALBUM') && App.user) App.renderDrawer();
    changed.forEach(t => waiting.add(t));
    clearTimeout(waitT);
    if (Date.now() - lastScroll < 1500) { waitT = setTimeout(() => DB.onChange([]), 1600); return; }
    const ts = [...waiting]; waiting.clear();
    if (!ts.some(t => DB.track.has(t))) return;
    if (/^#\/(f|admin\/u)\//.test(location.hash) || document.querySelector('.modal-bg, .lightbox')) return;
    const a = document.activeElement;
    if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && App.main.contains(a)) return;
    route(true);
  };

  // Nút ⟳: có bản app mới thì cập nhật app; không thì làm mới dữ liệu (không tải lại trang → nhạc vẫn chạy)
  App.pendingSW = null;
  App.refresh = async () => {
    if (App.pendingSW) { App.pendingSW.postMessage('skip'); return; }
    const b = document.getElementById('update');
    if (b.classList.contains('busy')) return;
    b.classList.add('busy');
    try {
      API.getConfig('vault').then(setVault).catch(() => {});
      const u = await API.me();
      lsSet(ME_KEY, u);
      if (JSON.stringify(u) !== JSON.stringify(App.user)) { App.user = u; App.buildNav(); }
      const n = await DB.refresh();
      U.toast(n ? 'Đã cập nhật dữ liệu mới' : 'Dữ liệu đã là mới nhất', 'ok');
    } catch (e) { U.toast('Không làm mới được: ' + e.message, 'err'); }
    finally { b.classList.remove('busy'); }
  };
  let syncT = null;
  DB.onBusy = on => {
    clearTimeout(syncT);
    const bar = document.getElementById('syncbar');
    if (!on) { bar.hidden = true; return; }
    syncT = setTimeout(() => { bar.hidden = false; }, 500);   // chỉ hiện khi cập nhật lâu hơn nửa giây
  };

  // Lưu tạm thông tin tài khoản + cấu hình mật khẩu chủ trên máy → lần sau mở app hiện ngay, kiểm tra lại ngầm
  const ME_KEY = 'pwa-me|' + C.mode, VAULT_KEY = 'pwa-vault|' + C.mode;
  const lsGet = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* bỏ qua */ } };
  const whoAmI = () => (C.mode === 'live' ? (window.Auth && Auth.hint) || '' : API.demo.current()).toLowerCase();
  function setVault(v) { if (v) { Vault.cfg = typeof v === 'string' ? JSON.parse(v) : v; lsSet(VAULT_KEY, Vault.cfg); App.lockIcon(); } }
  function failStart(e) {
    try { Lock.unlock(); } catch (er) { /* bỏ qua */ }
    App.head(C.appName, { home: true });
    App.main.innerHTML = `<div class="empty err">⚠️ ${U.esc(e.message)}<br><br>
      ${C.mode === 'demo' ? '<button class="btn" onclick="localStorage.removeItem(\'pwa-demo-user\');location.reload()">Quay lại tài khoản quản trị viên (demo)</button>'
        : '<button class="btn" onclick="App.signOut()">Đăng nhập tài khoản khác</button>'}</div>`;
  }
  // Đăng xuất: xoá cả dữ liệu lưu tạm trên máy (bảng, ảnh, thông tin tài khoản)
  App.signOut = async () => {
    if (window.Outbox && Outbox.pending()) {   // còn thay đổi đang lưu nền → đăng xuất là mất
      if (!(await U.confirm(`Còn ${Outbox.pending()} thay đổi chưa lưu lên máy chủ — đăng xuất sẽ bỏ các thay đổi này. Vẫn đăng xuất?`))) return;
      Outbox.clear();
    }
    await DB.wipe();
    try { localStorage.removeItem(ME_KEY); localStorage.removeItem(VAULT_KEY); } catch (e) { /* bỏ qua */ }
    Search.forget();
    await API.signOut(); location.hash = '#/'; location.reload();
  };

  // Font chữ từ Google Fonts (thêm ?font=system vào địa chỉ để xem bằng font mặc định của máy)
  function loadFont() {
    const f = new URLSearchParams(location.search).get('font') ?? C.font;
    if (!f || f === 'system') return;
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.crossOrigin = 'anonymous';   // để service worker lưu được font (dùng khi mất mạng)
    l.href = 'https://fonts.googleapis.com/css2?family=' + encodeURIComponent(f).replace(/%20/g, '+') + ':wght@400;500;600;700;800&display=swap';
    document.head.appendChild(l);
    document.documentElement.style.setProperty('--font', `'${f}', system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`);
  }

  async function start() {
    loadFont();
    document.documentElement.style.setProperty('--pri', C.primaryColor);
    App.setAccent(App.accent().k);   // màu chủ đạo đã chọn trên máy này
    document.getElementById('appname').textContent = C.appName;
    App.footer();
    if (C.mode === 'demo') document.body.classList.add('is-demo');
    document.getElementById('back').onclick = () => (history.length > 1 ? history.back() : (location.hash = '#/'));
    document.getElementById('lock').onclick = async () => {
      if (Lock.hasPin()) return Lock.lock();
      if (Vault.isOpen()) Vault.lock(); else await Vault.ensureOpen();
    };
    document.getElementById('menu').onclick = () => { location.hash = '#/settings'; };
    const ub = document.getElementById('update'); ub.innerHTML = Icon('refresh'); ub.onclick = () => App.refresh();
    Vault.onChange = () => App.lockIcon();
    // Giao diện mềm (như app Phòng TCXL, css khối cuối app.css): luôn bật — bỏ dòng này là về giao diện cũ
    document.body.classList.add('soft');

    if (C.mode === 'live') Auth.restore();
    // Đã mở app trên máy này (cùng tài khoản) → vào ngay bằng thông tin đã lưu, kiểm tra lại với máy chủ ở phía sau
    const cached = lsGet(ME_KEY), who = whoAmI();
    const fast = !!(cached && cached.email && who && cached.email.toLowerCase() === who);
    if (lsGet(VAULT_KEY)) Vault.cfg = lsGet(VAULT_KEY);
    if (fast) App.user = cached;
    else {
      App.loading();
      try { App.user = await API.me(); lsSet(ME_KEY, App.user); } catch (e) { return failStart(e); }
    }
    Lock.boot();   // khoá bằng mã PIN (hoặc bắt đặt PIN lần đầu) trước khi hiện dữ liệu — trang vẫn tải ngầm phía sau
    API.getConfig('vault').then(setVault).catch(() => {});
    document.getElementById('avatar').textContent = ((window.Auth && Auth.name) || App.user.name || App.user.email || '?').trim().charAt(0).toUpperCase();
    await DB.load('ALBUM').catch(() => {});   // menu cần danh sách album
    App.buildNav();
    Music.init();
    Search.init();
    window.addEventListener('hashchange', () => { App.closeDrawer(); route(); Music.sync(); });
    await route();
    if (window.Outbox) Outbox.resume();   // còn thay đổi lưu nền chưa gửi xong (tắt app giữa chừng) → gửi tiếp
    if (window.Cal) Cal.init();   // nhắc lịch (js/cal.js): kiểm tra mỗi 20 giây khi app đang mở
    if (fast) {
      API.me().then(u => {
        lsSet(ME_KEY, u);
        if (JSON.stringify(u) === JSON.stringify(App.user)) return;
        App.user = u;   // quyền vừa được đổi → dựng lại menu và trang đang xem
        App.buildNav(); route(true);
      }).catch(async e => {
        if (e.code !== 'NOT_ALLOWED') return;   // mất mạng: vẫn dùng dữ liệu đã lưu trên máy
        await DB.wipe(); try { localStorage.removeItem(ME_KEY); } catch (er) { /* bỏ qua */ }
        failStart(e);
      });
    }
    // Trang "Người dùng trực tuyến": app đang mở trên màn hình (không khoá PIN) báo máy chủ 2 phút/lần; mọi lần gọi máy chủ khác cũng tính
    let pingAt = Date.now();
    const ping = () => {
      if (document.hidden || Lock.locked || !navigator.onLine || Date.now() - pingAt < 60000) return;
      pingAt = Date.now(); API.ping().catch(() => {});
    };
    setInterval(ping, 120000);
    document.addEventListener('visibilitychange', ping);
    setTimeout(() => DB.prefetch(), 1200);   // tải ngầm các mục còn lại
    // Quay lại app sau hơn 5 phút (app để chạy nền trên điện thoại) → cập nhật ngầm trang đang xem
    let hiddenAt = 0;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { hiddenAt = Date.now(); return; }
      if (hiddenAt && Date.now() - hiddenAt > 5 * 60000) { DB.fresh.clear(); DB.track.forEach(t => DB.later(t)); }
    });
  }

  // Cài app (Android/PC) + service worker để chạy như app và mở nhanh
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); App.installPrompt = e; });
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    // Có bản app mới đang chờ → chấm vàng trên nút ⟳, bấm nút để chuyển sang bản mới
    const pending = sw => {
      if (!navigator.serviceWorker.controller) return;
      const b = document.getElementById('update');
      App.pendingSW = sw; b.classList.add('upd'); b.title = 'Có bản app mới — bấm để cập nhật';
    };
    navigator.serviceWorker.register('sw.js').then(reg => {
      if (reg.waiting) pending(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        nw && nw.addEventListener('statechange', () => { if (nw.state === 'installed') pending(nw); });
      });
    }).catch(e => console.warn('SW', e));
    // Chỉ tải lại khi CẬP NHẬT bản mới (không tải lại ở lần mở đầu tiên — tránh cắt ngang lúc đăng nhập)
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloaded) return;
      reloaded = true;
      // Bản app mới: đợi gửi xong thay đổi đang lưu nền rồi mới tải lại (hàng đợi vẫn giữ trên máy nếu đang lỗi)
      const go = () => { if (window.Outbox) Outbox.quiet = true; location.reload(); };
      if (window.Outbox && Outbox.pending()) Outbox.idle().then(go); else go();
    });
  }

  // Chiều cao thật của thanh trên / vùng chào (trang chủ) / chân trang → biến CSS cho main (min-height): trang ngắn thì chân trang
  // vẫn sát đáy màn hình, không dư khoảng trống, không làm trang phải cuộn
  // Trang chủ: thanh tiêu đề trong suốt trên ảnh đầu trang (css) — cuộn xuống thì hiện lại nền màu cho chữ dễ đọc.
  // Thanh tiêu đề cửa sổ (app đã cài trên máy tính / thanh trạng thái điện thoại) theo màu theme-color: trên ảnh thì đổi màu sẫm
  // giống mép trên ảnh cho liền một khối, trang khác / đã cuộn thì về màu chính.
  const topBar = document.querySelector('.top'), tcMeta = document.querySelector('meta[name="theme-color"]'), TC = tcMeta && tcMeta.content;
  App.topTint = () => {
    const a = App.accent(), solid = window.scrollY > 4, tc = !solid && document.querySelector('#hero:not([hidden]) .hero-img') ? a.dk : (a.k ? a.p : TC);
    topBar.classList.toggle('solid', solid);
    if (tcMeta && tcMeta.content !== tc) tcMeta.content = tc;
  };
  window.addEventListener('scroll', App.topTint, { passive: true });
  App.topTint();
  const sizeVars = () => {
    const st = document.documentElement.style, top = document.querySelector('.top'), hero = document.getElementById('hero'), foot = document.getElementById('foot');
    st.setProperty('--top-h', (top ? top.offsetHeight : 54) + 'px');
    // vùng chào trang chủ kéo lên dưới thanh trên (margin-top âm) → chỉ tính phần thật sự chiếm chỗ
    st.setProperty('--hero-h', (hero && !hero.hidden ? hero.offsetHeight + (parseFloat(getComputedStyle(hero).marginTop) || 0) : 0) + 'px');
    st.setProperty('--foot-h', (foot && getComputedStyle(foot).display !== 'none' ? foot.offsetHeight + (parseFloat(getComputedStyle(foot).marginTop) || 0) : 0) + 'px');
  };
  if (window.ResizeObserver) { const ro = new ResizeObserver(sizeVars); ['.top', '#hero', '#foot'].forEach(s => { const el = document.querySelector(s); if (el) ro.observe(el); }); }
  window.addEventListener('resize', sizeVars);
  sizeVars();

  start();
})();
