// =====================================================================
//  DASHBOARD — số liệu tổng hợp + biểu đồ (không cần thư viện ngoài)
//  Màu biểu đồ: --s1 (xanh dương) / --s2 (cam) đã kiểm tra đạt chuẩn cho người
//  mù màu trên cả nền sáng và tối. Xanh lá/đỏ KHÔNG dùng cho cặp series vì
//  người mù màu đỏ-lục không phân biệt được.
// =====================================================================
(function () {
  const esc = U.esc;
  const D = (window.Dash = { state: {} });
  const can = t => permTableLevel(App.user, t) > 0;

  // ---------------- Định dạng số ----------------
  const nf = (x, d) => new Intl.NumberFormat('vi-VN', { maximumFractionDigits: d }).format(x);
  // Rút gọn: 15.000.000 → "15 tr", 2.500.000 → "2,5 tr", 1.200.000.000 → "1,2 tỷ"
  const compact = v => {
    const n = Math.abs(v), s = v < 0 ? '−' : '';
    if (n >= 1e9) return s + nf(n / 1e9, n < 1e10 ? 1 : 0) + ' tỷ';
    if (n >= 1e6) return s + nf(n / 1e6, n < 1e7 ? 1 : 0) + ' tr';
    if (n >= 1e3) return s + nf(n / 1e3, n < 1e4 ? 1 : 0) + 'k';
    return s + nf(n, 0);
  };
  const pct = x => nf(x, 0) + '%';
  const niceMax = m => {
    if (m <= 0) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(m)));
    for (const f of [1, 2, 4, 6, 8, 10]) if (f * p >= m) return f * p;   // chia đôi vẫn ra số tròn (vạch giữa của trục)
    return 10 * p;
  };

  // ---------------- Thời gian ----------------
  const monthsBack = (n, endOffset = 0) => {
    const a = [], d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - endOffset);
    for (let i = n - 1; i >= 0; i--) { const x = new Date(d); x.setMonth(d.getMonth() - i); a.push(U.month(x)); }
    return a;
  };
  const PERIODS = [
    { v: '1', l: 'Tháng này' }, { v: '3', l: '3 tháng' }, { v: '6', l: '6 tháng' }, { v: '12', l: '12 tháng' }, { v: 'ytd', l: 'Năm nay' }
  ];
  const periodMonths = p => p === 'ytd' ? monthsBack(new Date().getMonth() + 1) : monthsBack(Number(p));
  const prevMonths = p => { const n = periodMonths(p).length; return monthsBack(n, n); };
  const mLabel = m => m.slice(5) + '/' + m.slice(2, 4);

  // So sánh với kỳ trước: up = tăng là tốt hay xấu
  const delta = (cur, prev, upGood) => {
    if (!prev) return null;
    const d = (cur - prev) / Math.abs(prev) * 100;
    if (Math.abs(d) < 0.5) return { t: '≈ như kỳ trước', cls: '' };
    const up = d > 0;
    return { t: (up ? '▲ ' : '▼ ') + pct(Math.abs(d)) + ' so với kỳ trước', cls: up === upGood ? 'good' : 'bad' };
  };

  // ---------------- Thành phần giao diện ----------------
  const filterRow = (key, opts, cur) => `<div class="dfilter" data-fk="${key}">${opts.map(o =>
    `<button type="button" class="chip2 ${o.v === cur ? 'on' : ''}" data-v="${esc(o.v)}">${esc(o.l)}</button>`).join('')}</div>`;
  // Ô số liệu: nhãn trên, số lớn dưới, biểu tượng góc phải. k.ring = 0–100 → vòng tỷ lệ quanh biểu tượng; k.jump → cuộn tới thẻ trong trang
  const ring = (p, ic) => `<span class="kring"><svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="19" class="kr-t"/>${p > 0
    ? `<circle cx="22" cy="22" r="19" class="kr-f" pathLength="100" stroke-dasharray="${Math.min(100, p).toFixed(1)} 100" transform="rotate(-90 22 22)"/>` : ''}</svg>${Icon(ic)}</span>`;
  const tile = k => { const tag = k.href ? 'a' : k.jump ? 'button' : 'div';
    return `<${tag} ${k.href ? `href="${k.href}"` : k.jump ? `type="button" data-jump="${k.jump}"` : ''} class="kcard st ${k.cls || ''}" ${k.c ? `style="--kc:${k.c}"` : ''}>
    <span class="kl">${esc(k.l)}</span>${k.ring != null ? ring(k.ring, k.ic) : `<span class="kic">${Icon(k.ic)}</span>`}
    <span class="kn">${esc(k.v)}${k.u ? `<small>${esc(k.u)}</small>` : ''}</span>${k.delta ? `<span class="kd ${k.delta.cls}">${esc(k.delta.t)}</span>` : ''}</${tag}>`; };
  // Ô đôi: việc chưa xong / đã xong + thanh tiến độ
  const pair = k => { const n = k.open + k.done, p = n ? k.done / n * 100 : 0;
    return `<a class="kcard kpair" href="${k.href}" style="--kc:${k.c}"><span class="kic">${Icon(k.ic)}</span>
    <span class="kp-h"><b>${esc(k.l)}</b><small>${n ? `xong ${nf(k.done, 0)} / ${nf(n, 0)} ${esc(k.u)}` : 'chưa có dữ liệu'}</small></span>
    <span class="kp-n"><span><b>${nf(k.open, 0)}</b> ${esc(k.lo)}</span><span><b>${nf(k.done, 0)}</b> ${esc(k.ld)}</span></span>
    <span class="kp-b" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(p)}" aria-label="${esc(k.l)}: xong ${pct(p)}"><i style="width:${p.toFixed(1)}%"></i></span></a>`; };
  const card = (title, ic, color, body, extra = '', cls = '', o = {}) => `<section class="card dcard ${cls}" style="--gc:${color}${o.order ? `;order:${o.order}` : ''}" ${o.sec ? `data-sec="${o.sec}"` : ''}><div class="dc-h"><span class="gic" style="--gc:${color}">${Icon(ic)}</span>
    <h3>${esc(title)}</h3>${extra}</div>${body}</section>`;
  const none = msg => `<div class="dnone">${Icon('check', 'sm')} ${esc(msg || 'Không có')}</div>`;

  // Xếp thẻ theo hàng trên máy tính (lưới 12 cột): mỗi hàng 2 thẻ, rộng hẹp xen kẽ; lẻ thì thẻ cuối rộng cả hàng. list: [cls => html thẻ]
  const pairs = (list, ws = [[5, 7], [7, 5], [6, 6]]) => list.map((f, i) => f(i === list.length - 1 && i % 2 === 0 ? 'w12' : 'w' + ws[(i >> 1) % ws.length][i % 2])).join('');
  // "FA: For Approval" → mã "FA" + chữ "For Approval"
  const code = s => { const m = String(s).match(/^([A-Z]{1,2})\s*:\s*(.+)$/); return m ? { tag: m[1], text: m[2] } : { text: String(s) }; };

  // Thanh ngang: nhãn + số ở trên, thanh ở dưới; 1 màu (màu thẻ), r.c = màu riêng (trạng thái); bấm được nếu có href
  const bars = (rows, { cls = 's1', fmt = U.int, share = false, lim = 0 } = {}) => {
    if (!rows.length) return none('Không có dữ liệu');
    const max = Math.max(...rows.map(r => r.value), 1), total = rows.reduce((s, r) => s + r.value, 0) || 1;
    const one = r => `<${r.href ? `a href="${r.href}"` : 'div'} class="hb" ${r.c ? `style="--gc:${r.c}"` : ''} ${r.goi ? `data-goi="${esc(r.goi)}"` : ''} title="${esc(r.label + ': ' + fmt(r.value))}">
      <span class="hb-l">${code(r.label).tag ? `<i class="hb-g">${esc(code(r.label).tag)}</i>` : ''}<span>${esc(code(r.label).text)}</span></span>
      <span class="hb-v">${esc(fmt(r.value))}${share ? ` <i>${pct(r.value / total * 100)}</i>` : ''}</span>
      <span class="hb-t"><span class="hb-f ${cls}" style="width:${Math.max(1.5, r.value / max * 100)}%"></span></span></${r.href ? 'a' : 'div'}>`;
    // lim: chỉ hiện các dòng lớn nhất, phần còn lại gấp vào "… khác" (bấm để mở)
    const top = lim && rows.length > lim + 1 ? rows.slice(0, lim) : rows, rest = rows.slice(top.length);
    return `<div class="hbars">${top.map(one).join('')}</div>${rest.length ? `<details class="hb-x"><summary>${rest.length} mục khác<b>${esc(fmt(rest.reduce((s, r) => s + r.value, 0)))}</b></summary><div class="hbars">${rest.map(one).join('')}</div></details>` : ''}`;
  };

  // Hạn trả lời 14 ngày tới: mỗi ngày 1 ô, có hạn thì hiện số transmittal (1 bản → bấm mở luôn)
  const dueStrip = rs => {
    const today = U.today(), by = new Map();
    rs.forEach(r => { const d = U.isoOf(DB.val('Cong_viec', r, 'Deadline')), n = d ? U.daysBetween(today, d) : -1; if (n >= 0 && n < 14) by.set(n, [...(by.get(n) || []), r]); });
    if (!by.size) return '';
    return `<div class="dstrip" aria-label="Hạn trả lời 14 ngày tới">${Array.from({ length: 14 }, (_, i) => {
      const d = U.addDays(today, i), x = by.get(i) || [], wd = d.getDay(), one = x.length === 1;
      const names = x.map(r => DB.title('Cong_viec', r)).join(', ');
      return `<${one ? `a href="#/r/Cong_viec/${encodeURIComponent(DB.keyOf('Cong_viec', x[0]))}"` : 'span'} class="ds${wd % 6 ? '' : ' we'}${i ? '' : ' td'}${x.length ? i <= 3 ? ' warn' : ' on' : ''}" title="${esc(U.fmtDate(d) + (x.length ? ' · hạn: ' + names : ''))}">
        <small>${wd ? 'T' + (wd + 1) : 'CN'}</small><b>${d.getDate()}</b><i>${x.length || ''}</i></${one ? 'a' : 'span'}>`; }).join('')}</div>`;
  };
  // Transmittal / thư vendor đang chờ: gói, số, người giao, hạn + thanh số ngày đã dùng. o = bảng + tên các cột
  const W_TR = { t: 'Cong_viec', from: 'Date_Incoming', dl: 'Deadline', who: 'Nguoi_giaoviec' }, W_VD = { t: 'Danh_gia_vendor', from: 'Ngay_toi', dl: 'Han_xu_ly', who: 'Nguoi_giao' };
  const waitRows = (rs, lim, o = W_TR) => `<div class="wrs">${rs.slice(0, lim).map(r => {
    const t = o.t, vw = t === 'Danh_gia_vendor' && SCHEMA.vendorWaiting(r), b = DB.badge(t, r), g = String(r.Goi_thau || '').slice(0, 5), dl = DB.val(t, r, o.dl), who = DB.show(t, r, o.who, true);
    const total = U.daysBetween(r[o.from], dl), used = U.daysBetween(r[o.from], U.today()), p = total > 0 ? Math.max(3, Math.min(100, used / total * 100)) : 100;
    const vs = t === 'Danh_gia_vendor' ? DB.val(t, r, 'Ten_vendor') : '';
    return `<a class="wr ${b ? b.cls : ''}" href="#/r/${t}/${encodeURIComponent(DB.keyOf(t, r))}"><span class="lead tx" style="--gc:${Views.toneOf(g)}">${esc(g || '—')}</span>
      <span class="wr-m"><b>${esc(DB.title(t, r))}</b>${vs ? `<small>${esc(vs)}</small>` : ''}<small>${[t === 'Danh_gia_vendor' && esc(r.Trang_thai || ''), dl && !vw && 'Hạn ' + esc(U.fmtDate(dl)), who && 'giao: ' + who].filter(Boolean).join(' · ')}</small></span>${Views.badgeHtml(b)}
      ${vw ? '' : `<span class="wr-b" title="${esc(total > 0 ? `Đã qua ${used} / ${total} ngày` : '')}"><i style="width:${p.toFixed(1)}%"></i></span>`}</a>`; }).join('')}</div>`;
  // Lịch sắp tới gom theo ngày
  const agenda = evs => {
    const today = U.today(), days = new Map(), F = Cal.fmt;
    evs.forEach(ev => { const k = F.key(ev.s) < today ? today : F.key(ev.s); if (!days.has(k)) days.set(k, []); days.get(k).push(ev); });
    return `<div class="agn">${[...days].map(([k, es]) => { const n = U.daysBetween(today, k), d = U.parseDate(k);
      return `<div class="ag-d ${n ? '' : 'td'}"><b>${n === 0 ? 'Hôm nay' : n === 1 ? 'Ngày mai' : esc(F.dow(d))}</b><span>${n < 2 ? esc(F.dow(d)) + ' ' : ''}${esc(U.fmtDate(d))}</span>${n > 1 ? `<i>còn ${n} ngày</i>` : ''}</div>${es.map(ev =>
        `<a class="ag-e" href="#/r/Calendar/${encodeURIComponent(ev.id)}" style="--ec:${ev.color}"><time>${F.key(ev.s) < today ? 'từ ' + esc(F.ddmm(ev.s)) : esc(F.time(ev.s))}<small>${ev.noEnd ? '' : ev.multi ? 'tới ' + esc(F.ddmm(ev.e)) : esc(F.time(ev.e))}</small></time>
          <b>${esc(ev.title)}</b>${n === 0 ? `<span>${esc(F.rel(ev))}</span>` : ''}</a>`).join('')}`; }).join('')}</div>`;
  };

  // Đường nhỏ trên thẻ màu (tổng tài sản cuối mỗi tháng): trục từ 0, rê / chạm để xem số
  const drawSpark = (el, c) => {
    const W = Math.max(200, el.clientWidth), H = 92, l = 8, r = 10, t = 10, b = 20, n = c.values.length;
    const hi = Math.max(...c.values, 1), lo = Math.min(...c.values, 0), x = i => l + (W - l - r) * i / Math.max(1, n - 1), y = v => t + (H - t - b) * (1 - (v - lo) / (hi - lo));
    const pts = c.values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`), step = (W - l - r) / Math.max(1, n - 1);
    el.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(c.title)}"><defs><linearGradient id="spg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
      <path d="M${pts.join('L')}L${x(n - 1).toFixed(1)},${y(lo)}L${x(0).toFixed(1)},${y(lo)}Z" fill="url(#spg)"/><path d="M${pts.join('L')}" class="sp-l"/>
      <text x="${l}" y="${H - 4}" class="sp-t">${esc(c.labels[0])}</text><text x="${W - r}" y="${H - 4}" class="sp-t" text-anchor="end">${esc(c.labels[n - 1])}</text>
      <circle cx="${x(n - 1).toFixed(1)}" cy="${y(c.values[n - 1]).toFixed(1)}" r="4.5" class="sp-d"/>
      ${c.values.map((v, i) => `<rect x="${(x(i) - step / 2).toFixed(1)}" y="0" width="${step.toFixed(1)}" height="${H}" fill="transparent" data-i="${i}"/>`).join('')}</svg><div class="ttip" hidden><div class="tt-h"></div><b></b></div>`;
    const tip = el.querySelector('.ttip'), dot = el.querySelector('.sp-d');
    const show = i => { tip.querySelector('.tt-h').textContent = c.titles[i]; tip.querySelector('b').textContent = U.money(c.values[i]); tip.hidden = false;
      tip.style.left = Math.min(Math.max(0, x(i) - tip.offsetWidth / 2), W - tip.offsetWidth) + 'px'; tip.style.top = '-6px'; dot.setAttribute('cx', x(i)); dot.setAttribute('cy', y(c.values[i])); };
    el.querySelectorAll('[data-i]').forEach(h => { h.onpointerenter = h.onclick = () => show(+h.dataset.i); });
    el.onpointerleave = () => { tip.hidden = true; dot.setAttribute('cx', x(n - 1)); dot.setAttribute('cy', y(c.values[n - 1])); };
  };

  // Biểu đồ cột theo tháng: vẽ bằng SVG theo đúng bề rộng thật (chữ không bị co), có tooltip + xem bảng
  const charts = [];
  const columns = cfg => { charts.push(cfg); return `<div class="chart" data-ch="${charts.length - 1}"></div>`; };

  function drawColumns(el, cfg) {
    const { labels, series, stacked, fmt = compact, full = U.int } = cfg;
    const W = Math.max(280, el.clientWidth), H = cfg.h || 190, pl = 46, pr = 6, pt = 22, pb = 24;
    const n = labels.length;
    const totals = labels.map((_, i) => stacked ? series.reduce((s, se) => s + se.values[i], 0) : Math.max(...series.map(se => se.values[i])));
    const max = niceMax(Math.max(...totals, 0));
    const band = (W - pl - pr) / n;
    const k = series.length;
    const bw = Math.min(24, stacked ? band * 0.55 : (band * (k >= 3 ? 0.84 : 0.72) - (k - 1) * 2) / k);   // ≥ 3 cột/nhóm: nhóm rộng hơn cho cột đỡ mảnh
    const gw = stacked ? bw : k * bw + (k - 1) * 2;
    const yv = v => pt + (H - pt - pb) * (1 - v / max);
    const top = (x, y, w, h, r) => { r = Math.min(r, h, w / 2); return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`; };
    let s = '';
    (max === 1 ? [0, 1] : [0, max / 2, max]).forEach(tv => {   // đếm tới 1 thì không có vạch giữa (0,5 làm tròn thành 1)
      const y = yv(tv).toFixed(1);
      s += `<line x1="${pl}" x2="${W - pr}" y1="${y}" y2="${y}" class="${tv === 0 ? 'cx-base' : 'cx-grid'}"/>`;
      s += `<text x="${pl - 6}" y="${y}" class="cx-tick" text-anchor="end" dominant-baseline="middle">${esc(fmt(tv))}</text>`;
    });
    labels.forEach((lb, i) => {
      const x0 = pl + band * i + (band - gw) / 2;
      let acc = 0;
      series.forEach((se, j) => {
        const v = se.values[i]; if (!v) return;
        if (stacked) {
          const y1 = yv(acc + v), y0 = yv(acc), h = Math.max(0, y0 - y1 - (acc > 0 ? 2 : 0));
          const isTop = series.slice(j + 1).every(o => !o.values[i]);
          s += isTop ? `<path d="${top(x0, y1, bw, h, 4)}" class="cx-bar ${se.cls}"/>` : `<rect x="${x0}" y="${y1}" width="${bw}" height="${h}" class="cx-bar ${se.cls}"/>`;
          acc += v;
        } else {
          const x = x0 + j * (bw + 2), y = yv(v);
          s += `<path d="${top(x, y, bw, yv(0) - y, 4)}" class="cx-bar ${se.cls}"/>`;
        }
      });
      const step = n > 8 && !cfg.cat ? 2 : 1;   // cfg.cat: trục phân loại (gói…) → ghi mọi nhãn + số trên mọi cột
      if ((n - 1 - i) % step === 0) s += `<text x="${pl + band * i + band / 2}" y="${H - 6}" class="cx-tick" text-anchor="middle">${esc(lb)}</text>`;
      // Nhãn giá trị chỉ cho tháng gần nhất (không ghi số lên mọi cột); trục phân loại thì ghi mọi cột
      if ((cfg.cat || i === n - 1) && totals[i] > 0) {
        if (stacked) s += `<text x="${x0 + bw / 2}" y="${yv(totals[i]) - 6}" class="cx-val" text-anchor="middle">${esc(fmt(totals[i]))}</text>`;
        // Cột nhóm: nhãn đè nhau thì bỏ sau khi vẽ (xem bằng tooltip / Bảng)
        else series.forEach((se, j) => { if (se.values[i]) s += `<text x="${x0 + j * (bw + 2) + bw / 2}" y="${yv(se.values[i]) - 6}" class="cx-val" text-anchor="middle">${esc(fmt(se.values[i]))}</text>`; });
      }
      s += `<rect x="${pl + band * i}" y="${pt}" width="${band}" height="${H - pt - pb}" class="cx-hit" data-i="${i}" tabindex="0"/>`;
    });
    // 1 series: không cần chú giải (tiêu đề thẻ đã gọi tên)
    // cfg.legendSum: ghi tổng của từng series cạnh tên trong chú giải
    el.innerHTML = `${series.length > 1 ? `<div class="legend">${series.map(se => `<span><i class="${se.cls}"></i>${esc(se.name)}${cfg.legendSum ? `<b>${esc(full(se.values.reduce((a, b) => a + b, 0)))}</b>` : ''}</span>`).join('')}</div>` : ''}
      <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(cfg.title || '')}"><defs>${series.map(se => `<linearGradient id="cxg-${se.cls}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="cxs0 ${se.cls}"/><stop offset="1" class="cxs1 ${se.cls}"/></linearGradient>`).join('')}</defs>${s}</svg>
      <div class="ttip" hidden></div>`;
    const vals = [...el.querySelectorAll('.cx-val')].map(t => t.getBBox());
    if (vals.some((v, j) => j && v.x < vals[j - 1].x + vals[j - 1].width + 2)) el.querySelectorAll('.cx-val').forEach(t => t.remove());
    const tip = el.querySelector('.ttip');
    const show = (hit, i) => {
      tip.replaceChildren();
      const h = document.createElement('div'); h.className = 'tt-h'; h.textContent = cfg.titles ? cfg.titles[i] : labels[i]; tip.appendChild(h);
      series.forEach(se => {
        const row = document.createElement('div'); row.className = 'tt-r';
        const key = document.createElement('i'); key.className = se.cls;
        const val = document.createElement('b'); val.textContent = full(se.values[i]);
        const nm = document.createElement('span'); nm.textContent = se.name;
        row.append(key, val, nm); tip.appendChild(row);
      });
      // Số phụ (không vẽ cột): chỉ hiện trong tooltip và bảng
      (cfg.more || []).forEach(m => {
        const row = document.createElement('div'); row.className = 'tt-r tt-m';
        const val = document.createElement('b'); val.textContent = full(m.values[i]);
        const nm = document.createElement('span'); nm.textContent = m.name;
        row.append(val, nm); tip.appendChild(row);
      });
      if (cfg.hrefs && cfg.hrefs[i]) { const g = document.createElement('div'); g.className = 'tt-go'; g.textContent = 'Bấm để xem danh sách'; tip.appendChild(g); }
      tip.hidden = false;
      const r = hit.getBoundingClientRect(), box = el.getBoundingClientRect();
      const x = Math.min(Math.max(r.left - box.left + r.width / 2 - tip.offsetWidth / 2, 0), box.width - tip.offsetWidth);
      tip.style.left = x + 'px'; tip.style.top = '28px';
      el.querySelectorAll('.cx-hit').forEach(x => x.classList.toggle('on', x === hit));
    };
    el.querySelectorAll('.cx-hit').forEach(hit => {
      const i = +hit.dataset.i;
      // cfg.hrefs: bấm cột mở danh sách; điện thoại chạm lần 1 xem số, chạm lần 2 mới mở
      // series[j].hrefs: cột của series đó mở danh sách riêng (tính theo chỗ bấm trong nhóm cột)
      const goAt = e => { const x = e.clientX - el.querySelector('svg').getBoundingClientRect().left - (pl + band * i + (band - gw) / 2);
        const se = !stacked && e.clientX ? series[Math.min(k - 1, Math.max(0, Math.floor(x / (bw + 2))))] : null; return (se && se.hrefs && se.hrefs[i]) || (cfg.hrefs && cfg.hrefs[i]); };
      hit.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') show(hit, i); });
      hit.addEventListener('pointerdown', e => { hit._tap = e.pointerType === 'touch' && !hit.classList.contains('on'); });
      hit.addEventListener('focus', () => show(hit, i));
      hit.addEventListener('keydown', e => { if (e.key === 'Enter' && cfg.hrefs && cfg.hrefs[i]) location.hash = cfg.hrefs[i]; });
      hit.addEventListener('click', e => { const go = goAt(e); if (go && !hit._tap) location.hash = go; else show(hit, i); hit._tap = false; });
    });
    el.addEventListener('pointerleave', () => { tip.hidden = true; el.querySelectorAll('.cx-hit.on').forEach(x => x.classList.remove('on')); });
  }

  const tableOf = cfg => { const cols = [...cfg.series, ...(cfg.more || [])];
    const f = cfg.full || U.int;
    return `<table class="dtable"><thead><tr><th>${esc(cfg.th0 || 'Tháng')}</th>${cols.map(se => `<th>${esc(se.th || se.name)}</th>`).join('')}</tr></thead>
    <tbody>${cfg.labels.map((lb, i) => `<tr><td>${esc(cfg.th0 || !cfg.titles ? lb : cfg.titles[i])}</td>${cols.map(se => `<td>${esc(f(se.values[i]))}</td>`).join('')}</tr>`).join('')}
    ${cfg.cat && cfg.labels.length > 1 ? `<tr class="dt-sum"><td>Tổng</td>${cols.map(se => `<td>${esc(f(se.values.reduce((a, b) => a + b, 0)))}</td>`).join('')}</tr>` : ''}</tbody></table>`; };

  // Vẽ mọi biểu đồ; thẻ bên cạnh cao hơn thì kéo biểu đồ cao theo cho kín thẻ (không để khoảng trắng dưới)
  let spark = null;
  const drawAll = root => {
    const els = [...root.querySelectorAll('.chart[data-ch]')], cf = el => charts[+el.dataset.ch];
    els.forEach(el => { cf(el).h = 190; drawColumns(el, cf(el)); });
    const free = els.map(el => { const c = el.closest('.dcard'); return c.querySelector('.dtable') ? 0 : c.getBoundingClientRect().bottom - parseFloat(getComputedStyle(c).paddingBottom) - el.getBoundingClientRect().bottom; });
    els.forEach((el, i) => { if (free[i] > 10) { cf(el).h = Math.min(340, 190 + Math.floor(free[i]) - 2); drawColumns(el, cf(el)); } });
    const sp = root.querySelector('.dh2-sp'); if (sp && spark) drawSpark(sp, spark);
  };

  function mount(root) {
    drawAll(root);
    root.querySelectorAll('[data-jump]').forEach(b => b.onclick = () => {
      const s = root.querySelector(`[data-sec="${b.dataset.jump}"]`); if (!s) return;
      s.scrollIntoView({ behavior: document.body.classList.contains('fx-off') ? 'auto' : 'smooth', block: 'start' });
      s.classList.remove('dflash'); void s.offsetWidth; s.classList.add('dflash');
    });
    root.querySelectorAll('.dtbl').forEach(b => b.onclick = () => {
      const cardEl = b.closest('.dcard'), ch = cardEl.querySelector('.chart[data-ch]');
      let tb = cardEl.querySelector('.dtable');
      if (tb) { tb.remove(); b.classList.remove('on'); return; }
      ch.insertAdjacentHTML('afterend', tableOf(charts[+ch.dataset.ch])); b.classList.add('on');
    });
  }
  let rz;
  window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { const r = document.querySelector('.dash'); if (r) drawAll(r); }, 150); });

  // ---------------- Khung chung ----------------
  D.render = async it => {
    App.head(it.label, { back: true });
    App.loading();
    const draw = { DASH_TAICHINH: taiChinh, DASH_CONGVIEC: congViec, DASH_CANHBAO: canhBao }[it.key];
    const st = (D.state[it.key] = D.state[it.key] || {});
    const paint = async () => {
      charts.length = 0; spark = null;
      App.main.innerHTML = `<div class="dash">${await draw(st)}</div>`;
      mount(App.main);
      App.main.querySelectorAll('.dfilter').forEach(f => f.querySelectorAll('[data-v]').forEach(b => b.onclick = () => {
        st[f.dataset.fk] = b.dataset.v; paint();
      }));
      if (st.rg) Views.rangeWire(App.main, st.rg, paint);   // ô chọn khoảng thời gian (Dashboard công việc)
      Views.hydrate(App.main);
    };
    await paint();
  };

  async function load(ts) { await Promise.all(ts.filter(can).map(t => DB.loadDeps(t).catch(() => {}))); }

  // ---------------- DASHBOARD TÀI CHÍNH ----------------
  async function taiChinh(st) {
    await load(['TAIKHOAN_TAICHINH', 'GIAODICH_THUCHI', 'NGUOI_VAY_MUON', 'GIAODICH_VAY_MUON']);
    st.p = st.p || '6';
    const acc = DB.rows('TAIKHOAN_TAICHINH'), tc = DB.rows('GIAODICH_THUCHI'), ng = DB.rows('NGUOI_VAY_MUON');
    const bal = r => U.num(DB.val('TAIKHOAN_TAICHINH', r, 'SoDu_TinhToan'));
    const ms = periodMonths(st.p), pms = prevMonths(st.p);
    const sumIn = (loai, months) => tc.filter(x => x.Loai === loai && months.includes(U.month(x.NgayGD))).reduce((s, x) => s + U.num(x.SoTien), 0);
    const thu = sumIn('Thu', ms), chi = sumIn('Chi', ms), pthu = sumIn('Thu', pms), pchi = sumIn('Chi', pms);
    const hoNo = ng.reduce((s, r) => s + U.num(DB.val('NGUOI_VAY_MUON', r, 'HoNoMinh')), 0);
    const minhNo = ng.reduce((s, r) => s + U.num(DB.val('NGUOI_VAY_MUON', r, 'MinhNoHo')), 0);
    const total = acc.reduce((s, r) => s + bal(r), 0);

    // Tổng tài sản cuối mỗi tháng (12 tháng) = số dư hiện nay trừ các khoản phát sinh sau tháng đó (thu, chi, vay mượn của các tài khoản)
    const ids = new Set(acc.map(r => String(r.ID))), SIGN = { 'Thu': 1, 'Chi': -1, 'Cho vay': -1, 'Họ trả mình': 1, 'Đi mượn': 1, 'Mình trả họ': -1 };
    const flow = [...tc.map(x => [x, x.Loai]), ...DB.rows('GIAODICH_VAY_MUON').map(x => [x, x.LoaiGiaoDich])].filter(([x]) => ids.has(String(x.TaiKhoanID)))
      .map(([x, k]) => ({ m: U.month(x.NgayGD), v: U.num(x.SoTien) * (SIGN[k] || 0) }));
    const y12 = monthsBack(12), endOf = m => total - flow.filter(f => f.m > m).reduce((s, f) => s + f.v, 0), hist = y12.map((m, i) => i === 11 ? total : endOf(m));
    const inMonth = total - hist[10];
    // Đường tài sản chỉ vẽ từ tháng có giao dịch đầu tiên (trước đó chưa ghi chép gì, vẽ ra là đoạn thẳng không có thật)
    const m1 = flow.map(f => f.m).filter(Boolean).sort()[0], from = m1 ? Math.max(0, y12.findIndex(m => m >= m1)) : 11;
    if (from <= 9) spark = { title: 'Tổng tài sản cuối mỗi tháng', labels: y12.slice(from).map(mLabel), values: hist.slice(from), titles: y12.map((m, i) => i === 11 ? 'Hiện nay' : 'Cuối tháng ' + m.slice(5) + '/' + m.slice(0, 4)).slice(from) };
    let h = `<section class="dhero2"><div class="dh2-m"><div class="dh2-l">Tổng tài sản</div><div class="dh2-v">${esc(U.money(total))}</div>
      <div class="dh2-s">Số dư thực tế của ${acc.length} tài khoản${inMonth ? ` <span class="dh2-p">${inMonth > 0 ? '▲ +' : '▼ −'}${esc(compact(Math.abs(inMonth)))} ₫ trong tháng này</span>` : ''}</div></div>
      ${spark ? '<div class="dh2-sp"></div>' : ''}</section>`;
    h += filterRow('p', PERIODS, st.p);
    // Dòng phụ: so với kỳ trước; kỳ trước không có số liệu thì ghi trung bình mỗi tháng
    const avgM = v => ms.length > 1 && v ? { t: 'TB ' + compact(v / ms.length) + ' ₫/tháng', cls: '' } : null;
    const keep = thu > 0 ? 'giữ lại ' + pct((thu - chi) / thu * 100) + ' số thu' : '', dl = delta(thu - chi, pthu - pchi, true);
    h += `<div class="kpi-row k4">${[
      { ic: 'inbox', c: 'var(--s1)', l: 'Thu', v: compact(thu), u: ' ₫', delta: delta(thu, pthu, true) || avgM(thu), href: '#/i/GIAODICH_THUCHI' },
      { ic: 'send', c: 'var(--s2)', l: 'Chi', v: compact(chi), u: ' ₫', delta: delta(chi, pchi, false) || avgM(chi), href: '#/i/GIAODICH_THUCHI' },
      { ic: 'wallet', l: 'Còn lại (thu − chi)', v: compact(thu - chi), u: ' ₫', cls: thu - chi < 0 ? 'warn' : '',
        ring: thu > 0 ? Math.max(0, (thu - chi) / thu * 100) : null, delta: dl || (keep ? { t: keep, cls: '' } : null) },
      { ic: 'users', l: 'Người khác nợ mình', v: compact(hoNo), u: ' ₫', href: '#/i/NGUOI_VAY_MUON', delta: minhNo ? { t: 'Mình đang nợ ' + compact(minhNo) + ' ₫', cls: '' } : null }
    ].map(tile).join('')}</div>`;

    const cfg = {
      title: 'Thu và chi theo tháng', labels: ms.map(mLabel), titles: ms.map(m => 'Tháng ' + m.slice(5) + '/' + m.slice(0, 4)),
      series: [{ name: 'Thu', cls: 's1', values: ms.map(m => sumIn('Thu', [m])) }, { name: 'Chi', cls: 's2', values: ms.map(m => sumIn('Chi', [m])) }],
      full: U.money
    };
    const L = [];
    L.push(w => card('Thu và chi theo tháng', 'chart', 'var(--g0)', columns(cfg), '<button class="dtbl" type="button">Bảng</button>', w));

    const cat = new Map();
    tc.filter(x => x.Loai === 'Chi' && ms.includes(U.month(x.NgayGD))).forEach(x => cat.set(x.DanhMuc || '(khác)', (cat.get(x.DanhMuc || '(khác)') || 0) + U.num(x.SoTien)));
    // Cùng màu với cột "Chi" ở biểu đồ bên cạnh
    L.push(w => card('Chi theo danh mục', 'send', 'var(--s2)',
      bars([...cat].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value), { cls: 's2', fmt: v => compact(v) + ' ₫', share: true, lim: 6 }), chi ? `<span class="cnt">${esc(compact(chi))} ₫</span>` : '', w));
    L.push(w => card('Số dư theo tài khoản', 'bank', 'var(--g3)',
      bars(acc.map(r => ({ label: DB.title('TAIKHOAN_TAICHINH', r), value: bal(r), href: '#/r/TAIKHOAN_TAICHINH/' + encodeURIComponent(r.ID) })).sort((a, b) => b.value - a.value), { fmt: v => compact(v) + ' ₫', share: acc.length > 1 && acc.every(r => bal(r) >= 0) }), '', w));
    const owing = ng.filter(r => U.num(DB.val('NGUOI_VAY_MUON', r, 'HoNoMinh')) > 0 || U.num(DB.val('NGUOI_VAY_MUON', r, 'MinhNoHo')) > 0);
    L.push(w => card('Đang có nợ', 'users', 'var(--g4)', owing.length ? Views.renderRows('NGUOI_VAY_MUON', owing, { flat: true, compact: true }) : none('Không ai'), '', w));
    return h + pairs(L, [[7, 5], [6, 6]]);
  }

  // ---------------- PHẦN ĐÁNH GIÁ VENDOR (trong Dashboard công việc) ----------------
  // vd = các thư đang lọc (gói + khoảng thời gian theo ngày tới), vdDone = thư đã phát hành.
  // Số vendor đếm theo lượt đánh giá: mỗi hạng mục của 1 vendor tính 1 lượt (mỗi lượt có 1 kết quả).
  function vendorCards(vd, vdDone, { st, goiAll, last12, vdQ }) {
    const S = SCHEMA, kids = rs => rs.flatMap(r => S.vendorsOf(r, DB)), all = kids(vd);
    const KQ = S.vendorResults, stt = r => S.vendorStatus(r, DB);
    const timed = vdDone.filter(r => stt(r)), ontime = timed.filter(r => stt(r) === 'Đúng hạn').length;
    const days = timed.map(r => U.daysBetween(r.Ngay_toi, r.Ngay_phat_hanh)).filter(n => n != null && !isNaN(n) && n >= 0);
    const facts = [`<b>${nf(vd.length, 0)}</b> thư`, `<b>${nf(all.length, 0)}</b> lượt vendor`, timed.length && `đúng hạn <b>${nf(ontime, 0)}/${nf(timed.length, 0)}</b> thư`,
      days.length && `xử lý trung bình <b>${nf(days.reduce((a, b) => a + b, 0) / days.length, 1)}</b> ngày`].filter(Boolean);
    let h = `<div class="dsec dwide"><h2>${Icon('factory')}Đánh giá vendor</h2>${vd.length ? `<span>${facts.join(' · ')}</span>` : ''}<a href="#/i/Danh_gia_vendor${vdQ.replace('&', '?')}">Xem danh sách ${Icon('chevron', 'sm')}</a></div>`;
    if (!vd.length) return h + card('Đánh giá vendor', 'factory', 'var(--g3)', none(Views.rangeText(st.rg) || st.g !== '*' ? 'Không có thư vendor nào khớp bộ lọc' : 'Chưa có thư đánh giá vendor nào'), '', 'dwide');

    const P = [], left = r => U.daysBetween(U.today(), DB.val('Danh_gia_vendor', r, 'Han_xu_ly')), WAIT = 4;
    // Chưa phát hành: việc phía mình gấp nhất trước, thư đang chờ nhà thầu bổ sung xếp sau
    const open = [...vd.filter(S.vendorDue).sort((a, b) => left(a) - left(b)), ...vd.filter(S.vendorWaiting).sort((a, b) => String(a.Ngay_toi).localeCompare(String(b.Ngay_toi)))];
    P.push(w => card('Chưa phát hành, gấp nhất trước', 'clock', 'var(--g5)', open.length
      ? waitRows(open, WAIT, W_VD) + (open.length > WAIT ? `<a class="dmore" href="#/i/Danh_gia_vendor${vdQ.replace('&', '?')}">Xem cả ${nf(open.length, 0)} thư chưa phát hành ${Icon('chevron', 'sm')}</a>` : '')
      : none('Đã phát hành hết'), open.length ? `<span class="cnt">${open.length}</span>` : '', w, { sec: 'vwait' }));

    // Kết quả: số lượt vendor theo kết quả (mọi thư đang lọc); bấm → bảng Theo vendor lọc sẵn
    const C = { 'Chấp thuận': 'var(--ok)', 'Yêu cầu làm rõ': 'var(--warn)', 'Không chấp thuận': 'var(--bad)' };
    const byK = [...KQ, ''].map(k => ({ label: k || 'Chưa có kết quả', value: all.filter(x => (x.Ket_qua || '') === k).length, c: C[k] || 'var(--muted)',
      href: '#/i/Vendor_danh_gia?Ket_qua=' + encodeURIComponent(k) + vdQ })).filter(x => x.value);
    P.push(w => card('Kết quả đánh giá', 'award', 'var(--g2)', byK.length
      ? `<div class="dnote">Số lượt vendor · một vendor có 2 hạng mục tính 2 lượt</div>${bars(byK, { share: true })}` : none('Chưa nhập vendor nào'), all.length ? `<span class="cnt">${nf(all.length, 0)}</span>` : '', w));

    // Đã phát hành theo tháng: chồng theo kết quả
    const inM = m => vdDone.filter(r => U.month(r.Ngay_phat_hanh) === m), CLS = ['sok', 'swarn', 'sbad'];   // cùng màu với thẻ Kết quả
    const mcfg = {
      title: 'Vendor đã phát hành kết quả theo tháng', labels: last12.map(mLabel), titles: last12.map(m => 'Tháng ' + m.slice(5) + '/' + m.slice(0, 4)), stacked: true, legendSum: true, fmt: v => nf(v, 0), full: v => nf(v, 0),
      series: KQ.map((k, i) => ({ name: k, cls: CLS[i], values: last12.map(m => kids(inM(m)).filter(x => x.Ket_qua === k).length) })),
      more: [{ name: 'thư phát hành', th: 'Thư', values: last12.map(m => inM(m).length) }]
    };
    const nM = mcfg.series.reduce((s, se) => s + se.values.reduce((a, b) => a + b, 0), 0);
    P.push(w => card('Vendor đã phát hành 12 tháng qua', 'chart', 'var(--g3)', nM ? `<div class="dnote">Số lượt vendor theo kết quả · tính theo ngày phát hành</div>${columns(mcfg)}` : none('Chưa có kết quả nào được phát hành'),
      nM ? '<button class="dtbl" type="button">Bảng</button>' : '', w));

    // Theo gói: số thư + số lượt vendor (mọi trạng thái); bấm cột → danh sách của gói
    if (st.g === '*') {
      const byG = goiAll.map(g => { const rs = vd.filter(r => r.Goi_thau === g); return { g, n: rs.length, v: kids(rs).length }; }).filter(x => x.n);
      const gcfg = {
        title: 'Thư và vendor theo gói', labels: byG.map(x => x.g), titles: byG.map(x => 'Gói ' + x.g), th0: 'Gói', fmt: v => nf(v, 0), full: v => nf(v, 0), legendSum: true, cat: true,
        hrefs: byG.map(x => '#/i/Danh_gia_vendor?Goi_thau=' + encodeURIComponent(x.g)),
        series: [{ name: 'Thư', cls: 's1', values: byG.map(x => x.n) }, { name: 'Lượt vendor', cls: 's2', values: byG.map(x => x.v) }]
      };
      P.push(w => card('Đánh giá vendor theo gói', 'folder', 'var(--g0)', columns(gcfg), '<button class="dtbl" type="button">Bảng</button>', w));
    }
    return h + pairs(P);
  }

  // ---------------- DASHBOARD CÔNG VIỆC ----------------
  async function congViec(st) {
    await load(['Cong_viec', 'Document_no_In', 'Document_no_Out', 'Cong_viec_duoc_giao', 'Kiem_tra_hang', 'Danh_gia_vendor']);
    const goiAll = [...new Set([...DB.rows('Cong_viec'), ...(can('Danh_gia_vendor') ? DB.rows('Danh_gia_vendor') : [])].map(r => r.Goi_thau).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi', { numeric: true }));
    st.g = st.g && (st.g === '*' || goiAll.includes(st.g)) ? st.g : '*';
    // Khoảng thời gian: transmittal theo ngày nhận tài liệu, đánh giá vendor theo ngày tới, vật tư theo ngày thực hiện, task theo ngày giao
    st.rg = st.rg || { p: 'all', from: '', to: '' };
    const inR = v => Views.inRange(st.rg, v), allTime = st.rg.p === 'all';
    const inG = r => st.g === '*' || r.Goi_thau === st.g;
    const tr = DB.rows('Cong_viec').filter(inG).filter(r => inR(r.Date_Incoming)), stt = r => SCHEMA.transStatus(r, DB);
    const pending = tr.filter(SCHEMA.transPending);   // transmittal đã chuyển cho người khác không tính hạn
    const over = pending.filter(r => stt(r) === 'Quá hạn');
    const last12 = monthsBack(12);
    const done = tr.filter(r => r.Ngay_hoan_thanh && !SCHEMA.transferred(r) && last12.includes(U.month(r.Ngay_hoan_thanh)));
    // Tỷ lệ đúng hạn / thời gian xử lý: mọi thời gian → 12 tháng gần nhất (như trước); chọn khoảng → các transmittal trong khoảng
    const doneK = allTime ? done : tr.filter(r => r.Ngay_hoan_thanh && !SCHEMA.transferred(r));
    const ontime = doneK.filter(r => stt(r) === 'Đúng hạn').length;
    const days = doneK.map(r => U.daysBetween(r.Date_Incoming, r.Ngay_hoan_thanh)).filter(n => n != null && !isNaN(n));
    const avg = days.length ? days.reduce((a, b) => a + b, 0) / days.length : null;
    const trIds = new Set(tr.map(r => String(r.id)));
    const kt = DB.rows('Kiem_tra_hang').filter(inG).filter(r => inR(r.Ngay_thuc_hien));
    const vt = kt.filter(r => !r.Ngay_hoan_thanh), vtDone = kt.filter(r => r.Ngay_hoan_thanh);
    const tk = DB.rows('Cong_viec_duoc_giao').filter(r => inR(r.Ngay_giao));
    const tasks = tk.filter(r => r.Trang_thai === 'Đang xử lý');
    const tasksDone = tk.filter(r => r.Trang_thai !== 'Đang xử lý' && (r.Trang_thai || r.Ngay_hoan_thanh));   // "Đã xử lý" hoặc trạng thái tự ghi khác

    let h = `<div class="dbar">${goiAll.length > 1 ? filterRow('g', [{ v: '*', l: 'Tất cả gói' }, ...goiAll.map(g => ({ v: g, l: g }))], st.g) : ''}
      ${Views.rangeBox(st.rg, 'Lọc theo ngày nhận tài liệu (transmittal), ngày tới (đánh giá vendor), ngày thực hiện (vật tư), ngày giao (task)')}</div>`;
    // Bảng Transmittal lọc sẵn theo Status (+ gói đang chọn)
    const trHref = s => '#/i/Cong_viec?Status=' + encodeURIComponent(s) + (st.g === '*' ? '' : '&Goi_thau=' + encodeURIComponent(st.g));
    const trDone = tr.filter(r => r.Ngay_hoan_thanh && !SCHEMA.transferred(r));   // mọi thời gian; đã chuyển cho người khác không tính
    const left = r => U.daysBetween(U.today(), DB.val('Cong_viec', r, 'Deadline')), soon = pending.filter(r => left(r) >= 0 && left(r) <= 3).length;
    // Hàng 1: transmittal (5 ô) · hàng 2: vật tư + task (ô đôi chưa xong / đã xong)
    const trTiles = [
      { ic: 'box', l: 'Transmittal đang xử lý', v: nf(pending.length, 0), href: trHref('Đang xử lý'), delta: pending.length ? { t: soon ? nf(soon, 0) + ' bản tới hạn trong 3 ngày' : over.length ? 'gồm ' + nf(over.length, 0) + ' bản quá hạn' : 'chưa bản nào sát hạn', cls: soon ? 'bad' : '' } : null },
      { ic: 'trophy', l: 'Transmittal đã thực hiện', v: nf(trDone.length, 0), href: trHref('Hoàn thành'), delta: tr.length ? { t: 'trên tổng ' + nf(tr.length, 0) + ' transmittal', cls: '' } : null },
      { ic: 'alert', l: 'Quá hạn trả lời', v: nf(over.length, 0), cls: over.length ? 'warn' : 'good', jump: over.length ? 'wait' : '', delta: { t: over.length ? 'xem bên dưới' : 'không có bản nào', cls: '' } },
      { ic: 'check', l: allTime ? 'Đúng hạn (12 tháng)' : 'Tỷ lệ đúng hạn', v: doneK.length ? pct(ontime / doneK.length * 100) : '—', ring: doneK.length ? ontime / doneK.length * 100 : null, delta: doneK.length ? { t: ontime + '/' + doneK.length + ' transmittal', cls: '' } : null },
      { ic: 'clock', l: 'Xử lý trung bình', v: avg == null ? '—' : nf(avg, 1), u: avg == null ? '' : ' ngày', delta: days.length && Math.min(...days) < Math.max(...days) ? { t: 'từ ' + Math.min(...days) + ' đến ' + Math.max(...days) + ' ngày', cls: '' } : null }
    ];
    const tiles = [];
    const vd = can('Danh_gia_vendor') ? DB.rows('Danh_gia_vendor').filter(inG).filter(r => inR(r.Ngay_toi)) : [], vdDone = vd.filter(SCHEMA.vendorIssued);
    const vdQ = st.g === '*' ? '' : '&Goi_thau=' + encodeURIComponent(st.g);
    if (can('Danh_gia_vendor')) tiles.push({ ic: 'factory', c: 'var(--g3)', l: 'Đánh giá vendor', open: vd.length - vdDone.length, done: vdDone.length, lo: 'chưa phát hành', ld: 'đã phát hành', u: 'thư', href: '#/i/Danh_gia_vendor' + vdQ.replace('&', '?') });
    if (can('Kiem_tra_hang')) tiles.push({ ic: 'inspect', c: 'var(--g4)', l: 'Kiểm tra vật tư', open: vt.length, done: vtDone.length, lo: 'chưa xong', ld: 'đã xong', u: 'lần kiểm tra', href: '#/i/Kiem_tra_hang' });
    if (st.g === '*' && can('Cong_viec_duoc_giao')) tiles.push({ ic: 'check', c: 'var(--g1)', l: 'Task được giao', open: tasks.length, done: tasksDone.length, lo: 'đang làm', ld: 'đã thực hiện', u: 'task', href: '#/i/Cong_viec_duoc_giao' });
    h += `<div class="kpi-row k5">${trTiles.map(tile).join('')}</div>`;
    if (tiles.length) h += `<div class="kpi-row kp2 n${tiles.length}">${tiles.map(pair).join('')}</div>`;

    const P = [], WAIT = 5;   // P: các thẻ, xếp 2 thẻ một hàng (pairs)
    const waiting = pending.slice().sort((a, b) => left(a) - left(b));
    P.push(w => card('Chờ trả lời, gấp nhất trước', 'box', 'var(--g5)', waiting.length
      ? dueStrip(waiting) + waitRows(waiting, WAIT) + (waiting.length > WAIT ? `<a class="dmore" href="${trHref('Đang xử lý')}">Xem cả ${nf(waiting.length, 0)} transmittal đang xử lý ${Icon('chevron', 'sm')}</a>` : '')
      : none('Không có transmittal nào đang chờ'), waiting.length ? `<span class="cnt">${waiting.length}</span>` : '', w, { sec: 'wait' }));

    const cfg = {
      title: 'Transmittal hoàn thành theo tháng', labels: last12.map(mLabel), titles: last12.map(m => 'Tháng ' + m.slice(5) + '/' + m.slice(0, 4)), stacked: true, fmt: v => nf(v, 0), full: v => nf(v, 0),
      series: [
        { name: 'Đúng hạn', cls: 's1', values: last12.map(m => done.filter(r => U.month(r.Ngay_hoan_thanh) === m && stt(r) === 'Đúng hạn').length) },
        { name: 'Trễ hạn', cls: 's2', values: last12.map(m => done.filter(r => U.month(r.Ngay_hoan_thanh) === m && stt(r) === 'Trễ hạn').length) }
      ]
    };
    P.push(w => card('Hoàn thành 12 tháng qua', 'chart', 'var(--g3)', done.length ? columns(cfg) : none('Chưa có transmittal hoàn thành'), done.length ? '<button class="dtbl" type="button">Bảng</button>' : '', w));

    // Tài liệu đã xử lý: tài liệu đến của các transmittal đã hoàn thành, theo tháng hoàn thành (cùng bộ lọc gói / thời gian như trên)
    if (can('Document_no_In')) {
      const nDoc = new Map();
      DB.rows('Document_no_In').forEach(d => { const k = String(d.id_transmittal || ''); nDoc.set(k, (nDoc.get(k) || 0) + 1); });
      const inM = m => done.filter(r => U.month(r.Ngay_hoan_thanh) === m);
      const docV = last12.map(m => inM(m).reduce((s, r) => s + (nDoc.get(String(r.id)) || 0), 0));
      const docN = docV.reduce((a, b) => a + b, 0);
      const dcfg = {
        title: 'Tài liệu đã xử lý theo tháng', labels: last12.map(mLabel), titles: last12.map(m => 'Tháng ' + m.slice(5) + '/' + m.slice(0, 4)), stacked: true, fmt: v => nf(v, 0), full: v => nf(v, 0),
        series: [{ name: 'tài liệu', th: 'Tài liệu', cls: 's1', values: docV }],
        more: [{ name: 'transmittal', th: 'Transmittal', values: last12.map(m => inM(m).length) }]
      };
      P.push(w => card('Tài liệu đã xử lý 12 tháng qua', 'file', 'var(--g2)', docN ? columns(dcfg) : none('Chưa có tài liệu nào được xử lý'),
        docN ? `<span class="cnt" title="Tổng số tài liệu đã xử lý trong 12 tháng">${nf(docN, 0)}</span><button class="dtbl" type="button">Bảng</button>` : '', w));
    }

    // Đã xử lý theo gói: số transmittal đã hoàn thành (như ô "Transmittal đã thực hiện") + số tài liệu đến của chúng
    // + số vendor trong các thư đã phát hành (= tổng cột Số lượng vendor của bảng Đánh giá vendor)
    if (st.g === '*' && goiAll.length) {
      const docOk = can('Document_no_In'), vdOk = can('Danh_gia_vendor'), nDoc = new Map();
      if (docOk) DB.rows('Document_no_In').forEach(d => { const k = String(d.id_transmittal || ''); nDoc.set(k, (nDoc.get(k) || 0) + 1); });
      const byG = goiAll.map(g => {
        const rs = trDone.filter(r => r.Goi_thau === g);
        return { label: g, goi: g, vals: [rs.length, rs.reduce((s, r) => s + (nDoc.get(String(r.id)) || 0), 0),
            vdDone.filter(r => r.Goi_thau === g).reduce((s, r) => s + U.num(DB.val('Danh_gia_vendor', r, 'So_luong_vendor')), 0)],
          href: '#/i/Cong_viec?Goi_thau=' + encodeURIComponent(g) + '&Status=' + encodeURIComponent('Hoàn thành'),
          vhref: '#/i/Danh_gia_vendor?Goi_thau=' + encodeURIComponent(g) + '&Trang_thai=' + encodeURIComponent('Đã phát hành') };
      }).filter(x => x.vals[0] || x.vals[2]);
      // Cột nhóm: mỗi gói 3 cột kề nhau (Transmittal · Tài liệu · Vendor), chung 1 trục số lượng; bấm cột → bảng Transmittal / Đánh giá vendor của gói
      const gcfg = {
        title: 'Transmittal, tài liệu và vendor đã xử lý theo gói', labels: byG.map(x => x.label), titles: byG.map(x => 'Gói ' + x.label), th0: 'Gói',
        fmt: v => nf(v, 0), full: v => nf(v, 0), legendSum: true, cat: true, hrefs: byG.map(x => x.href),
        series: [{ name: 'Transmittal', cls: 's1', values: byG.map(x => x.vals[0]) }, ...(docOk ? [{ name: 'Tài liệu', cls: 's2', values: byG.map(x => x.vals[1]) }] : []),
          ...(vdOk ? [{ name: 'Vendor', cls: 's3', values: byG.map(x => x.vals[2]), hrefs: byG.map(x => x.vhref) }] : [])]
      };
      const rgTxt = Views.rangeText(st.rg);
      P.push(w => card('Đã xử lý theo gói', 'folder', 'var(--g0)', byG.length
        ? `<div class="dnote">Transmittal đã hoàn thành (không tính bản đã chuyển)${docOk ? (vdOk ? ', ' : ' và ') + 'số tài liệu đến của chúng' : ''}${vdOk ? ' và số vendor trong thư đã phát hành' : ''}${rgTxt ? ' · nhận ' + esc(rgTxt) : ''}</div>${columns(gcfg)}`
        : none('Chưa có transmittal nào hoàn thành' + (vdOk ? ' hay thư vendor nào phát hành' : '')), byG.length ? '<button class="dtbl" type="button">Bảng</button>' : '', w));
    }
    const countBy = (rows, f) => { const m = new Map(); rows.forEach(r => { const k = f(r) || '(trống)'; m.set(k, (m.get(k) || 0) + 1); }); return [...m].map(([label, value]) => ({ label, value })); };
    const order = (rows, opts) => rows.sort((a, b) => (opts.indexOf(a.label) + 1 || 99) - (opts.indexOf(b.label) + 1 || 99));
    if (can('Document_no_In')) {
      const din = DB.rows('Document_no_In').filter(r => (st.g === '*' && allTime) || trIds.has(String(r.id_transmittal)));
      P.push(w => card('Tài liệu đến theo mục đích', 'inbox', 'var(--g8)', bars(order(countBy(din, r => r.Purpose), DB.field('Document_no_In', 'Purpose').opts), { share: true }), din.length ? `<span class="cnt">${nf(din.length, 0)}</span>` : '', w));
    }
    if (can('Document_no_Out')) {
      const dout = DB.rows('Document_no_Out').filter(r => (st.g === '*' && allTime) || trIds.has(String(r.id_transmittal)));
      // Màu theo trạng thái, giống nhãn A / B / C trong bảng Transmittal
      const ST = { A: 'var(--ok)', B: 'var(--info)', C: 'var(--bad)' };
      const byS = order(countBy(dout, r => r.Status), DB.field('Document_no_Out', 'Status').opts).map(x => ({ ...x, c: ST[code(x.label).tag] || 'var(--g6)' }));
      P.push(w => card('Tài liệu đi theo status', 'send', 'var(--g1)', bars(byS, { share: true }), dout.length ? `<span class="cnt">${nf(dout.length, 0)}</span>` : '', w));
    }

    h += pairs(P);
    // Kiện hàng đã thống kê / mở / kiểm đếm theo tháng hoàn thành (cùng lọc gói + thời gian như ô Vật tư); thẻ rộng cả hàng
    if (can('Kiem_tra_hang')) {
      const KH = [{ v: 'Thống kê Vật tư', name: 'Thống kê', cls: 's1' }, { v: 'Mở kiện', name: 'Mở kiện', cls: 's2' }, { v: 'Kiểm đếm', name: 'Kiểm đếm', cls: 's3' }];
      const khDone = vtDone.filter(r => last12.includes(U.month(r.Ngay_hoan_thanh)));
      const kcfg = {
        title: 'Số kiện hàng đã thống kê, mở kiện, kiểm đếm theo tháng', labels: last12.map(mLabel), titles: last12.map(m => 'Tháng ' + m.slice(5) + '/' + m.slice(0, 4)),
        fmt: v => nf(v, 0), full: v => nf(v, 0), legendSum: true,
        series: KH.map(k => ({ name: k.name, cls: k.cls, values: last12.map(m => khDone.filter(r => r.Phan_loai === k.v && U.month(r.Ngay_hoan_thanh) === m).reduce((s, r) => s + U.num(r.So_luong), 0)) }))
      };
      const khN = kcfg.series.reduce((s, se) => s + se.values.reduce((a, b) => a + b, 0), 0);
      h += card('Kiện hàng 12 tháng qua', 'inspect', 'var(--g4)',
        khN ? `<div class="dnote">Số kiện đã thống kê, đã mở, đã kiểm đếm · theo tháng hoàn thành</div>${columns(kcfg)}` : none('Chưa có lần kiểm tra vật tư nào hoàn thành'),
        khN ? '<button class="dtbl" type="button">Bảng</button>' : '', 'dwide');
    }
    if (can('Danh_gia_vendor')) h += vendorCards(vd, vdDone, { st, goiAll, last12, vdQ });
    return h;
  }

  // ---------------- CẢNH BÁO & NHẮC VIỆC ----------------
  async function canhBao() {
    const ts = ['BANGCAP', 'Chungchi_congviec', 'Quyet_dinh', 'Cong_viec', 'GIAODICH_VAY_MUON', 'NGUOI_VAY_MUON', 'Calendar', 'TAIKHOAN_MATKHAU', 'Cong_viec_duoc_giao', 'Danh_gia_vendor'];
    await load(ts);
    const C = window.APP_CONFIG;
    // Mỗi thẻ: tiêu đề ngắn + ghi chú điều kiện + các phần (mỗi phần là 1 bảng)
    const secs = [];
    // o: thứ tự (việc hằng ngày trước, giấy tờ / mật khẩu sau); html: nội dung thẻ; h: chiều cao ước tính để chia đều 2 cột
    const add = (o, title, note, ic, color, n, html, h) => secs.push({ o, title, note, ic, color, n, html, h: 70 + (h || n * 62) });
    const rowsOf = (t, rows) => Views.renderRows(t, rows, { flat: true, sortBy: 'none', compact: true });

    const docs = ['BANGCAP', 'Chungchi_congviec', 'Quyet_dinh'].filter(can);
    if (docs.length) {
      const exp = r => SCHEMA.expiryDays(r.NgayHetHan);
      const ds = docs.flatMap(t => DB.rows(t).map(r => ({ t, r, n: exp(r) }))).filter(x => x.n != null && x.n <= C.expiryWarnDays).sort((a, b) => a.n - b.n);   // trộn 3 bảng, hết hạn lên đầu
      add(4, 'Giấy tờ sắp hết hạn', 'đã hết hạn hoặc còn ≤ ' + C.expiryWarnDays + ' ngày', 'award', 'var(--g2)', ds.length, () => Views.mixRows(ds));
    }
    if (can('Cong_viec')) {
      const left = r => U.daysBetween(U.today(), DB.val('Cong_viec', r, 'Deadline'));
      const rs = DB.rows('Cong_viec').filter(r => SCHEMA.transPending(r) && left(r) <= 3).sort((a, b) => left(a) - left(b));
      add(1, 'Transmittal gấp', 'quá hạn hoặc còn ≤ 3 ngày', 'box', 'var(--g5)', rs.length, () => waitRows(rs, 99));
    }
    if (can('Danh_gia_vendor')) {
      const left = r => U.daysBetween(U.today(), DB.val('Danh_gia_vendor', r, 'Han_xu_ly'));
      const rs = DB.rows('Danh_gia_vendor').filter(r => SCHEMA.vendorDue(r) && left(r) <= 7).sort((a, b) => left(a) - left(b));
      add(1.5, 'Đánh giá vendor gấp', 'chưa phát hành, quá hạn hoặc còn ≤ 7 ngày', 'factory', 'var(--g3)', rs.length, () => waitRows(rs, 99, W_VD), rs.length * 80);
    }
    if (can('GIAODICH_VAY_MUON')) {
      const owing = id => { const p = DB.get('NGUOI_VAY_MUON', id); return p ? U.num(DB.val('NGUOI_VAY_MUON', p, 'HoNoMinh')) + U.num(DB.val('NGUOI_VAY_MUON', p, 'MinhNoHo')) : 0; };
      const rs = (DB.rows('GIAODICH_VAY_MUON').filter(r => r.NgayHenTra && owing(r.NguoiID) > 0 && U.daysBetween(U.today(), r.NgayHenTra) <= 14)
          .sort((a, b) => U.daysBetween(b.NgayHenTra, a.NgayHenTra)));
      add(5, 'Hẹn trả nợ', 'trong 14 ngày tới hoặc đã quá hẹn', 'ledger', 'var(--g3)', rs.length, () => rowsOf('GIAODICH_VAY_MUON', rs));
    }
    if (can('Cong_viec_duoc_giao')) {
      const rs = DB.rows('Cong_viec_duoc_giao').filter(r => r.Trang_thai === 'Đang xử lý').sort((a, b) => String(a.Ngay_giao || '').localeCompare(String(b.Ngay_giao || '')));
      add(3, 'Task đang xử lý', rs.length > 1 ? 'giao lâu nhất trước' : '', 'check', 'var(--g1)', rs.length, () => rowsOf('Cong_viec_duoc_giao', rs));
    }
    if (can('Calendar')) {
      const evs = Cal.upcoming(7);
      add(2, 'Lịch sắp tới', '7 ngày tới', 'calendar', 'var(--g8)', evs.length, () => agenda(evs), evs.length * 46 + new Set(evs.map(ev => Cal.fmt.key(ev.s))).size * 34);
    }
    if (can('TAIKHOAN_MATKHAU')) {
      const rs = DB.rows('TAIKHOAN_MATKHAU').filter(r => r.TrangThai !== 'Dừng hoạt động' && r.NgayDoiGanNhat && U.daysBetween(r.NgayDoiGanNhat, U.today()) > C.passwordAgeWarnDays);
      add(6, 'Mật khẩu nên đổi', 'lâu hơn ' + C.passwordAgeWarnDays + ' ngày chưa đổi', 'key', 'var(--g6)', rs.length, () => rowsOf('TAIKHOAN_MATKHAU', rs));
    }
    secs.sort((a, b) => a.o - b.o);

    if (!secs.length) return '<div class="empty">Bạn chưa có quyền xem mục nào liên quan.</div>';
    const total = secs.reduce((s, x) => s + x.n, 0);
    const full = secs.filter(x => x.n), empty = secs.filter(x => !x.n);
    // Thẻ màu trên cùng: tổng số mục + nút nhảy tới từng phần (tên ngắn cho vừa điện thoại)
    const SHORT = { 1: 'Transmittal', 1.5: 'Vendor', 2: 'Lịch', 3: 'Task', 4: 'Giấy tờ', 5: 'Trả nợ', 6: 'Mật khẩu' };
    let h = `<section class="dhero2 ${total ? 'alert' : 'ok'}"><div class="dh2-m"><div class="dh2-l">Cần chú ý</div><div class="dh2-v">${total} mục</div>
      <div class="dh2-s">${total ? 'Trong mỗi phần, việc gấp nhất ở trên cùng' : 'Không có gì cần xử lý. Tốt lắm!'}</div></div>
      ${full.length > 1 ? `<div class="dh2-c">${full.map(x => `<button type="button" data-jump="s${x.o}">${Icon(x.ic, 'sm')}<span>${esc(SHORT[x.o])}</span><b>${x.n}</b></button>`).join('')}</div>` : ''}</section>`;
    // 2 cột: thẻ kế tiếp vào cột đang ngắn hơn → không còn thẻ trống kéo dài; điện thoại 1 cột vẫn đúng thứ tự (css order)
    const H = [0, 0], cols = [[], []];
    full.forEach((x, i) => { const k = H[1] < H[0] ? 1 : 0; H[k] += x.h;
      cols[k].push(card(x.title, x.ic, x.color, (x.note ? `<div class="dnote">${esc(x.note)}</div>` : '') + x.html(), `<span class="cnt">${x.n}</span>`, '', { order: i + 1, sec: 's' + x.o })); });
    if (full.length) h += cols.map(c => `<div class="dcol">${c.join('')}</div>`).join('');
    if (empty.length) h += `<section class="card dcard dwide dslim" style="order:99"><span class="gic" style="--gc:var(--ok)">${Icon('check')}</span><b>Không có gì cần lưu ý:</b> <span>${empty.map(x => esc(x.title.toLowerCase())).join(' · ')}</span></section>`;
    return h;
  }

})();
