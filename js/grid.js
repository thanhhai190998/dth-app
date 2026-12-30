// =====================================================================
//  BẢNG KIỂU MS ACCESS cho danh sách
//   • Mỗi dòng 1 bản ghi, mỗi cột 1 trường; tô màu xen kẽ; tiêu đề + cột đầu đứng yên khi cuộn.
//   • Nút "Cột": chọn cột hiện / ẩn, đổi thứ tự (lưu theo từng máy: localStorage 'pwa-cols|<bảng>').
//     Kéo mép tiêu đề để đổi độ rộng cột ('pwa-colw|<bảng>').
//   • Bấm tiêu đề để sắp xếp; nút phễu ở tiêu đề → lọc cột đó: chọn nhiều giá trị (kèm số lượng),
//     dòng chứa chữ, khoảng ngày / số. Nhiều cột lọc cùng lúc (điều kiện "và").
//   • Chỉ vẽ các dòng đang thấy → hàng nghìn dòng vẫn cuộn mượt. (Chép từ app Phòng TCXL.)
//  Cột mặc định: schema list.tcols; độ rộng: field.w hoặc theo kiểu cột.
//  Bộ lọc (st.flt): { <cột>: { vals: [giá trị thô], q: 'chữ', from, to } } — giá trị thô của cột tham chiếu là mã.
// =====================================================================
(function () {
  const esc = U.esc, enc = encodeURIComponent;
  const G = (window.Grid = {});
  const TT = () => SCHEMA.tables;
  const ls = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* bỏ qua */ } }
  };
  const RH = 36;   // chiều cao 1 dòng (px) — cố định để biết dòng nào đang thấy
  const isDate = f => f && /^(date|datetime|expiry)$/.test(f.t);
  const isNum = f => f && /^(number|price)$/.test(f.t);
  const EMPTY = (G.EMPTY = '\u0000');   // khoá của giá trị trống trong bộ lọc
  G.short = l => String(l || '').replace(/\s*\(.*\)$/, '');   // "Gói thầu (Restart Phase)" → "Gói thầu"

  // ---------- Cột ----------
  G.allCols = t => {
    const def = TT()[t], out = def.fields.filter(f => !f.enc).map(f => ({ n: f.n, l: f.s || G.short(f.l), f }));   // f.s = nhãn ngắn
    if (def.badge) { const bl = (def.list || {}).badgeLabel || 'Trạng thái'; out.push({ n: '_badge', l: bl, f: { n: '_badge', t: 'badge', l: bl } }); }
    return out;
  };
  G.defaults = (t, view) => {   // view = { key, tcols }: kiểu xem riêng (vd bảng Tổng quan) — bộ cột, độ rộng lưu riêng
    const def = TT()[t], L = def.list || {}, all = G.allCols(t).map(c => c.n);
    const pick = (view && view.tcols) || L.tcols || [L.lead, ...(L.cols || []), L.sort].concat(def.fields.filter(f => f.req && !/^(image|file)$/.test(f.t)).map(f => f.n));
    return [...new Set(pick.filter(n => n && all.includes(n)))];
  };
  G.visible = (t, view) => {
    const all = G.allCols(t).map(c => c.n);
    let saved = ls.get('pwa-cols|' + vk(t, view), null);
    // Bảng có thêm cột mới (list.newCols) sau khi người dùng đã chọn cột → nối các cột đó vào cuối bộ đã lưu
    // (hoặc ngay sau cột newCols.after nếu cột đó đang hiện), chỉ 1 lần
    const nc = !view && (TT()[t].list || {}).newCols, vkey = 'pwa-colsv|' + vk(t, view);
    if (nc && saved && (ls.get(vkey, 1) < nc.v)) {
      const add = nc.cols.filter(n => !saved.includes(n)), at = nc.after ? saved.indexOf(nc.after) + 1 : 0;
      saved = at ? [...saved.slice(0, at), ...add, ...saved.slice(at)] : [...saved, ...add]; ls.set('pwa-cols|' + vk(t, view), saved);
    }
    if (nc && (ls.get(vkey, 1) < nc.v)) ls.set(vkey, nc.v);
    const v = (saved || G.defaults(t, view)).filter(n => all.includes(n));
    return v.length ? v : G.defaults(t, view);
  };
  const WIDTH = { date: 106, datetime: 140, expiry: 106, number: 92, price: 120, ref: 130, enum: 132, longtext: 240, url: 170, email: 190, phone: 120, file: 70, image: 70, badge: 120 };
  // Độ rộng: người dùng đã kéo → theo đó; không thì theo kiểu cột / field.w, nới ra cho đủ chữ tiêu đề (tối đa 260 px)
  G.width = (t, c, view) => (ls.get('pwa-colw|' + vk(t, view), {})[c.n])
    || Math.max((c.f.ref === 'Danh_Ba' ? 30 : 0) + (c.f.w || WIDTH[c.f.t] || (c.n === 'STT' ? 70 : 150)), Math.min(260, Math.round(String(c.l).length * 6.8) + 42));
  const colOf = (t, n) => G.allCols(t).find(c => c.n === n);
  const vk = (t, view) => (view && view.key) || t;   // khoá lưu bộ cột / độ rộng: theo kiểu xem hoặc theo bảng
  G.colsOf = (t, view) => G.visible(t, view).map(n => colOf(t, n)).filter(Boolean);   // cột đang hiện (đối tượng cột)

  // ---------- Giá trị ô ----------
  // Khoá lọc của 1 ô (mảng — cột chọn nhiều có nhiều giá trị); trống → EMPTY
  G.keys = (t, r, n) => {
    if (n === '_badge') { const b = DB.badge(t, r); return [b && b.text ? b.text : EMPTY]; }
    const f = DB.field(t, n), v = DB.val(t, r, n);
    if (f && f.multi) { const a = U.splitList(v); return a.length ? a : [EMPTY]; }
    if (f && /^(file|image)$/.test(f.t)) return [v ? 'có' : EMPTY];
    const s = v == null ? '' : String(v).trim();
    return [s === '' ? EMPTY : isDate(f) ? U.isoOf(s) || s : s];
  };
  G.label = (t, n, k) => {
    if (k === EMPTY) return '(trống)';
    const f = DB.field(t, n);
    if (f && f.t === 'ref') { const rr = DB.get(f.ref, k); return rr ? DB.title(f.ref, rr) : k; }
    if (isDate(f)) return U.fmtDate(k);
    if (f && /^(file|image)$/.test(f.t)) return 'Có file';
    return k;
  };
  G.text = (t, r, n) => G.keys(t, r, n).filter(k => k !== EMPTY).map(k => G.label(t, n, k)).join(', ');
  // Giá trị trạng thái → màu nhãn (nhìn màu biết ngay, không phải đọc chữ)
  const PILL = { 'Đang xử lý': 'info', 'Hoàn thành': 'ok', 'Đã xử lý': 'ok', 'Đã chuyển': 'muted', 'Đang hoạt động': 'ok', 'Dừng hoạt động': 'muted',
    'Thu': 'ok', 'Chi': 'bad', 'Họ đang nợ mình': 'bad', 'Mình đang nợ họ': 'warn', 'Đã tất toán': 'ok',
    'Đang đánh giá': 'info', 'Chờ nhà thầu bổ sung': 'muted', 'Đang trình ký': 'warn', 'Đã phát hành': 'ok', 'Chấp thuận': 'ok', 'Yêu cầu làm rõ': 'warn', 'Không chấp thuận': 'bad' };
  const OUT = { A: 'ok', B: 'info', C: 'bad', D: 'muted', E: 'muted' };   // trạng thái trả lời (Out), như nhãn ở trang tài liệu đi
  G.cell = (t, r, n) => {
    if (n === '_badge') return Views.badgeHtml(DB.badge(t, r));
    const f = DB.field(t, n), L = TT()[t].list || {};
    // Gói thầu: thẻ màu riêng từng gói; người: ô tròn chữ cái đầu; trạng thái: nhãn màu; danh mục: chấm màu
    if (f && f.t === 'ref' && r && (f.ref === 'Danh_sach_goi_thau' || f.ref === 'Danh_Ba')) {
      const s = G.text(t, r, n); if (!s) return '';
      if (f.ref === 'Danh_Ba') return `<span class="gper"><i style="--tc:${Views.toneOf(s)}">${esc(Views.initials(s))}</i><span>${esc(s)}</span></span>`;
      const c = `style="--tc:${Views.toneOf(s.slice(0, 5))}"`;
      return s.length <= 8 ? `<span class="gtag" ${c}>${esc(s)}</span>` : `<span class="gdot" ${c}></span>${esc(s)}`;
    }
    if (n === 'Out_Status' || (t === 'Document_no_Out' && n === 'Status')) return G.text(t, r, n).split(', ').filter(Boolean).map(s => `<span class="badge ${OUT[s.charAt(0)] || 'muted'}">${esc(s)}</span>`).join(' ');
    if (f && /^(enum|text)$/.test(f.t) && !f.enc) {
      const s = G.text(t, r, n);
      if (PILL[s]) return `<span class="badge ${PILL[s]}">${esc(s)}</span>`;
      if (f.t === 'enum' && s && n === L.group || (f.t === 'enum' && f.other && s && n === 'DanhMuc')) return `<span class="gdot" style="--tc:${Views.toneOf(s)}"></span>${esc(s)}`;
    }
    if (f && L.sumSplit && n === L.sum && L.sumSplit.length === 3) {   // thu / chi: dấu + − và màu theo loại
      const k = r[L.sumSplit[0]]; if (k === L.sumSplit[1] || k === L.sumSplit[2]) return `<b class="gamt ${k === L.sumSplit[1] ? 'ok' : 'bad'}">${k === L.sumSplit[1] ? '+' : '−'} ${DB.show(t, r, n, true)}</b>`;
    }
    if (f && /^(file|image)$/.test(f.t)) return r[n] ? `<span class="gfile">${Icon('file', 'sm')}</span>` : '';
    if (f && f.plain) return esc(DB.val(t, r, n) ?? '');
    if (f && (f.t === 'url' || f.t === 'email')) return DB.show(t, r, n);   // link / email bấm được (bấm vào link không mở trang chi tiết)
    return String(DB.show(t, r, n, true) || '').replace(/<br>/g, ' ');
  };
  const sortVal = (t, r, n) => {
    const f = DB.field(t, n);
    if (isNum(f)) { const v = DB.val(t, r, n); return v === '' || v == null ? null : U.num(v); }
    if (isDate(f)) return (f.t === 'datetime' ? U.toLocalInput(DB.val(t, r, n)) : U.isoOf(DB.val(t, r, n))) || null;   // ngày giờ: so cả giờ
    const s = G.text(t, r, n); return s === '' ? null : s;
  };
  G.sort = (t, rows, n, dir) => {
    const f = DB.field(t, n), num = isNum(f);
    const vals = new Map(rows.map(r => [r, sortVal(t, r, n)]));
    return rows.slice().sort((a, b) => {
      const x = vals.get(a), y = vals.get(b);
      if (x == null || y == null) return x == null && y == null ? 0 : x == null ? 1 : -1;   // trống luôn ở cuối
      return (num ? x - y : String(x).localeCompare(String(y), 'vi', { numeric: true })) * dir;
    });
  };

  // ---------- Lọc ----------
  const pass = (t, r, n, c) => {
    const f = DB.field(t, n);
    if (c.vals && c.vals.length) { const ks = G.keys(t, r, n); if (!ks.some(k => c.vals.includes(k))) return false; }
    if (c.q && !U.match(G.text(t, r, n), c.q)) return false;
    if (c.from || c.to) {
      if (isNum(f)) { const v = DB.val(t, r, n); if (v === '' || v == null) return false; const x = U.num(v); if (c.from !== '' && c.from != null && x < U.num(c.from)) return false; if (c.to !== '' && c.to != null && x > U.num(c.to)) return false; }
      else { const v = U.isoOf(DB.val(t, r, n)); if (!v || (c.from && v < c.from) || (c.to && v > c.to)) return false; }
    }
    return true;
  };
  G.active = flt => Object.keys(flt || {}).filter(n => { const c = flt[n]; return c && ((c.vals && c.vals.length) || c.q || c.from || c.to); });
  G.apply = (t, rows, flt, skip) => G.active(flt).filter(n => n !== skip).reduce((rs, n) => rs.filter(r => pass(t, r, n, flt[n])), rows);
  G.summary = (t, n, c) => {
    const f = DB.field(t, n), parts = [];
    if (c.vals && c.vals.length) parts.push(c.vals.slice(0, 2).map(k => G.label(t, n, k)).join(', ') + (c.vals.length > 2 ? ` +${c.vals.length - 2}` : ''));
    if (c.q) parts.push(`chứa "${c.q}"`);
    if (c.from || c.to) {
      const fm = v => isDate(f) ? U.fmtDate(v) : U.int(v);
      parts.push(c.from && c.to ? `${fm(c.from)} → ${fm(c.to)}` : c.from ? 'từ ' + fm(c.from) : 'đến ' + fm(c.to));
    }
    return parts.join(' · ');
  };

  // ---------- Vẽ bảng ----------
  // o: { t, rows (đã lọc tìm kiếm / thời gian), st (giữ sort, flt, top), onFilter(), base() → dòng trước lọc cột (đếm giá trị) }
  G.mount = (wrap, o) => {
    const { t, st } = o;
    const cols = G.visible(t, o.view).map(n => colOf(t, n)).filter(Boolean);
    let rows = G.apply(t, o.rows, st.flt);
    if (st.sort && st.sort.n && cols.concat(G.allCols(t)).some(c => c.n === st.sort.n)) rows = G.sort(t, rows, st.sort.n, st.sort.dir);
    const widths = cols.map(c => G.width(t, c, o.view)), total = widths.reduce((a, b) => a + b, 0);
    wrap.innerHTML = `<table class="dt" style="min-width:${total}px"><colgroup>${widths.map(w => `<col style="width:${w}px">`).join('')}</colgroup>
      <thead><tr>${cols.map((c, i) => {
        const s = st.sort && st.sort.n === c.n ? st.sort.dir : 0, on = G.active(st.flt).includes(c.n);
        return `<th data-n="${esc(c.n)}" class="${on ? 'fon' : ''}" title="${esc(c.f.l || c.l)}"><button type="button" class="th-l" data-sort>${esc(c.l)}${s ? Icon(s > 0 ? 'sortup' : 'sortdown', 'sm') : ''}</button>
          <button type="button" class="th-f" data-flt aria-label="Lọc cột ${esc(c.l)}">${Icon('filter', 'sm')}</button><span class="th-r" data-rz="${i}"></span></th>`;
      }).join('')}</tr></thead><tbody></tbody></table>
      ${rows.length ? '' : `<div class="gempty">${o.empty || 'Không có dòng nào khớp'}</div>`}`;
    const tb = wrap.querySelector('tbody'), kf = DB.keyField(t);
    let f0 = -1, f1 = -1, rh = RH;
    // Cột mang tên bản ghi → chữ đậm; vạch màu đầu dòng + ngày hạn tô màu khi quá hạn / sắp tới hạn
    const smp = rows.slice(0, 6), nameCol = smp.length ? (cols.find(c => c.n !== '_badge' && smp.every(r => G.text(t, r, c.n) === String(DB.title(t, r) || '').trim())) || {}).n : null;
    const cls = (r, c, b) => [isNum(c.f) && 'num', c.n === nameCol && 'gname', c.n === 'Deadline' && b && /^(bad|warn)$/.test(b.cls) && !/^Trễ/.test(b.text) && 'd' + b.cls].filter(Boolean).join(' ');
    const rowHtml = (r, i) => {
      const b = DB.badge(t, r);
      return `<tr data-k="${esc(String(r[kf]))}" class="${i % 2 ? 'odd' : ''}${b && b.cls === 'bad' ? ' bad' : ''}"${b && /^(bad|warn)$/.test(b.cls) && /hạn|^Quá|^Còn/i.test(b.text) ? ` data-tone="${b.cls}"` : ''}>${cols.map(c => {
        const h = G.cell(t, r, c.n);
        return `<td${c.n === '_badge' ? '' : ` title="${esc(G.text(t, r, c.n))}"`}${(x => x ? ` class="${x}"` : '')(cls(r, c, b))}>${h}</td>`;
      }).join('')}</tr>`;
    };
    const paint = force => {
      const top = wrap.scrollTop, h = wrap.clientHeight;
      const a = Math.max(0, Math.floor(top / rh) - 12), z = Math.min(rows.length, Math.ceil((top + h) / rh) + 12);
      if (!force && a === f0 && z === f1) return;
      f0 = a; f1 = z;
      const sp = n => n > 0 ? `<tr class="gsp" style="height:${n * rh}px"><td colspan="${cols.length}"></td></tr>` : '';
      tb.innerHTML = sp(a) + rows.slice(a, z).map((r, j) => rowHtml(r, a + j)).join('') + sp(rows.length - z);
    };
    // Vẽ ngay khi cuộn (trình duyệt đã gộp sự kiện cuộn theo khung hình; khoảng dòng không đổi thì không vẽ lại)
    wrap.onscroll = () => { st.top = wrap.scrollTop; st.left = wrap.scrollLeft; paint(); };
    // Tạm cao hết chỗ trống → vẽ (khoảng trống trên dưới cho đủ chiều cao) → về đúng vị trí cuộn cũ → thu chiều cao vừa nội dung
    G.fit(wrap, true);
    paint(true);
    wrap.scrollTop = st.top || 0; wrap.scrollLeft = st.left || 0;
    paint(true);
    // Chiều cao dòng thật (theo font / màn hình) → tính lại khoảng trống trên dưới cho khớp
    const tr0 = tb.querySelector('tr[data-k]');
    if (tr0 && Math.abs(tr0.getBoundingClientRect().height - rh) > 0.3) { rh = tr0.getBoundingClientRect().height; paint(true); }
    G.fit(wrap); paint(true);
    // Bấm dòng → chi tiết (o.go(khoá dòng): mở trang khác, vd bảng ghép Transmittal → trang transmittal)
    tb.onclick = e => { const tr = e.target.closest('tr[data-k]'); if (tr && !e.target.closest('a')) location.hash = o.go ? o.go(tr.dataset.k) : '#/r/' + t + '/' + enc(tr.dataset.k); };
    // Tiêu đề: sắp xếp / lọc / kéo đổi độ rộng
    wrap.querySelectorAll('th').forEach(th => {
      const n = th.dataset.n;
      th.querySelector('[data-sort]').onclick = () => {
        st.sort = st.sort && st.sort.n === n ? { n, dir: -st.sort.dir } : { n, dir: isDate(DB.field(t, n)) ? -1 : 1 };
        st.top = 0; G.mount(wrap, o);
      };
      th.querySelector('[data-flt]').onclick = e => { e.stopPropagation(); G.filterPop(th, t, n, o); };
    });
    wrap.querySelectorAll('[data-rz]').forEach(hd => hd.onpointerdown = e => {
      e.preventDefault(); e.stopPropagation();
      const i = +hd.dataset.rz, col = wrap.querySelectorAll('col')[i], x0 = e.clientX, w0 = widths[i], tbl = wrap.querySelector('table');
      const mv = ev => { widths[i] = Math.max(56, w0 + ev.clientX - x0); col.style.width = widths[i] + 'px'; tbl.style.minWidth = widths.reduce((a, b) => a + b, 0) + 'px'; };
      const up = () => {
        removeEventListener('pointermove', mv); removeEventListener('pointerup', up);
        const m = ls.get('pwa-colw|' + vk(t, o.view), {}); m[cols[i].n] = Math.round(widths[i]); ls.set('pwa-colw|' + vk(t, o.view), m);
      };
      addEventListener('pointermove', mv); addEventListener('pointerup', up);
    });
    return rows;
  };
  // Bảng cao vừa màn hình (cuộn trong bảng, tiêu đề đứng yên); chừa thanh menu dưới trên điện thoại
  // Chiều cao bảng: luôn kéo tới sát chân trang (giống bảng dữ liệu MS Access) — ít dòng thì phần dưới bảng để trống,
  // chân trang đứng yên ở đáy màn hình, không nhảy lên khi lọc còn vài dòng (user chốt 17/10).
  // Máy tính: chừa chỗ cho chân trang (thấy ngay, không phải cuộn trang); điện thoại: chừa thanh menu dưới, chân trang nằm dưới cùng.
  G.fit = (wrap, full) => {   // full: giữ tham số cho chỗ gọi cũ (nay luôn cao hết chỗ trống)
    if (!wrap.isConnected) return;
    const bn = document.getElementById('bnav'), bh = bn && getComputedStyle(bn).display !== 'none' ? bn.offsetHeight : 0;
    const foot = document.getElementById('foot'), fh = !bh && foot && foot.offsetParent ? foot.offsetHeight + (parseFloat(getComputedStyle(foot).marginTop) || 0) : 0;
    const main = wrap.closest('main'), pb = main ? parseFloat(getComputedStyle(main).paddingBottom) || 0 : 0;
    const top = wrap.getBoundingClientRect().top + window.scrollY;
    const avail = Math.max(260, window.innerHeight - top - bh - fh - pb - 2);
    wrap.style.height = avail + 'px';
    // Máy tính: trang vẫn dài hơn màn hình (lề / chân trang tính thiếu) → bớt đúng phần lố để không phải cuộn trang
    if (!full && !bh) { const over = document.documentElement.scrollHeight - window.innerHeight; if (over > 0) wrap.style.height = Math.max(160, wrap.offsetHeight - over) + 'px'; }
  };
  let rzT = null;
  window.addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => document.querySelectorAll('.gwrap').forEach(w => { G.fit(w); w.dispatchEvent(new Event('scroll')); }), 120); });

  // ---------- Ô lọc của 1 cột ----------
  G.closePop = () => { document.querySelectorAll('.gpop, .gpop-bg').forEach(e => e.remove()); };
  G.filterPop = (th, t, n, o) => {
    G.closePop();
    const st = o.st, f = DB.field(t, n) || { t: n === '_badge' ? 'badge' : 'text' }, cur = Object.assign({}, st.flt[n] || {});
    const range = isDate(f) || isNum(f);
    // Đếm giá trị trên các dòng đã qua các bộ lọc KHÁC (giống Excel)
    const base = G.apply(t, o.rows, st.flt, n), cnt = new Map();
    if (!range) base.forEach(r => G.keys(t, r, n).forEach(k => cnt.set(k, (cnt.get(k) || 0) + 1)));
    const keys = [...cnt.keys()].sort((a, b) => a === EMPTY ? 1 : b === EMPTY ? -1 : (f.opts && f.opts.includes(a) && f.opts.includes(b) ? f.opts.indexOf(a) - f.opts.indexOf(b)
      : G.label(t, n, a).localeCompare(G.label(t, n, b), 'vi', { numeric: true })));
    const sel = new Set(cur.vals || []);
    const bg = document.createElement('div'); bg.className = 'gpop-bg';
    const pop = document.createElement('div'); pop.className = 'gpop';
    const dl = isDate(f) ? ['Cũ → mới', 'Mới → cũ'] : isNum(f) ? ['Nhỏ → lớn', 'Lớn → nhỏ'] : ['A → Z', 'Z → A'];
    pop.innerHTML = `<div class="gp-h"><b>${esc(G.short(f.l || 'Trạng thái'))}</b><button type="button" class="ibtn3" data-x aria-label="Đóng">${Icon('x', 'sm')}</button></div>
      <div class="gp-sort"><button type="button" class="btn sm ghost" data-s="1">${Icon('sortup', 'sm')}${dl[0]}</button><button type="button" class="btn sm ghost" data-s="-1">${Icon('sortdown', 'sm')}${dl[1]}</button></div>
      ${range ? `<div class="gp-rng"><label>Từ ${isDate(f) ? Views.dateInput('data-from', cur.from || '') : `<input type="number" step="any" data-from value="${esc(cur.from ?? '')}">`}</label>
          <label>Đến ${isDate(f) ? Views.dateInput('data-to', cur.to || '') : `<input type="number" step="any" data-to value="${esc(cur.to ?? '')}">`}</label></div>`
        : `<label class="lsearch gp-q">${Icon('search')}<input type="search" placeholder="Tìm giá trị…" value="${esc(cur.q || '')}" data-q></label>
          <div class="gp-list" data-list></div><div class="gp-more muted small" data-more></div>`}
      <div class="gp-f"><button type="button" class="btn sm ghost" data-clear>Xoá lọc cột</button><button type="button" class="btn sm" data-ok>${Icon('check', 'sm')}Lọc</button></div>`;
    document.body.append(bg, pop);
    if (range && isDate(f)) Views.dates(pop);
    const q$ = s => pop.querySelector(s);
    // Danh sách giá trị có ô tick (tối đa 300 dòng; gõ để tìm giá trị khác)
    const drawList = () => {
      const box = q$('[data-list]'); if (!box) return;
      const qv = q$('[data-q]').value.trim();
      const ks = qv ? keys.filter(k => U.match(G.label(t, n, k), qv)) : keys, show = ks.slice(0, 300);
      const allOn = show.length && show.every(k => sel.has(k));
      box.innerHTML = (show.length ? `<label class="gp-it all"><input type="checkbox" data-all ${allOn ? 'checked' : ''}><span>(Chọn tất cả${qv ? ' đang tìm' : ''})</span></label>` : '<div class="muted small">Không có giá trị nào khớp</div>')
        + show.map((k, i) => `<label class="gp-it"><input type="checkbox" data-i="${i}" ${sel.has(k) ? 'checked' : ''}><span>${esc(G.label(t, n, k))}</span><i>${U.int(cnt.get(k))}</i></label>`).join('');
      q$('[data-more]').textContent = ks.length > show.length ? `Còn ${U.int(ks.length - show.length)} giá trị khác — gõ để tìm` : (qv && !ks.length ? '' : '');
      // Ô tick trỏ tới giá trị theo số thứ tự — không ghi giá trị vào thuộc tính HTML: trình duyệt đổi ký tự ô trống (\u0000)
      // thành \uFFFD và \r\n thành \n → giá trị đọc lại bị sai, bỏ tick "(trống)" không được
      box.querySelectorAll('[data-i]').forEach(c => c.onchange = () => { const k = show[+c.dataset.i]; if (c.checked) sel.add(k); else sel.delete(k); drawList(); });
      const all = box.querySelector('[data-all]'); if (all) all.onchange = () => { show.forEach(k => all.checked ? sel.add(k) : sel.delete(k)); drawList(); };
    };
    if (!range) { const qi = q$('[data-q]'); qi.oninput = drawList; drawList(); }
    // Vị trí: dưới tiêu đề cột (máy tính) / tấm dưới đáy (điện thoại)
    const place = () => {
      if (innerWidth < 640) { pop.classList.add('sheet'); return; }
      const rc = th.getBoundingClientRect(), w = pop.offsetWidth;
      pop.style.left = Math.max(8, Math.min(innerWidth - w - 8, rc.left)) + 'px';
      pop.style.top = Math.min(rc.bottom + 4, innerHeight - pop.offsetHeight - 8) + 'px';
    };
    place();
    const done = () => { G.closePop(); st.top = 0; o.onFilter(); };
    const close = () => G.closePop();
    bg.onclick = close; q$('[data-x]').onclick = close;
    pop.addEventListener('keydown', e => { if (e.key === 'Escape') close(); if (e.key === 'Enter' && e.target.matches('input')) q$('[data-ok]').click(); });
    pop.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { st.sort = { n, dir: +b.dataset.s }; done(); });
    q$('[data-clear]').onclick = () => { delete st.flt[n]; done(); };
    q$('[data-ok]').onclick = () => {
      const c = {};
      if (range) {
        const fr = q$('[data-from]').value, to = q$('[data-to]').value;
        if (pop.querySelector('.dinp.bad')) return U.toast('Ngày chưa đúng dạng dd/mm/yyyy', 'err');
        if (fr !== '') c.from = fr; if (to !== '') c.to = to;
      } else {
        const qv = q$('[data-q]').value.trim();
        if (sel.size) c.vals = [...sel];
        else if (qv) c.q = qv;   // không tick giá trị nào mà có gõ chữ → lọc dòng chứa chữ đó
      }
      if (Object.keys(c).length) st.flt[n] = c; else delete st.flt[n];
      done();
    };
    setTimeout(() => (q$('[data-q]') || q$('[data-ok]')).focus(), 30);
  };

  // ---------- Chọn cột ----------
  G.chooser = (t, onDone, view) => {
    const all = G.allCols(t);
    // ord = thứ tự mọi cột (cột đang hiện trước); on = cột được tick. Tick / bỏ tick không làm cột nhảy chỗ;
    // mũi tên đổi chỗ với cột đang hiện liền trên / dưới. Lưu: các cột được tick theo thứ tự ord.
    const vis0 = G.visible(t, view);
    let ord = [...vis0, ...all.map(c => c.n).filter(n => !vis0.includes(n))], on = new Set(vis0);
    const wrap = document.createElement('div'); wrap.className = 'modal-bg';
    const paint = () => {
      const keep = wrap.querySelector('.gc-list'), top = keep ? keep.scrollTop : 0;   // vẽ lại mà không nhảy về đầu danh sách
      const shown = ord.filter(n => on.has(n));
      wrap.innerHTML = `<div class="modal gcols"><h3>${Icon('cols')} Chọn cột hiển thị</h3>
        <p class="muted small">Tick để hiện cột, dùng mũi tên để đổi thứ tự. Lưu trên máy này.</p>
        <div class="gc-list">${ord.map(n => { const c = all.find(x => x.n === n), ck = on.has(n), i = shown.indexOf(n);
          return `<div class="gc-it ${ck ? 'on' : ''}"><label><input type="checkbox" data-c="${esc(n)}" ${ck ? 'checked' : ''}><span>${esc(c.f.l || c.l)}</span></label>
            ${ck ? `<button type="button" class="ibtn3" data-up="${esc(n)}" ${i === 0 ? 'disabled' : ''} aria-label="Lên">${Icon('sortup', 'sm')}</button>
              <button type="button" class="ibtn3" data-dn="${esc(n)}" ${i === shown.length - 1 ? 'disabled' : ''} aria-label="Xuống">${Icon('sortdown', 'sm')}</button>` : ''}</div>`; }).join('')}</div>
        <div class="row-end"><button type="button" class="btn ghost" data-def>Mặc định</button><button type="button" class="btn" data-ok>${Icon('check', 'sm')}Xong</button></div></div>`;
      wrap.querySelector('.gc-list').scrollTop = top;
      wrap.querySelectorAll('[data-c]').forEach(c => c.onchange = () => {
        const n = c.dataset.c;
        if (c.checked) on.add(n); else if (on.size > 1) on.delete(n);   // luôn còn ít nhất 1 cột
        paint();
      });
      // Đổi chỗ với cột đang hiện liền trên / dưới (bỏ qua cột ẩn ở giữa)
      const mv = (n, d) => {
        const s = ord.filter(x => on.has(x)), i = s.indexOf(n), m = s[i + d]; if (!m) return;
        const a = ord.indexOf(n), b = ord.indexOf(m); [ord[a], ord[b]] = [ord[b], ord[a]]; paint();
      };
      wrap.querySelectorAll('[data-up]').forEach(b => b.onclick = () => mv(b.dataset.up, -1));
      wrap.querySelectorAll('[data-dn]').forEach(b => b.onclick = () => mv(b.dataset.dn, 1));
      wrap.querySelector('[data-def]').onclick = () => {
        const d = G.defaults(t, view); ord = [...d, ...all.map(c => c.n).filter(n => !d.includes(n))]; on = new Set(d);
        ls.set('pwa-colw|' + vk(t, view), null); paint();
      };
      wrap.querySelector('[data-ok]').onclick = () => { ls.set('pwa-cols|' + vk(t, view), ord.filter(n => on.has(n))); wrap.remove(); onDone(); };
    };
    wrap.onclick = e => { if (e.target === wrap) wrap.remove(); };
    paint(); document.body.appendChild(wrap);
  };

  // ---------- Xuất Excel: đúng các cột đang hiện, các dòng đang lọc / sắp xếp; ngày là ngày thật, số / tiền là số ----------
  // ExcelJS (cdnjs) chỉ tải khi bấm Xuất Excel lần đầu. o: { name (tên file / sheet), view }
  const XLIB = 'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js';
  let xlibP = null;
  const xlib = () => xlibP || (xlibP = new Promise((ok, no) => {
    if (window.ExcelJS) return ok(window.ExcelJS);
    const s = document.createElement('script');
    s.src = XLIB; s.crossOrigin = 'anonymous';
    s.onload = () => ok(window.ExcelJS);
    s.onerror = () => { xlibP = null; s.remove(); no(new Error('Không tải được thư viện Excel — kiểm tra kết nối mạng rồi thử lại')); };
    document.head.appendChild(s);
  }));
  G.xlsx = async (t, rows, o = {}) => {
    const ExcelJS = await xlib(), cols = G.colsOf(t, o.view), name = String(o.name || TT()[t].label || 'Bang');
    const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet(name.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31), { views: [{ state: 'frozen', ySplit: 1 }] });
    ws.columns = cols.map(c => ({ header: c.f.l || c.l, key: c.n, width: Math.max(6, Math.round(G.width(t, c, o.view) / 7)) }));
    rows.forEach(r => ws.addRow(Object.fromEntries(cols.map(c => {
      if (c.n === '_badge') { const b = DB.badge(t, r); return [c.n, b ? b.text : '']; }
      const f = c.f, v = DB.val(t, r, c.n);
      if (isDate(f)) {   // ngày thật (giữ giờ của cột ngày giờ); "Không thời hạn" giữ chữ
        const d = U.parseDate(v);
        return [c.n, d ? new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), f.t === 'datetime' ? d.getHours() : 0, f.t === 'datetime' ? d.getMinutes() : 0)) : (v || '')];
      }
      if (isNum(f) && v !== '' && v != null && isFinite(U.num(v))) return [c.n, U.num(v)];
      if (/^(file|image)$/.test(f.t)) return [c.n, v ? 'Có file' : ''];
      return [c.n, G.text(t, r, c.n)];
    }))));
    cols.forEach((c, i) => {
      const col = ws.getColumn(i + 1);
      if (isDate(c.f)) col.numFmt = c.f.t === 'datetime' ? 'dd/mm/yyyy hh:mm' : 'dd/mm/yyyy';
      else if (c.f.t === 'price') col.numFmt = '#,##0';
    });
    const h = ws.getRow(1), hex = String(window.APP_CONFIG.primaryColor || '#0089ff').replace('#', '').toUpperCase();
    h.font = { bold: true, color: { argb: 'FFFFFFFF' } }; h.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }; h.height = 30;
    h.eachCell(cell => { cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + hex } }; });
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cols.length } };
    const buf = await wb.xlsx.writeBuffer();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    a.download = name + ' ' + U.fmtDate(U.today()).replace(/\//g, '-') + '.xlsx';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };

  // ---------- Bảng nhỏ trong trang chi tiết (danh sách liên quan, không lọc) ----------
  G.mini = (t, rows, opts = {}) => {
    if (!rows.length) return '<div class="empty">Chưa có dữ liệu</div>';
    const cols = G.visible(t).filter(n => n !== opts.skip).map(n => colOf(t, n)).filter(Boolean);
    const lim = opts.limit && rows.length > opts.limit ? opts.limit : rows.length, kf = DB.keyField(t);
    const L = TT()[t].list || {};
    if (L.sort) rows = G.sort(t, rows, L.sort, L.desc ? -1 : 1);
    return `<div class="gmini"><table class="dt"><colgroup>${cols.map(c => `<col style="width:${G.width(t, c)}px">`).join('')}</colgroup>
      <thead><tr>${cols.map(c => `<th title="${esc(c.f.l || c.l)}"><span class="th-l">${esc(c.l)}</span></th>`).join('')}</tr></thead>
      <tbody>${rows.slice(0, lim).map((r, i) => `<tr class="${i % 2 ? 'odd' : ''}" data-href="#/r/${t}/${enc(String(r[kf]))}">${cols.map(c => `<td${isNum(c.f) ? ' class="num"' : ''} title="${esc(G.text(t, r, c.n))}">${G.cell(t, r, c.n)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
      + (lim < rows.length ? `<button type="button" class="btn ghost lmore" data-more>${Icon('chevron', 'sm')} Hiện thêm · còn ${U.int(rows.length - lim)} ${esc(L.countUnit || 'mục')}</button>` : '');
  };
  // Bấm dòng của bảng nhỏ → chi tiết
  document.addEventListener('click', e => { const tr = e.target.closest('.gmini tr[data-href]'); if (tr && !e.target.closest('a, button, input')) location.hash = tr.dataset.href; });
})();
