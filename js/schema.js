// =====================================================================
//  CẤU TRÚC DỮ LIỆU & MENU — thay cho phần "Data/Views" của AppSheet.
//  Tên bảng/cột giữ đúng như Google Sheet hiện tại để dùng lại dữ liệu cũ.
//
//  Cột (field):  n = tên cột trong Sheet, l = nhãn hiển thị, t = kiểu:
//    text | longtext | number | price | date | datetime | expiry (ngày hoặc "Không thời hạn")
//    enum (opts, other=true cho phép gõ giá trị khác) | ref (ref = bảng tham chiếu)
//    image | file | email | url | phone
//  Danh sách (list): group = nhóm theo cột, filter = cột làm nút lọc nhanh (mặc định = group),
//    sort/desc = sắp xếp mặc định, cols = cột hiện thêm trong mỗi dòng, avatar: 'initials' = chữ cái đầu,
//    sum/unit = cộng cột số này cho tiêu đề nhóm, nút lọc và dòng tổng (vd 308 kiện), countUnit = đơn vị đếm dòng (mặc định "mục"),
//    sumSplit = [cột, giá trị cộng, giá trị trừ] — dòng tổng tách riêng (vd Thu / Chi / chênh lệch) thay vì cộng chung,
//    range = bộ lọc thời gian theo cột sort
//  Chi tiết (detail): stats = các mốc làm nổi bật ở đầu trang, hide = cột không hiện (vd trùng với nhãn tình trạng)
//  Thuộc tính khác: req (bắt buộc), init ('today' hoặc giá trị mặc định),
//    enc (mã hoá bằng mật khẩu chủ), v (cột ảo — hàm tính, không lưu vào Sheet), pick (ref: luôn hiện ô gõ để tìm, không hiện nút bấm)
//  Bảng: permOf = dùng chung quyền với bảng khác, cascade = bảng con xoá theo, check = kiểm tra trước khi lưu, list.alt = nút chuyển sang bảng khác
//
//  Muốn thêm cột: thêm 1 dòng vào fields (và thêm cột cùng tên trong Sheet).
//  Muốn thêm giá trị cho danh sách chọn: sửa opts.
// =====================================================================
(function () {
  const C = () => window.APP_CONFIG;
  const sum = (arr, f) => arr.reduce((s, r) => s + U.num(f(r)), 0);

  const T = {};   // định nghĩa bảng

  // ---------------- 1. THÔNG TIN CHUNG ----------------
  T.THONGTIN_CANHAN = {
    label: 'Thông tin cá nhân', key: 'ID', sheet: '1.1. THONGTIN_CANHAN',
    title: r => r.HoTen, sub: r => r.Hoc_vi, img: 'AnhChanDung',
    fields: [
      { n: 'HoTen', l: 'Họ và tên', t: 'text', req: true },
      { n: 'NgaySinh', l: 'Ngày sinh', t: 'date' },
      { n: 'Hoc_vi', l: 'Học vị', t: 'text' },
      { n: 'Nhom_mau', l: 'Nhóm máu', t: 'text' },
      { n: 'SoCCCD', l: 'Số căn cước công dân', t: 'text', enc: true },
      { n: 'NgayCap', l: 'Ngày cấp CCCD', t: 'date' },
      { n: 'NoiCap', l: 'Nơi cấp CCCD', t: 'text' },
      { n: 'DiaChiThuongTru', l: 'Địa chỉ thường trú', t: 'text' },
      { n: 'DiaChiHienTai', l: 'Địa chỉ hiện tại', t: 'text' },
      { n: 'SoDienThoai', l: 'Số điện thoại', t: 'phone' },
      { n: 'Email', l: 'Email', t: 'email' },
      { n: 'AnhChanDung', l: 'Ảnh chân dung', t: 'image' },
      { n: 'AnhCCCD_MatTruoc', l: 'CCCD mặt trước', t: 'image' },
      { n: 'AnhCCCD_MatSau', l: 'CCCD mặt sau', t: 'image' },
      { n: 'Giay_khai_sinh', l: 'Giấy khai sinh', t: 'file' },
      { n: 'GhiChu', l: 'Ghi chú', t: 'longtext' }
    ],
    list: { tcols: ['HoTen', 'NgaySinh', 'Hoc_vi', 'Nhom_mau', 'NgayCap', 'NoiCap', 'DiaChiThuongTru', 'DiaChiHienTai', 'SoDienThoai', 'Email'], cols: ['SoDienThoai', 'Email'] }
  };

  T.Gioi_thieu = {
    label: 'Giới thiệu', key: 'ID', title: r => r.HoTen, sub: r => r.Hoc_vi, img: 'AnhChanDung',
    fields: [
      { n: 'HoTen', l: 'Họ và tên', t: 'text', req: true },
      { n: 'NgaySinh', l: 'Ngày sinh', t: 'date' },
      { n: 'Hoc_vi', l: 'Học vị', t: 'text' },
      { n: 'Nhom_mau', l: 'Nhóm máu', t: 'text' },
      { n: 'Email_ca_nhan', l: 'Email cá nhân', t: 'email' },
      { n: 'Email_cong_viec', l: 'Email công việc', t: 'email' },
      { n: 'Tieu_su', l: 'Tiểu sử', t: 'longtext' },
      { n: 'AnhChanDung', l: 'Ảnh chân dung', t: 'image' },
      { n: 'GhiChu', l: 'Ghi chú', t: 'text' }
    ],
    list: { tcols: ['HoTen', 'NgaySinh', 'Hoc_vi', 'Nhom_mau', 'Email_ca_nhan', 'Email_cong_viec', 'GhiChu'], cols: ['Email_ca_nhan'] }
  };

  T.BANGCAP = {
    label: 'Bằng cấp', key: 'ID', title: r => r.TenBangCap, sub: r => [r.ChuyenNganh, r.DonViCap].filter(Boolean).join(' · '), img: 'HinhAnh',
    fields: [
      { n: 'TenBangCap', l: 'Tên bằng cấp', t: 'text', req: true },
      { n: 'LoaiBangCap', l: 'Loại bằng cấp', t: 'enum', other: true, opts: ['Tiểu học', 'THCS', 'THPT', 'Cao đẳng', 'Đại học', 'Thạc sĩ', 'Chứng chỉ', 'Quyết định', 'Khác'] },
      { n: 'ChuyenNganh', l: 'Chuyên ngành', t: 'text' },
      { n: 'Xep_loai', l: 'Xếp loại', t: 'text' },
      { n: 'DonViCap', l: 'Đơn vị cấp', t: 'text' },
      { n: 'Nam_TN', l: 'Năm tốt nghiệp', t: 'text', req: true },
      { n: 'NgayCap', l: 'Ngày cấp', t: 'date' },
      { n: 'NgayHetHan', l: 'Ngày hết hạn', t: 'expiry' },
      { n: 'SoHieuBang', l: 'Số hiệu bằng', t: 'text' },
      { n: 'SoHieuVaoSo', l: 'Số vào sổ gốc cấp bằng', t: 'text' },
      { n: 'FileScan', l: 'File scan bằng cấp', t: 'file' },
      { n: 'HinhAnh', l: 'Hình ảnh bằng cấp', t: 'image' },
      { n: 'HanConLai', l: 'Còn hạn', t: 'text', v: r => expiryText(r.NgayHetHan) }
    ],
    list: { tcols: ['TenBangCap', 'LoaiBangCap', 'ChuyenNganh', 'Xep_loai', 'DonViCap', 'Nam_TN', 'NgayCap', 'NgayHetHan', '_badge', 'SoHieuBang', 'FileScan'], badgeLabel: 'Hiệu lực', group: 'LoaiBangCap', sort: 'NgayCap', cols: ['Nam_TN'] },
    detail: { stats: ['NgayCap', 'NgayHetHan', 'HanConLai'] },
    badge: r => expiryBadge(r.NgayHetHan)
  };

  T.KINHNGHIEM = {
    label: 'Kinh nghiệm', key: 'ID', title: r => r.ViTriChucVu || r.TenCongTy, sub: r => r.Ten_Nha_may, img: 'Hinh_anh',
    fields: [
      { n: 'TenCongTy', l: 'Tên công ty chủ quản', t: 'enum', other: true, opts: ['POM - Chi nhánh Vận hành và bảo trì nhà máy điện (PECC2)', 'PESE - Công ty TNHH dịch vụ và kỹ thuật năng lượng PECC2', 'LP1PP - Ban quản lý dự án nhiệt điện dầu khí Long Phú 1 '] },
      { n: 'ViTriChucVu', l: 'Chức vụ', t: 'text' },
      { n: 'Ten_Nha_may', l: 'Tên nhà máy', t: 'longtext' },
      { n: 'Loai_hinh_nang_luong', l: 'Loại hình năng lượng', t: 'enum', opts: ['Điện gió', 'Điện mặt trời', 'Nhiệt điện'] },
      { n: 'Email', l: 'Email', t: 'email' },
      { n: 'Chu_dau_tu', l: 'Chủ đầu tư', t: 'text' },
      { n: 'Cong_suat_dat', l: 'Công suất lắp đặt', t: 'longtext' },
      { n: 'Vi_tri_Nha_may', l: 'Vị trí nhà máy', t: 'longtext' },
      { n: 'NgayBatDau', l: 'Ngày bắt đầu công tác', t: 'date' },
      { n: 'NgayKetThuc', l: 'Ngày kết thúc công tác', t: 'date' },
      { n: 'MoTaCongViec', l: 'Mô tả công việc', t: 'longtext' },
      { n: 'LyDoNghiViec', l: 'Lý do nghỉ việc', t: 'longtext' },
      { n: 'Hinh_anh', l: 'Hình ảnh tại nhà máy', t: 'image' },
      { n: 'FileHopDong', l: 'File hợp đồng/công nhận chức danh', t: 'file' }
    ],
    list: { tcols: ['TenCongTy', 'ViTriChucVu', 'Ten_Nha_may', 'Loai_hinh_nang_luong', 'Chu_dau_tu', 'NgayBatDau', 'NgayKetThuc', 'FileHopDong'], group: 'TenCongTy', sort: 'NgayBatDau', desc: true, cols: ['NgayBatDau', 'NgayKetThuc'] }
  };

  T.GIAITHUONG = {
    label: 'Giải thưởng', key: 'ID', title: r => r.TenGiaiThuong, sub: r => r.ToChucTrao, img: 'HinhAnh',
    fields: [
      { n: 'TenGiaiThuong', l: 'Tên giải thưởng', t: 'text', req: true },
      { n: 'ToChucTrao', l: 'Đơn vị trao tặng', t: 'text' },
      { n: 'NgayNhan', l: 'Ngày nhận', t: 'date' },
      { n: 'CapDo', l: 'Cấp độ', t: 'text' },
      { n: 'File_quyet_dinh', l: 'File quyết định', t: 'file' },
      { n: 'HinhAnh', l: 'Hình ảnh', t: 'image' }
    ],
    list: { tcols: ['TenGiaiThuong', 'ToChucTrao', 'NgayNhan', 'CapDo', 'File_quyet_dinh'], sort: 'NgayNhan', cols: ['NgayNhan', 'CapDo'] }
  };

  T.Khac = {
    label: 'Bài báo / Khác', key: 'ID', title: r => r.Noi_dung, sub: r => r['To chuc'],
    fields: [
      { n: 'Noi_dung', l: 'Tên bài báo', t: 'longtext', req: true },
      { n: 'Tac_gia', l: 'Nhóm tác giả', t: 'text' },
      { n: 'So_doi', l: 'Số DOI', t: 'url' },
      { n: 'To chuc', l: 'Tên tạp chí', t: 'text' },
      { n: 'Ngay_cong_khai', l: 'Ngày công khai', t: 'date' },
      { n: 'So_trang', l: 'Số trang', t: 'text' },
      { n: 'Issue', l: 'Issue', t: 'text' },
      { n: 'File_goc', l: 'File gốc', t: 'file' }
    ],
    list: { tcols: ['Noi_dung', 'Tac_gia', 'To chuc', 'Ngay_cong_khai', 'So_trang', 'Issue', 'So_doi', 'File_goc'], sort: 'Ngay_cong_khai', desc: true, cols: ['Ngay_cong_khai'] }
  };

  // ---------------- 2. HỒ SƠ ----------------
  T.Hop_dong = {
    label: 'Hợp đồng', key: 'id', title: r => r.Ten_HD, sub: r => r.Don_vi,
    fields: [
      { n: 'Ten_HD', l: 'Tên hợp đồng', t: 'text', req: true },
      { n: 'Loai_hop_dong', l: 'Loại hợp đồng', t: 'enum', opts: ['Hợp đồng đào tạo', 'Hợp đồng thử việc', 'Hợp đồng lao động', 'Thỏa thuận lương', 'Chấm dứt HĐLĐ', 'Đơn xin nghỉ việc'] },
      { n: 'So_Quyet_Dinh', l: 'Số quyết định', t: 'text' },
      { n: 'Don_vi', l: 'Đơn vị ký hợp đồng', t: 'text' },
      { n: 'Ngay_ky', l: 'Ngày ký hợp đồng', t: 'date' },
      { n: 'File_HD', l: 'File hợp đồng', t: 'file' }
    ],
    list: { tcols: ['Ten_HD', 'Loai_hop_dong', 'So_Quyet_Dinh', 'Don_vi', 'Ngay_ky', 'File_HD'], sort: 'Ngay_ky', desc: true, cols: ['Loai_hop_dong', 'Ngay_ky'] },
    detail: { stats: ['Ngay_ky', 'Loai_hop_dong'] }
  };

  T.Quyet_dinh = {
    label: 'Quyết định', key: 'ID', title: r => r.TenBangCap, sub: r => [r.ChuyenNganh, r.DonViCap].filter(Boolean).join(' · '), img: 'HinhAnh',
    fields: [
      { n: 'TenBangCap', l: 'Tên quyết định', t: 'text', req: true },
      { n: 'ChuyenNganh', l: 'Số quyết định', t: 'text' },
      { n: 'DonViCap', l: 'Đơn vị cấp', t: 'text' },
      { n: 'Nam_TN', l: 'Năm cấp', t: 'text' },
      { n: 'NgayCap', l: 'Ngày ký quyết định', t: 'date' },
      { n: 'NgayHetHan', l: 'Ngày hết hạn', t: 'expiry', init: 'Không thời hạn' },
      { n: 'FileScan', l: 'File scan', t: 'file' },
      { n: 'HinhAnh', l: 'Hình ảnh', t: 'image' }
    ],
    list: { tcols: ['TenBangCap', 'ChuyenNganh', 'DonViCap', 'NgayCap', 'NgayHetHan', '_badge', 'FileScan'], badgeLabel: 'Hiệu lực', sort: 'NgayCap', desc: true, cols: ['NgayCap'] },
    detail: { stats: ['NgayCap', 'NgayHetHan'] },
    badge: r => expiryBadge(r.NgayHetHan)
  };

  T.Chungchi_congviec = {
    label: 'Chứng chỉ công việc', key: 'ID', title: r => r.TenBangCap, sub: r => r.DonViCap, img: 'HinhAnh',
    fields: [
      { n: 'TenBangCap', l: 'Tên chứng chỉ', t: 'text', req: true },
      { n: 'DonViCap', l: 'Đơn vị cấp', t: 'text' },
      { n: 'Nam_TN', l: 'Năm cấp', t: 'text' },
      { n: 'NgayCap', l: 'Ngày cấp', t: 'date' },
      { n: 'NgayHetHan', l: 'Ngày hết hạn', t: 'expiry' },
      { n: 'FileScan', l: 'File scan', t: 'file' },
      { n: 'HinhAnh', l: 'Hình ảnh', t: 'image' },
      { n: 'HanConLai', l: 'Còn hạn', t: 'text', v: r => expiryText(r.NgayHetHan) }
    ],
    list: { tcols: ['TenBangCap', 'DonViCap', 'Nam_TN', 'NgayCap', 'NgayHetHan', '_badge', 'FileScan'], badgeLabel: 'Hiệu lực', sort: 'NgayCap', cols: ['NgayCap', 'NgayHetHan'] },
    detail: { stats: ['NgayCap', 'NgayHetHan', 'HanConLai'] },
    badge: r => expiryBadge(r.NgayHetHan)
  };

  // ---------------- 3. TÀI CHÍNH ----------------
  T.TAIKHOAN_TAICHINH = {
    label: 'Tài khoản tài chính', key: 'ID', title: r => r.TenTaiKhoan, sub: r => r.LoaiTaiSan,
    needs: ['GIAODICH_THUCHI', 'GIAODICH_VAY_MUON'],
    fields: [
      { n: 'TenTaiKhoan', l: 'Tên tài khoản', t: 'enum', other: true, opts: ['BIDV', 'Sacombank', 'Tiết kiệm'], req: true },
      { n: 'SoTK', l: 'Số tài khoản', t: 'text', enc: true },
      { n: 'LoaiTaiSan', l: 'Loại tài sản', t: 'enum', opts: ['Tiền mặt', 'Ngân hàng', 'Đầu tư', 'Tài sản khác'] },
      { n: 'SoDuHienTai', l: 'Số dư ban đầu', t: 'price' },
      { n: 'SoDu_TinhToan', l: 'Số dư thực tế', t: 'price', v: (r, db) => {
          const tc = db.rows('GIAODICH_THUCHI').filter(x => x.TaiKhoanID === r.ID);
          const vm = db.rows('GIAODICH_VAY_MUON').filter(x => x.TaiKhoanID === r.ID);
          const s = (a, f) => sum(a.filter(f), x => x.SoTien);
          return U.num(r.SoDuHienTai) + s(tc, x => x.Loai === 'Thu') - s(tc, x => x.Loai === 'Chi')
            - s(vm, x => x.LoaiGiaoDich === 'Cho vay') + s(vm, x => x.LoaiGiaoDich === 'Họ trả mình')
            + s(vm, x => x.LoaiGiaoDich === 'Đi mượn') - s(vm, x => x.LoaiGiaoDich === 'Mình trả họ');
        } }
    ],
    list: { tcols: ['TenTaiKhoan', 'LoaiTaiSan', 'SoDuHienTai', 'SoDu_TinhToan'], group: 'LoaiTaiSan', cols: ['SoDu_TinhToan'] },
    detail: { stats: ['SoDu_TinhToan', 'SoDuHienTai'] },
    related: [{ t: 'GIAODICH_THUCHI', fk: 'TaiKhoanID', l: 'Giao dịch thu chi' }, { t: 'GIAODICH_VAY_MUON', fk: 'TaiKhoanID', l: 'Giao dịch vay/mượn' }]
  };

  T.GIAODICH_THUCHI = {
    label: 'Giao dịch thu chi', key: 'ID', title: r => r.MoTa || r.DanhMuc, sub: r => r.DanhMuc,
    needs: ['TAIKHOAN_TAICHINH'],
    fields: [
      { n: 'TaiKhoanID', l: 'Tài khoản gốc', t: 'ref', ref: 'TAIKHOAN_TAICHINH' },
      { n: 'Loai', l: 'Phân loại', t: 'enum', opts: ['Thu', 'Chi'], req: true },
      { n: 'SoTien', l: 'Số tiền', t: 'price', req: true },
      { n: 'NgayGD', l: 'Ngày giao dịch', t: 'date', init: 'today' },
      { n: 'DanhMuc', l: 'Danh mục', t: 'enum', other: true, opts: ['Lương', 'Ăn uống', 'Nhà Ở', 'Di chuyển', 'Y tế'] },
      { n: 'MoTa', l: 'Mô tả', t: 'text' },
      { n: 'ThangNam', l: 'Tháng', t: 'text', v: r => { const m = U.month(r.NgayGD); return m ? m.slice(5) + '/' + m.slice(0, 4) : ''; } }   // mm/yyyy
    ],
    list: { tcols: ['NgayGD', 'Loai', 'SoTien', 'DanhMuc', 'MoTa', 'TaiKhoanID'], group: 'Loai', sort: 'NgayGD', desc: true, cols: ['SoTien', 'NgayGD', 'TaiKhoanID'], sum: 'SoTien', sumSplit: ['Loai', 'Thu', 'Chi'], countUnit: 'giao dịch', range: true },
    detail: { stats: ['SoTien', 'NgayGD', 'Loai'], hide: ['ThangNam'] },
    badge: r => r.Loai === 'Thu' ? { text: '+ ' + U.money(r.SoTien), cls: 'ok' } : { text: '− ' + U.money(r.SoTien), cls: 'bad' }
  };

  T.NGUOI_VAY_MUON = {
    label: 'Người vay/mượn', key: 'ID', title: r => r.TenNguoi, sub: r => r.SoDienThoai,
    needs: ['GIAODICH_VAY_MUON'],
    fields: [
      { n: 'TenNguoi', l: 'Tên người vay/mượn', t: 'text', req: true },
      { n: 'SoDienThoai', l: 'Số điện thoại', t: 'phone' },
      { n: 'Ghichu', l: 'Ghi chú', t: 'text' },
      { n: 'HoNoMinh', l: 'Họ đang nợ mình', t: 'price', v: (r, db) => debt(db, r.ID, 'Cho vay', 'Họ trả mình') },
      { n: 'MinhNoHo', l: 'Mình đang nợ họ', t: 'price', v: (r, db) => debt(db, r.ID, 'Đi mượn', 'Mình trả họ') },
      { n: 'TrangThaiTongQuat', l: 'Tình trạng', t: 'text', v: (r, db) => {
          const a = debt(db, r.ID, 'Cho vay', 'Họ trả mình'), b = debt(db, r.ID, 'Đi mượn', 'Mình trả họ');
          return a > 0 ? 'Họ đang nợ mình' : b > 0 ? 'Mình đang nợ họ' : 'Đã tất toán';
        } }
    ],
    list: { tcols: ['TenNguoi', 'SoDienThoai', 'HoNoMinh', 'MinhNoHo', 'TrangThaiTongQuat', 'Ghichu'], avatar: 'initials' },   // số nợ đã hiện ở nhãn màu bên phải
    detail: { stats: ['HoNoMinh', 'MinhNoHo'], hide: ['TrangThaiTongQuat'] },
    badge: (r, db) => {
      const a = debt(db, r.ID, 'Cho vay', 'Họ trả mình'), b = debt(db, r.ID, 'Đi mượn', 'Mình trả họ');
      return a > 0 ? { text: 'Nợ mình ' + U.money(a), cls: 'bad' } : b > 0 ? { text: 'Mình nợ ' + U.money(b), cls: 'warn' } : { text: 'Đã tất toán', cls: 'ok' };
    },
    related: [{ t: 'GIAODICH_VAY_MUON', fk: 'NguoiID', l: 'Lịch sử vay/mượn' }]
  };

  T.GIAODICH_VAY_MUON = {
    label: 'Giao dịch vay/mượn', key: 'ID', title: r => r.LoaiGiaoDich + ' · ' + U.money(r.SoTien), sub: r => r.GhiChu,
    needs: ['NGUOI_VAY_MUON', 'TAIKHOAN_TAICHINH'],
    fields: [
      { n: 'NguoiID', l: 'Người vay/mượn', t: 'ref', ref: 'NGUOI_VAY_MUON', req: true },
      { n: 'LoaiGiaoDich', l: 'Loại giao dịch', t: 'enum', opts: ['Cho vay', 'Họ trả mình', 'Đi mượn', 'Mình trả họ'], init: 'Cho vay', req: true },
      { n: 'SoTien', l: 'Số tiền', t: 'price', req: true },
      { n: 'NgayGD', l: 'Ngày giao dịch', t: 'date', init: 'today' },
      { n: 'NgayHenTra', l: 'Ngày hẹn trả', t: 'date' },
      { n: 'TaiKhoanID', l: 'Tài khoản nguồn', t: 'ref', ref: 'TAIKHOAN_TAICHINH' },
      { n: 'GhiChu', l: 'Nội dung', t: 'text' }
    ],
    list: { tcols: ['NgayGD', 'NguoiID', 'LoaiGiaoDich', 'SoTien', 'NgayHenTra', 'TaiKhoanID', 'GhiChu'], group: 'NguoiID', sort: 'NgayGD', desc: true, cols: ['NgayGD', 'NgayHenTra'], range: true },
    detail: { stats: ['SoTien', 'NgayGD', 'NgayHenTra'] }
  };

  // ---------------- 4. CÔNG VIỆC ----------------
  T.Danh_Ba = {
    label: 'Danh bạ', key: 'id', title: r => r.HoTen, sub: r => [r.ChucVu, r.VaiTro].filter(Boolean).join(' · '),
    fields: [
      { n: 'HoTen', l: 'Họ và tên', t: 'text', req: true },
      { n: 'ChucVu', l: 'Chức vụ', t: 'text' },
      { n: 'VaiTro', l: 'Vai trò', t: 'text' },
      { n: 'SDT', l: 'Số điện thoại', t: 'phone' },
      { n: 'DiaChi', l: 'Địa chỉ', t: 'text' },
      { n: 'Note', l: 'Ghi chú', t: 'longtext' }
    ],
    list: { tcols: ['HoTen', 'ChucVu', 'VaiTro', 'SDT', 'DiaChi', 'Note'], sort: 'HoTen', cols: ['SDT'], avatar: 'initials' }
  };

  T.Danh_sach_goi_thau = {
    label: 'Gói thầu', key: 'MaGoiThau', keyEditable: true, title: r => r.MaGoiThau, sub: r => r.Noi_dung,
    fields: [
      { n: 'MaGoiThau', l: 'Mã gói thầu', t: 'text', req: true },
      { n: 'Noi_dung', l: 'Nội dung', t: 'longtext' },
      { n: 'Tinh_trang', l: 'Tình trạng', t: 'text' },
      { n: 'Ten_NhaThau', l: 'Tên nhà thầu', t: 'text' },
      { n: 'Ten_hop_dong', l: 'Tên hợp đồng', t: 'longtext' },
      { n: 'Phu_luc_HĐ', l: 'Phụ lục hợp đồng', t: 'longtext' },
      { n: 'Loai_HĐ', l: 'Loại hợp đồng', t: 'text' },
      { n: 'Ngayky_HopDong', l: 'Ngày ký hợp đồng', t: 'date' },
      { n: 'Thoi_gian_thuchien_HĐ', l: 'Thời gian thực hiện hợp đồng', t: 'text' },
      { n: 'NgayBatDauCongViec', l: 'Ngày bắt đầu công việc', t: 'date' },
      { n: 'Ngay_ketThuc_duKien', l: 'Ngày kết thúc dự kiến', t: 'date' },
      { n: 'Han_tra_loi_ngay', l: 'Hạn trả lời transmittal (ngày)', t: 'number' }
    ],
    list: { tcols: ['MaGoiThau', 'Noi_dung', 'Tinh_trang', 'Ten_NhaThau', 'Loai_HĐ', 'Ngayky_HopDong', 'NgayBatDauCongViec', 'Ngay_ketThuc_duKien', 'Han_tra_loi_ngay'], sort: 'MaGoiThau', cols: ['Ten_NhaThau', 'Tinh_trang'] },
    related: [{ t: 'Cong_viec', fk: 'Goi_thau', l: 'Transmittal' }, { t: 'Danh_gia_vendor', fk: 'Goi_thau', l: 'Đánh giá vendor', hideEmpty: true }, { t: 'Kiem_tra_hang', fk: 'Goi_thau', l: 'Kiểm tra vật tư' }]
  };

  T.Cong_viec = {
    label: 'Transmittal', key: 'id', title: r => r.Transmittal_No || '(chưa có số)',
    sub: (r, db) => {
      const p = db.get('Danh_Ba', r.Nguoi_giaoviec), c = transferred(r) && db.get('Danh_Ba', r.Chuyen_cho);
      return [p ? 'Giao: ' + p.HoTen : r.Goi_thau, c && 'Chuyển cho: ' + c.HoTen].filter(Boolean).join(' · ');
    },
    needs: ['Danh_sach_goi_thau', 'Danh_Ba'],
    fields: [
      { n: 'Goi_thau', l: 'Gói thầu', t: 'ref', ref: 'Danh_sach_goi_thau', req: true },
      { n: 'Transmittal_No', l: 'Số transmittal', t: 'text', req: true },
      { n: 'Date_Incoming', l: 'Ngày nhận tài liệu', s: 'Ngày nhận', t: 'date', init: 'today', req: true },
      { n: 'Nguoi_giaoviec', l: 'Người giao việc', t: 'ref', ref: 'Danh_Ba' },
      { n: 'Ngay_giao_viec', l: 'Ngày giao việc', t: 'date', init: 'today' },   // cột mới (03/11/2026) — phải có tiêu đề cột trên tab Cong_viec
      { n: 'Nguoi_nhan_Trans', l: 'Người nhận tài liệu', t: 'ref', ref: 'Danh_Ba' },
      // Phân công lại cho người khác → không tính hạn / trễ hạn nữa
      { n: 'Chuyen_cho', l: 'Chuyển cho (phân công lại)', t: 'ref', ref: 'Danh_Ba' },
      { n: 'Ngay_hoan_thanh', l: 'Ngày hoàn thành', t: 'date' },
      { n: 'Ghi_chu', l: 'Ghi chú', t: 'longtext' },
      { n: 'Deadline', l: 'Hạn trả lời', t: 'date', v: (r, db) => U.isoOf(deadlineOf(r, db)) },
      { n: 'TrangThai', l: 'Trạng thái', t: 'text', v: (r, db) => transStatus(r, db) },
      { n: 'Tinh_trang_xl', l: 'Tình trạng', t: 'text', v: r => transferred(r) ? 'Đã chuyển' : r.Ngay_hoan_thanh ? 'Đã xử lý' : 'Đang xử lý' }
    ],
    list: { group: 'Tinh_trang_xl', groupOrder: ['Đang xử lý', 'Đã xử lý', 'Đã chuyển'], filter: 'Goi_thau', lead: 'Goi_thau', sort: 'Date_Incoming', desc: true, cols: ['Date_Incoming', 'Deadline'], range: true },
    detail: { stats: ['Date_Incoming', 'Deadline', 'Ngay_hoan_thanh'], hide: ['TrangThai', 'Tinh_trang_xl'],
      progress: r => transferred(r) ? null : { from: 'Date_Incoming', to: 'Deadline', done: 'Ngay_hoan_thanh' } },   // thanh thời hạn ở đầu trang chi tiết
    // Đang xử lý: đếm ngược số ngày đến hạn; đã xử lý: đúng hạn / trễ hạn; đã chuyển: không tính hạn
    badge: (r, db) => {
      if (transferred(r)) return { text: 'Đã chuyển', cls: 'muted' };
      if (r.Ngay_hoan_thanh) { const s = transStatus(r, db); return { text: s, cls: s === 'Trễ hạn' ? 'warn' : 'ok' }; }
      const dl = deadlineOf(r, db);
      if (!dl) return { text: 'Đang xử lý', cls: 'info' };
      const n = U.daysBetween(U.today(), dl);
      return n < 0 ? { text: 'Quá ' + (-n) + ' ngày', cls: 'bad' } : { text: n === 0 ? 'Hạn hôm nay' : 'Còn ' + n + ' ngày', cls: n <= 3 ? 'warn' : 'info' };
    },
    related: [{ t: 'Document_no_In', fk: 'id_transmittal', l: 'Tài liệu đến' }, { t: 'Document_no_Out', fk: 'id_transmittal', l: 'Tài liệu đi (trả lời)' }],
    // Form thêm / sửa transmittal: nhập luôn các tài liệu đến (mỗi dòng 1 tài liệu, lưu vào Document_no_In);
    // tài liệu mới lấy "Ngày nhận" = Ngày nhận tài liệu của transmittal. File đính kèm từng tài liệu: mở tài liệu ở trang transmittal.
    inline: { t: 'Document_no_In', fk: 'id_transmittal', label: 'Tài liệu trong transmittal', unit: 'tài liệu', ic: 'inbox',
      cols: [{ n: 'Document Number', l: 'Mã tài liệu', w: 'minmax(0, 1.65fr)' }, { n: 'Description', l: 'Tên tài liệu', w: 'minmax(0, 2fr)' },
        { n: 'Rev', l: 'Rev.', w: '62px' }, { n: 'Purpose', l: 'Mục đích', w: '168px' }],
      date: ['Ngay_guiDen', 'Date_Incoming'] }
  };

  // Bảng ghép CHỈ ĐỂ XEM (virtual: không tải / lưu trên máy chủ): mỗi tài liệu đến 1 dòng, kèm thông tin transmittal của nó;
  // transmittal chưa nhập tài liệu vẫn có 1 dòng. Dòng = { id, _no, _tr: dòng Cong_viec, _doc: dòng Document_no_In | null }.
  // Danh sách Transmittal (js/transgrid.js) vẽ bảng này bằng js/grid.js; bấm dòng → trang transmittal.
  const TR = (r, n) => r._tr[n];
  T.TRANS_DOC = {
    virtual: true, label: 'Transmittal', key: 'id', title: r => r._tr.Transmittal_No || '(chưa có số)',
    fields: [
      { n: 'STT', l: 'No', t: 'number', plain: true, w: 74, v: r => r._no },
      { n: 'Goi_thau', l: 'Gói thầu', t: 'ref', ref: 'Danh_sach_goi_thau', w: 96, v: r => TR(r, 'Goi_thau') },
      { n: 'Transmittal_No', l: 'Số transmittal', t: 'text', w: 128, v: r => TR(r, 'Transmittal_No') },
      { n: 'Doc_No', l: 'Mã tài liệu', t: 'text', w: 270, v: r => r._doc ? r._doc['Document Number'] : '' },
      { n: 'Doc_Name', l: 'Tên tài liệu', t: 'text', w: 330, v: r => r._doc ? r._doc.Description : '' },
      { n: 'Rev', l: 'Rev.', t: 'text', w: 66, v: r => r._doc ? r._doc.Rev : '' },
      { n: 'Date_Incoming', l: 'Ngày nhận tài liệu', t: 'date', w: 158, v: r => TR(r, 'Date_Incoming') },
      { n: 'Nguoi_giaoviec', l: 'Người giao việc', t: 'ref', ref: 'Danh_Ba', w: 160, v: r => TR(r, 'Nguoi_giaoviec') },
      { n: 'Ngay_giao_viec', l: 'Ngày giao việc', t: 'date', w: 142, v: r => TR(r, 'Ngay_giao_viec') },
      { n: 'Chuyen_cho', l: 'Chuyển lại cho', t: 'ref', ref: 'Danh_Ba', w: 156, v: r => TR(r, 'Chuyen_cho') },
      { n: 'Ngay_hoan_thanh', l: 'Ngày hoàn thành', t: 'date', w: 150, v: r => TR(r, 'Ngay_hoan_thanh') },
      { n: 'Nguoi_nhan_Trans', l: 'Người nhận phát hành tài liệu', t: 'ref', ref: 'Danh_Ba', w: 240, v: r => TR(r, 'Nguoi_nhan_Trans') },
      { n: 'Status', l: 'Status', t: 'enum', opts: ['Đang xử lý', 'Hoàn thành', 'Đã chuyển'], w: 112,
        v: r => transferred(r._tr) ? 'Đã chuyển' : r._tr.Ngay_hoan_thanh ? 'Hoàn thành' : 'Đang xử lý' },
      { n: 'Deadline', l: 'Hạn trả lời', t: 'date', w: 126, v: (r, db) => U.isoOf(deadlineOf(r._tr, db)) },
      { n: 'Ghi_chu', l: 'Ghi chú', t: 'text', w: 240, v: r => TR(r, 'Ghi_chu') },
      // Trả lời (Tài liệu đi ghép theo mã tài liệu; tài liệu đi không ghi mã = áp cho mọi tài liệu của transmittal)
      { n: 'Out_Trans', l: 'Số Transmittal Out', t: 'text', w: 156, v: r => outOf(r, 'So_Transmittal_Out') },
      { n: 'Out_CaRs', l: 'Số CaRs', t: 'text', w: 170, v: r => outOf(r, 'So_CaRs') },
      { n: 'Out_Status', l: 'Trạng thái Out', t: 'text', w: 132, v: r => outOf(r, 'Status', s => s.split(':')[0].trim()) },
      { n: 'Purpose', l: 'Mục đích', t: 'text', w: 160, v: r => r._doc ? r._doc.Purpose : '' },
      { n: 'Doc_Date', l: 'Ngày nhận (ghi ở tài liệu)', s: 'Ngày nhận TL', t: 'date', w: 136, v: r => r._doc ? r._doc.Ngay_guiDen : '' }
    ],
    // Cột "Thời hạn": Còn / Quá N ngày, Đúng / Trễ hạn, Đã chuyển (như nhãn của transmittal)
    badge: (r, db) => T.Cong_viec.badge(r._tr, db),
    list: { badgeLabel: 'Thời hạn', countUnit: 'tài liệu',
      tcols: ['STT', 'Goi_thau', 'Transmittal_No', 'Doc_No', 'Doc_Name', 'Rev', 'Date_Incoming', 'Nguoi_giaoviec', 'Ngay_giao_viec',
        'Chuyen_cho', 'Ngay_hoan_thanh', 'Nguoi_nhan_Trans', 'Status', 'Deadline', '_badge', 'Ghi_chu', 'Out_Trans', 'Out_CaRs', 'Out_Status'],
      newCols: { v: 2, cols: ['Out_Trans', 'Out_CaRs', 'Out_Status'] } }   // cột thêm sau 0.14.0 → tự thêm vào bộ cột người dùng đã lưu
  };
  // Giá trị Out của 1 dòng: các tài liệu đi khớp, bỏ trùng, cách nhau dấu phẩy
  const outOf = (r, n, fm) => [...new Set((r._outs || []).map(o => String(o[n] ?? '').trim()).filter(Boolean).map(fm || (x => x)))].join(', ');
  // Dòng của bảng ghép: số No theo thứ tự nhận (cũ nhất = 1), như sổ theo dõi Excel — lọc / sắp xếp không đổi số
  function transDocRows(db) {
    const docs = new Map(), outs = new Map();
    db.rows('Document_no_In').forEach(d => { const k = String(d.id_transmittal || ''); if (!docs.has(k)) docs.set(k, []); docs.get(k).push(d); });
    db.rows('Document_no_Out').forEach(d => { const k = String(d.id_transmittal || ''); if (!outs.has(k)) outs.set(k, []); outs.get(k).push(d); });
    const codes = o => U.splitList(o['Document Number']).map(U.norm);
    // Tài liệu đi của 1 dòng: ghi đúng mã tài liệu này; không có thì các tài liệu đi không ghi mã (áp cho cả transmittal)
    const outsOf = (tr, d) => {
      const os = outs.get(String(tr.id)) || [];
      if (!d) return os;
      const k = U.norm(String(d['Document Number'] || '').trim()), hit = k ? os.filter(o => codes(o).includes(k)) : [];
      return hit.length ? hit : os.filter(o => !codes(o).length);
    };
    const trs = db.rows('Cong_viec').slice().sort((a, b) => String(a.Date_Incoming || '9999').localeCompare(String(b.Date_Incoming || '9999'))
      || String(a.Transmittal_No || '').localeCompare(String(b.Transmittal_No || ''), 'vi', { numeric: true }));
    const out = [];
    trs.forEach(tr => {
      const ds = (docs.get(String(tr.id)) || []).slice().sort((a, b) => String(a['Document Number'] || '').localeCompare(String(b['Document Number'] || ''), 'vi', { numeric: true }));
      if (!ds.length) out.push({ id: 'T|' + tr.id, _tr: tr, _doc: null, _outs: outsOf(tr, null) });
      ds.forEach(d => out.push({ id: 'D|' + d.id, _tr: tr, _doc: d, _outs: outsOf(tr, d) }));
    });
    out.forEach((r, i) => { r._no = i + 1; });
    return out;
  }

  T.Document_no_In = {
    label: 'Tài liệu đến', key: 'id', title: r => r['Document Number'], sub: r => r.Description,
    needs: ['Cong_viec'],
    fields: [
      { n: 'id_transmittal', l: 'Transmittal', t: 'ref', ref: 'Cong_viec', req: true },
      { n: 'Document Number', l: 'Số tài liệu', t: 'text', req: true },
      { n: 'Description', l: 'Mô tả', t: 'longtext' },
      { n: 'Rev', l: 'Rev', t: 'enum', other: true, opts: ['A', 'B', 'C', 'D', 'E', '0', '1', '2', '3'] },
      { n: 'Purpose', l: 'Mục đích', t: 'enum', opts: ['FA: For Approval', 'FR: For Reference', 'FC: For Construction', 'FD : For As-Built', 'FI : For Information'] },
      { n: 'File', l: 'File', t: 'file' },
      { n: 'Ngay_guiDen', l: 'Ngày nhận', t: 'date', init: 'today' }
    ],
    list: { tcols: ['Ngay_guiDen', 'id_transmittal', 'Document Number', 'Description', 'Rev', 'Purpose', 'File'], group: 'Purpose', sort: 'Ngay_guiDen', desc: true, cols: ['Rev', 'id_transmittal'], range: true }
  };

  // Tài liệu đi = trả lời transmittal: Số Transmittal Out (Document Control cấp), Số CaRs (comm sheet), Trạng thái Out (A–E).
  // "Mã tài liệu trả lời" ghép với tài liệu đến cùng mã (bảng Transmittal mỗi tài liệu 1 dòng); để trống = áp cho mọi tài liệu của transmittal.
  const OUT_ST = { A: 'ok', B: 'info', C: 'bad', D: 'muted', E: 'muted' };
  T.Document_no_Out = {
    label: 'Tài liệu đi', key: 'id',
    title: r => [r.So_Transmittal_Out, r.So_CaRs].filter(Boolean).join(' · ') || r['Document Number'] || '(chưa có số)',
    sub: r => [r['Document Number'], r.Description].filter(Boolean).join(' — '),
    needs: ['Cong_viec'],
    fields: [
      { n: 'id_transmittal', l: 'Transmittal', t: 'ref', ref: 'Cong_viec', req: true },
      // 2 cột mới (03/11/2026) — phải có tiêu đề cột trên tab Document_no_Out của Sheet
      { n: 'So_Transmittal_Out', l: 'Số Transmittal Out', t: 'text', ph: 'VD: T-0360 — để trống nếu Document Control chưa cấp số' },
      { n: 'So_CaRs', l: 'Số CaRs', t: 'text', ph: 'VD: CaRs 0239 (R1)' },
      { n: 'Status', l: 'Trạng thái Out', t: 'enum', opts: ['A: Approved', 'B: Approved with comments', 'C: Disapproved', 'D: Accepted for information', 'E: Accepted for information with comments'] },
      { n: 'Ngay_hoan_hanh', l: 'Ngày phát hành', t: 'date', init: 'today' },
      { n: 'Document Number', l: 'Mã tài liệu trả lời', t: 'text', ph: 'Để trống = mọi tài liệu của transmittal',
        hint: 'Chỉ trả lời một vài tài liệu của transmittal: ghi mã các tài liệu đó, cách nhau dấu phẩy.' },
      { n: 'Description', l: 'Mô tả', t: 'longtext' },
      { n: 'Rev', l: 'Rev', t: 'text' },
      { n: 'File', l: 'File (comm sheet)', t: 'file' }
    ],
    list: { tcols: ['Ngay_hoan_hanh', 'id_transmittal', 'So_Transmittal_Out', 'So_CaRs', 'Status', 'Document Number', 'Description', 'Rev', 'File'], group: 'Status', sort: 'Ngay_hoan_hanh', desc: true, cols: ['Ngay_hoan_hanh', 'id_transmittal'], range: true },
    badge: r => { const s = String(r.Status || '').split(':')[0].trim(); return s ? { text: 'Trạng thái ' + s, cls: OUT_ST[s] || '' } : null; }
  };

  // ---------------- ĐÁNH GIÁ VENDOR (nhà cung cấp / nhà sản xuất / nhà thầu phụ) ----------------
  // Danh_gia_vendor: mỗi thư / công văn / transmittal đệ trình 1 dòng (tiến độ, công văn phát hành).
  // Vendor_danh_gia: các vendor trong thư, mỗi hạng mục của 1 vendor 1 dòng (kết quả) — dùng chung quyền với Danh_gia_vendor (permOf).
  // Hạn xử lý = Ngày tới + "Hạn trả lời (ngày)" của gói thầu; đang chờ nhà thầu bổ sung thì không tính trễ.
  const V_ST = ['Đang đánh giá', 'Chờ nhà thầu bổ sung', 'Đang trình ký', 'Đã phát hành'];
  const V_KQ = ['Chấp thuận', 'Yêu cầu làm rõ', 'Không chấp thuận'];
  const vendorIssued = r => r.Trang_thai === V_ST[3];
  const vendorWaiting = r => r.Trang_thai === V_ST[1];
  const vendorDue = r => !vendorIssued(r) && !vendorWaiting(r);   // việc đang ở phía mình → tính hạn
  // Vendor của 1 thư (dựng sẵn theo thư, dữ liệu đổi thì dựng lại)
  let vIdx = { rows: null, n: -1, m: new Map() };
  function vendorsOf(r, db) {
    const rows = db.rows('Vendor_danh_gia');
    if (vIdx.rows !== rows || vIdx.n !== rows.length) {
      vIdx = { rows, n: rows.length, m: new Map() };
      rows.forEach(x => { const k = String(x.id_danh_gia || ''); if (!vIdx.m.has(k)) vIdx.m.set(k, []); vIdx.m.get(k).push(x); });
    }
    return vIdx.m.get(String(r.id)) || [];
  }
  // Tên vendor (hoặc hạng mục) không trùng của 1 thư — 1 vendor có thể có nhiều hạng mục
  const vendorNames = (r, db, col = 'Ten_vendor') => { const m = new Map(); vendorsOf(r, db).forEach(x => { const s = String(x[col] || '').trim(), k = U.norm(s); if (s && !m.has(k)) m.set(k, s); }); return [...m.values()]; };
  // 'Đúng hạn' | 'Trễ hạn' (đã phát hành) · 'Quá hạn' | 'Đang xử lý' · 'Chờ nhà thầu' · '' (đã phát hành nhưng thiếu ngày)
  function vendorStatus(r, db) {
    if (vendorWaiting(r)) return 'Chờ nhà thầu';
    const dl = deadlineOf(r, db, 'Ngay_toi');
    if (vendorIssued(r)) return !r.Ngay_phat_hanh || !dl ? '' : U.parseDate(r.Ngay_phat_hanh) > dl ? 'Trễ hạn' : 'Đúng hạn';
    return dl && U.parseDate(U.today()) > dl ? 'Quá hạn' : 'Đang xử lý';
  }

  T.Danh_gia_vendor = {
    label: 'Đánh giá vendor', key: 'id', title: r => r.So_cong_van || '(chưa có số)',
    sub: (r, db) => { const n = vendorNames(r, db); return [r.Goi_thau, n.slice(0, 3).join(', ') + (n.length > 3 ? ` và ${n.length - 3} vendor khác` : '')].filter(Boolean).join(' · '); },
    needs: ['Danh_sach_goi_thau', 'Danh_Ba', 'Vendor_danh_gia'],
    cascade: { t: 'Vendor_danh_gia', fk: 'id_danh_gia', unit: 'vendor' },   // xoá thư thì xoá luôn các vendor trong thư
    fields: [
      { n: 'Goi_thau', l: 'Gói thầu', t: 'ref', ref: 'Danh_sach_goi_thau', req: true },
      { n: 'So_cong_van', l: 'Tên công văn / Thư / Trans', t: 'text', req: true, w: 250, ph: 'VD: LP1/PAC22-LP1PP/G/T-0506' },
      { n: 'Ngay_toi', l: 'Ngày tới', t: 'date', init: 'today', req: true },
      { n: 'Nguoi_giao', l: 'Người giao', t: 'ref', ref: 'Danh_Ba' },
      { n: 'So_luong_vendor', l: 'Số lượng vendor', t: 'number', v: (r, db) => vendorNames(r, db).length },
      { n: 'Ten_vendor', l: 'Tên vendor', t: 'text', w: 260, v: (r, db) => vendorNames(r, db).join('; ') },
      { n: 'Hang_muc', l: 'Hạng mục / thiết bị', t: 'text', w: 240, v: (r, db) => vendorNames(r, db, 'Hang_muc').join('; ') },
      { n: 'Ket_qua', l: 'Kết quả', t: 'text', w: 210, v: (r, db) => {
        const vs = vendorsOf(r, db), c = V_KQ.map(k => [k, vs.filter(x => x.Ket_qua === k).length]).filter(x => x[1]), no = vs.filter(x => !x.Ket_qua).length;
        if (!c.length || (c.length === 1 && !no)) return c.length ? c[0][0] : '';   // mọi vendor cùng 1 kết quả → ghi gọn
        return [...c.map(([k, n]) => n + ' ' + k.toLowerCase()), no && no + ' chưa có'].filter(Boolean).join(' · ');
      } },
      { n: 'Trang_thai', l: 'Trạng thái phát hành', t: 'enum', opts: V_ST, init: V_ST[0], req: true, w: 178 },
      { n: 'Han_xu_ly', l: 'Hạn xử lý', t: 'date', v: (r, db) => U.isoOf(deadlineOf(r, db, 'Ngay_toi')) },
      { n: 'So_CV_phat_hanh', l: 'Số công văn phát hành', t: 'text', ph: 'Để trống nếu văn thư chưa cấp số' },
      { n: 'Ngay_phat_hanh', l: 'Ngày phát hành', t: 'date' },
      { n: 'Trinh_lai_cua', l: 'Trình lại của thư', t: 'ref', ref: 'Danh_gia_vendor', pick: true, w: 210,
        hint: 'Chọn thư trước nếu nhà thầu trình lại hồ sơ của vendor đã nộp.' },
      { n: 'Ghi_chu', l: 'Ghi chú', t: 'longtext' },
      { n: 'File_phat_hanh', l: 'File phát hành', t: 'file' }
    ],
    list: { tcols: ['Goi_thau', 'So_cong_van', 'Ngay_toi', 'So_luong_vendor', 'Ten_vendor', 'Hang_muc', 'Ket_qua', 'Nguoi_giao', 'Trang_thai', '_badge', 'Han_xu_ly',
        'Ngay_phat_hanh', 'So_CV_phat_hanh', 'File_phat_hanh', 'Trinh_lai_cua', 'Ghi_chu'],
      newCols: { v: 2, cols: ['Hang_muc'], after: 'Ten_vendor' },   // cột thêm sau 0.20.1
      badgeLabel: 'Thời hạn', group: 'Trang_thai', filter: 'Goi_thau', lead: 'Goi_thau', sort: 'Ngay_toi', desc: true, cols: ['Ngay_toi', 'Trang_thai'], range: true,
      sum: 'So_luong_vendor', unit: 'vendor', countUnit: 'thư', alt: { key: 'Vendor_danh_gia', l: 'Theo vendor', ic: 'users', d: 'Mỗi vendor 1 dòng: tra kết quả từng vendor, từng hạng mục' } },
    detail: { stats: ['Ngay_toi', 'Han_xu_ly', 'Ngay_phat_hanh', 'So_luong_vendor'], hide: ['Ten_vendor', 'Hang_muc', 'Ket_qua'],
      progress: r => vendorWaiting(r) || (vendorIssued(r) && !r.Ngay_phat_hanh) ? null : { from: 'Ngay_toi', to: 'Han_xu_ly', done: 'Ngay_phat_hanh' } },
    badge: (r, db) => {
      const s = vendorStatus(r, db);
      if (vendorWaiting(r)) return { text: s, cls: 'muted' };
      if (vendorIssued(r)) return s ? { text: s, cls: s === 'Trễ hạn' ? 'warn' : 'ok' } : { text: 'Đã phát hành', cls: 'ok' };
      const dl = deadlineOf(r, db, 'Ngay_toi');
      if (!dl) return { text: 'Đang xử lý', cls: 'info' };
      const n = U.daysBetween(U.today(), dl);
      return n < 0 ? { text: 'Quá ' + (-n) + ' ngày', cls: 'bad' } : { text: n === 0 ? 'Hạn hôm nay' : 'Còn ' + n + ' ngày', cls: n <= 3 ? 'warn' : 'info' };
    },
    related: [{ t: 'Vendor_danh_gia', fk: 'id_danh_gia', l: 'Vendor trong thư' }, { t: 'Danh_gia_vendor', fk: 'Trinh_lai_cua', l: 'Các lần trình lại', hideEmpty: true }],
    inline: { t: 'Vendor_danh_gia', fk: 'id_danh_gia', label: 'Vendor trong thư', unit: 'vendor', ic: 'users', uniq: ['Ten_vendor', 'Hang_muc'],
      hint: 'Một vendor có nhiều hạng mục thì ghi mỗi hạng mục 1 dòng.',
      cols: [{ n: 'Ten_vendor', l: 'Tên vendor', w: 'minmax(0, 1.7fr)' }, { n: 'Hang_muc', l: 'Hạng mục / thiết bị', w: 'minmax(0, 1.7fr)' }, { n: 'Ket_qua', l: 'Kết quả', w: '176px' }] },
    // Kiểm tra trước khi lưu: out = giá trị trên form (được sửa), kids = các vendor đang nhập (null = không được sửa vendor)
    check: (out, kids) => {
      const errs = []; let note = '';
      if (out.Ngay_phat_hanh && vendorDue(out)) { out.Trang_thai = V_ST[3]; note = 'trạng thái chuyển sang ' + V_ST[3]; }   // có ngày phát hành → đã phát hành
      if (vendorIssued(out) && !out.Ngay_phat_hanh) errs.push(['Ngay_phat_hanh', 'Đã phát hành thì cần ngày phát hành']);
      if (out.Ngay_phat_hanh && out.Ngay_toi && out.Ngay_phat_hanh < out.Ngay_toi) errs.push(['Ngay_phat_hanh', 'Ngày phát hành sớm hơn ngày tới']);
      const no = kids && vendorIssued(out) ? kids.filter(x => !x.Ket_qua).length : 0;
      const ask = !kids || !vendorIssued(out) ? '' : !kids.length ? 'Thư đã phát hành nhưng chưa nhập vendor nào nên sẽ không vào thống kê. Vẫn lưu?'
        : no ? `Thư đã phát hành nhưng ${no} vendor chưa chọn kết quả. Vẫn lưu?` : '';
      return { errs, ask, note };
    }
  };

  const V_CLS = { 'Chấp thuận': 'ok', 'Yêu cầu làm rõ': 'warn', 'Không chấp thuận': 'bad' };
  const vParent = (r, db) => db.get('Danh_gia_vendor', r.id_danh_gia) || {};
  T.Vendor_danh_gia = {
    label: 'Vendor', key: 'id', permOf: 'Danh_gia_vendor', title: r => r.Ten_vendor,
    sub: (r, db) => [r.Hang_muc, vParent(r, db).Goi_thau].filter(Boolean).join(' · '),
    needs: ['Danh_gia_vendor', 'Danh_sach_goi_thau'],
    fields: [
      { n: 'id_danh_gia', l: 'Thư đệ trình', t: 'ref', ref: 'Danh_gia_vendor', req: true, pick: true, w: 250 },
      { n: 'Ten_vendor', l: 'Tên vendor', t: 'enum', other: true, opts: [], req: true, w: 260 },
      { n: 'Hang_muc', l: 'Hạng mục / thiết bị', t: 'text', w: 220 },
      { n: 'Ket_qua', l: 'Kết quả', t: 'enum', opts: V_KQ, w: 160 },
      { n: 'Goi_thau', l: 'Gói thầu', t: 'ref', ref: 'Danh_sach_goi_thau', w: 96, v: (r, db) => vParent(r, db).Goi_thau || '' },
      { n: 'Ngay_toi', l: 'Ngày tới', t: 'date', v: (r, db) => vParent(r, db).Ngay_toi || '' },
      { n: 'Trang_thai', l: 'Trạng thái phát hành', t: 'enum', opts: V_ST, w: 178, v: (r, db) => vParent(r, db).Trang_thai || '' },
      { n: 'So_CV_phat_hanh', l: 'Số công văn phát hành', t: 'text', v: (r, db) => vParent(r, db).So_CV_phat_hanh || '' },
      { n: 'Ngay_phat_hanh', l: 'Ngày phát hành', t: 'date', v: (r, db) => vParent(r, db).Ngay_phat_hanh || '' }
    ],
    list: { tcols: ['Ten_vendor', 'Hang_muc', 'Goi_thau', 'Ket_qua', 'id_danh_gia', 'Ngay_toi', 'Trang_thai', 'So_CV_phat_hanh', 'Ngay_phat_hanh'],
      group: 'Ket_qua', sort: 'Ngay_toi', desc: true, cols: ['id_danh_gia'], range: true, countUnit: 'lượt vendor',
      alt: { key: 'Danh_gia_vendor', l: 'Theo thư', ic: 'mail', d: 'Mỗi thư / công văn / transmittal 1 dòng' } },
    badge: r => r.Ket_qua ? { text: r.Ket_qua, cls: V_CLS[r.Ket_qua] || 'info' } : { text: 'Chưa có kết quả', cls: 'muted' }
  };

  T.Cong_viec_duoc_giao = {
    label: 'Task', key: 'id', title: r => r.Ten_cong_viec, sub: r => r.Ghi_chu,
    needs: ['Danh_Ba'],
    fields: [
      { n: 'Ten_cong_viec', l: 'Tên công việc', t: 'longtext', req: true },
      { n: 'Ngay_giao', l: 'Ngày nhận việc', t: 'date', init: 'today' },
      { n: 'Nguoi_giao', l: 'Người giao việc', t: 'ref', ref: 'Danh_Ba' },
      { n: 'Trang_thai', l: 'Trạng thái', t: 'enum', other: true, opts: ['Đang xử lý', 'Đã xử lý'], init: 'Đang xử lý' },
      { n: 'Ngay_hoan_thanh', l: 'Ngày hoàn thành', t: 'date' },
      { n: 'Ghi_chu', l: 'Ghi chú', t: 'longtext' }
    ],
    list: { tcols: ['Ten_cong_viec', 'Ngay_giao', 'Nguoi_giao', 'Trang_thai', 'Ngay_hoan_thanh', 'Ghi_chu'], group: 'Trang_thai', sort: 'Ngay_giao', desc: true, cols: ['Ngay_giao', 'Nguoi_giao'], range: true },
    detail: { stats: ['Ngay_giao', 'Ngay_hoan_thanh'] },
    badge: r => r.Trang_thai === 'Đang xử lý' ? { text: 'Đang xử lý', cls: 'info' } : { text: r.Trang_thai, cls: 'ok' }
  };

  T.Kiem_tra_hang = {
    label: 'Kiểm tra vật tư', key: 'id', title: r => r.Noi_dung, sub: r => r.Ghi_chu, img: 'Hinh_anh',
    needs: ['Danh_sach_goi_thau'],
    fields: [
      { n: 'Phan_loai', l: 'Phân loại', t: 'enum', opts: ['Kiểm đếm', 'Mở kiện', 'Thống kê Vật tư'] },
      { n: 'Goi_thau', l: 'Gói thầu', t: 'ref', ref: 'Danh_sach_goi_thau', req: true },
      { n: 'So_luong', l: 'Số lượng', t: 'number' },
      { n: 'Noi_dung', l: 'Nội dung', t: 'longtext', req: true },
      { n: 'Ngay_thuc_hien', l: 'Ngày thực hiện', t: 'date', init: 'today' },
      { n: 'Ngay_hoan_thanh', l: 'Ngày hoàn thành', t: 'date' },
      { n: 'Ghi_chu', l: 'Ghi chú', t: 'longtext' },
      { n: 'Hinh_anh', l: 'Hình ảnh', t: 'image' },
      { n: 'File', l: 'File đính kèm', t: 'file' }
    ],
    list: { tcols: ['Ngay_thuc_hien', 'Goi_thau', 'Phan_loai', 'Noi_dung', 'So_luong', 'Ngay_hoan_thanh', '_badge', 'Ghi_chu', 'Hinh_anh'], badgeLabel: 'Tình trạng', group: 'Phan_loai', filter: 'Goi_thau', lead: 'Goi_thau', sort: 'Ngay_thuc_hien', desc: true, cols: ['So_luong', 'Ngay_thuc_hien'], sum: 'So_luong', unit: 'kiện', countUnit: 'lần', range: true },
    detail: { stats: ['So_luong', 'Ngay_thuc_hien', 'Ngay_hoan_thanh'] },
    badge: r => r.Ngay_hoan_thanh ? { text: 'Hoàn thành', cls: 'ok' } : { text: 'Chưa xong', cls: 'bad' }
  };

  T.Tool = {
    label: 'Công cụ', key: 'id', title: r => r.Ten_cong_cu,
    fields: [{ n: 'Ten_cong_cu', l: 'Tên công cụ', t: 'text', req: true }, { n: 'File', l: 'File', t: 'file' }],
    list: { tcols: ['Ten_cong_cu', 'File'], sort: 'Ten_cong_cu' }
  };

  T.Link = {
    label: 'Link', key: 'id', title: r => r.Noi_dung, sub: r => r.Link,
    fields: [
      { n: 'Noi_dung', l: 'Nội dung', t: 'text', req: true },
      { n: 'Phan_loai', l: 'Phân loại', t: 'enum', other: true, opts: ['Công cụ', 'Công việc - LP1'] },
      { n: 'Link', l: 'Link', t: 'url', req: true }
    ],
    list: { tcols: ['Noi_dung', 'Phan_loai', 'Link'], group: 'Phan_loai', sort: 'Noi_dung' }
  };

  T.Calendar = {
    label: 'Lịch', key: 'id', title: r => r.TenSuKien, sub: r => U.fmtDateTime(r.NgayBatDau) + (r.NgayKetThuc ? ' → ' + U.fmtDateTime(r.NgayKetThuc) : ''),
    fields: [
      { n: 'TenSuKien', l: 'Tên sự kiện', t: 'text', req: true },
      { n: 'NgayBatDau', l: 'Bắt đầu', t: 'datetime', req: true },
      { n: 'NgayKetThuc', l: 'Kết thúc', t: 'datetime' },
      // Cột mới (0.16.0): trống = theo mặc định nhắc trên máy (đặt ở trang Lịch) — js/cal.js
      { n: 'Nhac_truoc', l: 'Nhắc trước', t: 'enum', opts: ['Không nhắc', 'Đúng giờ', '5 phút', '10 phút', '15 phút', '30 phút', '1 giờ', '2 giờ', '1 ngày', '2 ngày'],
        hint: 'Để trống = theo mặc định nhắc trên máy này (đặt ở trang Lịch)' }
    ],
    // Trang Lịch (js/cal.js): xem Tháng / Tuần; "Danh sách" = bảng với các cột dưới đây
    list: { tcols: ['TenSuKien', 'NgayBatDau', 'NgayKetThuc', 'Nhac_truoc'], newCols: { v: 2, cols: ['Nhac_truoc'] }, desc: true, type: 'calendar', sort: 'NgayBatDau' },
    detail: { stats: ['NgayBatDau', 'NgayKetThuc'] }
  };

  // ---------------- 5. HÌNH ẢNH (gộp 7 bảng ảnh cũ thành 1 bảng + album) ----------------
  T.ALBUM = {
    label: 'Album', key: 'id', title: r => r.Ten_album, sub: r => r.Mo_ta, img: 'Anh_bia',
    fields: [
      { n: 'Ten_album', l: 'Tên album', t: 'text', req: true },
      { n: 'Mo_ta', l: 'Mô tả', t: 'text' },
      { n: 'Thu_tu', l: 'Thứ tự', t: 'number' },
      { n: 'Anh_bia', l: 'Ảnh bìa', t: 'image' }
    ],
    list: { tcols: ['Thu_tu', 'Ten_album', 'Mo_ta', 'Anh_bia'], sort: 'Thu_tu' }
  };

  T.HINH_ANH = {
    label: 'Hình ảnh', key: 'id', title: r => r.Mo_ta || '', img: 'Hinh_anh',
    needs: ['ALBUM'],
    fields: [
      { n: 'Album', l: 'Album', t: 'ref', ref: 'ALBUM', req: true },
      { n: 'Hinh_anh', l: 'Hình ảnh', t: 'image' },
      { n: 'File', l: 'File', t: 'file' },
      { n: 'Mo_ta', l: 'Mô tả', t: 'text' },
      { n: 'Ngay', l: 'Ngày', t: 'date', init: 'today' }
    ],
    list: { type: 'gallery', sort: 'Ngay', desc: true }
  };

  // ---------------- 6. BẢO MẬT ----------------
  T.TAIKHOAN_MATKHAU = {
    label: 'Tài khoản - Mật khẩu', key: 'ID', title: r => r.TenDichVu, sub: r => r.TenDangNhap,
    fields: [
      { n: 'TenDichVu', l: 'Tên dịch vụ', t: 'enum', other: true, req: true, opts: ['Microsoft', 'Gmail', 'Nhaccuatui', 'Ya&Xone', 'Facebook', 'Zing', 'Fifa', 'CTU', 'Sacombank', 'MB', 'BIDV', 'Vietinbank', 'VISSID', 'VNEID', 'TAX', 'OneDrive'] },
      { n: 'LoaiTaiKhoan', l: 'Loại tài khoản', t: 'enum', opts: ['Email', 'Mạng xã hội', 'Ngân hàng', 'Công việc', 'Game', 'Học tập', 'Đám mây', 'Khác'] },
      { n: 'TenDangNhap', l: 'Tên đăng nhập', t: 'text' },
      { n: 'GoiYMatKhau', l: 'Mật khẩu', t: 'text', enc: true, secret: true },
      { n: 'EmailKhoiPhuc', l: 'Email khôi phục', t: 'email' },
      { n: 'NgayDoiGanNhat', l: 'Ngày đổi gần nhất', t: 'date', init: 'today' },
      { n: 'TrangThai', l: 'Trạng thái tài khoản', t: 'enum', opts: ['Đang hoạt động', 'Dừng hoạt động'], init: 'Đang hoạt động' },
      { n: 'GhiChu', l: 'Ghi chú', t: 'text' }
    ],
    list: { tcols: ['TenDichVu', 'LoaiTaiKhoan', 'TenDangNhap', 'EmailKhoiPhuc', 'NgayDoiGanNhat', 'TrangThai', '_badge', 'GhiChu'], badgeLabel: 'Nhắc đổi mật khẩu', group: 'LoaiTaiKhoan', sort: 'TenDichVu', cols: ['NgayDoiGanNhat'] },
    detail: { stats: ['NgayDoiGanNhat', 'TrangThai'] },
    badge: r => {
      if (r.TrangThai === 'Dừng hoạt động') return { text: 'Dừng', cls: 'muted' };
      const d = r.NgayDoiGanNhat && U.daysBetween(r.NgayDoiGanNhat, U.today());
      return d > C().passwordAgeWarnDays ? { text: 'Nên đổi MK', cls: 'warn' } : null;
    }
  };

  // ---------------- HÀM PHỤ ----------------
  function debt(db, id, plus, minus) {
    const rows = db.rows('GIAODICH_VAY_MUON').filter(x => x.NguoiID === id);
    return sum(rows.filter(x => x.LoaiGiaoDich === plus), x => x.SoTien) - sum(rows.filter(x => x.LoaiGiaoDich === minus), x => x.SoTien);
  }
  // col = cột ngày bắt đầu tính hạn (transmittal: ngày nhận tài liệu, đánh giá vendor: ngày tới)
  function deadlineOf(r, db, col = 'Date_Incoming') {
    const g = db.get('Danh_sach_goi_thau', r.Goi_thau);
    const days = U.num(g && g.Han_tra_loi_ngay) || C().deadlineDaysDefault;
    return U.addDays(r[col], days);
  }
  // Transmittal đã chuyển cho người khác (phân công lại) → không còn là việc của mình, không tính hạn
  function transferred(r) { return String(r.Chuyen_cho || '').trim() !== ''; }
  function transPending(r) { return !r.Ngay_hoan_thanh && !transferred(r); }
  function transStatus(r, db) {
    if (transferred(r)) return 'Đã chuyển';
    const dl = deadlineOf(r, db);
    if (!r.Ngay_hoan_thanh) return dl && U.parseDate(U.today()) > dl ? 'Quá hạn' : 'Đang xử lý';
    return dl && U.parseDate(r.Ngay_hoan_thanh) > dl ? 'Trễ hạn' : 'Đúng hạn';
  }
  function expiryDays(v) {
    const d = U.parseDate(v);
    return d ? U.daysBetween(U.today(), d) : null;
  }
  function expiryText(v) {
    if (!v) return '';
    const n = expiryDays(v);
    if (n == null) return '';   // "Không thời hạn" đã hiện ở cột Ngày hết hạn
    return n < 0 ? 'Đã hết hạn ' + (-n) + ' ngày' : 'Còn ' + n + ' ngày';
  }
  function expiryBadge(v) {
    const n = expiryDays(v);
    if (n == null) return null;
    if (n < 0) return { text: 'Hết hạn', cls: 'bad' };
    if (n <= C().expiryWarnDays) return { text: 'Còn ' + n + ' ngày', cls: 'warn' };
    return null;
  }

  // ---------------- MENU: NHÓM → MỤC ----------------
  // Mỗi mục có khoá quyền (perm). Mục bảng: perm = tên bảng. Album: sinh tự động từ bảng ALBUM.
  // ic = tên biểu tượng trong js/icons.js, desc = mô tả ngắn dưới tên mục, color = màu nhóm (biến CSS)
  const GROUPS = [
    { key: 'g0', label: 'Tổng quan', ic: 'chart', color: 'var(--g0)', items: [
      { key: 'DASH_TAICHINH', label: 'Dashboard tài chính', ic: 'chart', desc: 'Số dư, thu chi, công nợ', type: 'dash' },
      { key: 'DASH_CONGVIEC', label: 'Dashboard công việc', ic: 'trend', desc: 'Transmittal, tài liệu, task', type: 'dash' },
      { key: 'DASH_CANHBAO', label: 'Cảnh báo & nhắc việc', ic: 'bell', desc: 'Hết hạn, quá hạn, lịch', type: 'dash' }
    ] },
    { key: 'g1', label: 'Thông tin chung', ic: 'user', color: 'var(--g1)', items: [
      { key: 'THONGTIN_CANHAN', ic: 'idcard', desc: 'CCCD, địa chỉ, liên hệ' },
      { key: 'Gioi_thieu', ic: 'user', desc: 'Tiểu sử, học vị' },
      { key: 'BANGCAP', ic: 'cap', desc: 'Văn bằng các cấp' },
      { key: 'KINHNGHIEM', ic: 'briefcase', desc: 'Quá trình công tác' },
      { key: 'GIAITHUONG', ic: 'trophy', desc: 'Khen thưởng' },
      { key: 'Khac', ic: 'news', desc: 'Bài báo khoa học' }
    ] },
    { key: 'g2', label: 'Hồ sơ', ic: 'contract', color: 'var(--g2)', items: [
      { key: 'Hop_dong', ic: 'contract', desc: 'HĐ lao động, thoả thuận' },
      { key: 'Quyet_dinh', ic: 'stamp', desc: 'Bổ nhiệm, điều động' },
      { key: 'Chungchi_congviec', ic: 'award', desc: 'Chứng chỉ hành nghề' }
    ] },
    { key: 'g3', label: 'Tài chính', ic: 'wallet', color: 'var(--g3)', items: [
      { key: 'TAIKHOAN_TAICHINH', ic: 'bank', desc: 'Số dư các tài khoản' },
      { key: 'GIAODICH_THUCHI', ic: 'swap', desc: 'Thu nhập, chi tiêu' },
      { key: 'NGUOI_VAY_MUON', ic: 'users', desc: 'Ai đang nợ ai' },
      { key: 'GIAODICH_VAY_MUON', ic: 'ledger', desc: 'Lịch sử vay, trả' }
    ] },
    { key: 'g4', label: 'Công việc', ic: 'box', color: 'var(--g4)', items: [
      { key: 'Cong_viec', ic: 'box', desc: 'Transmittal nhà thầu' },
      { key: 'Document_no_In', ic: 'inbox', desc: 'Tài liệu nhận về' },
      { key: 'Document_no_Out', ic: 'send', desc: 'Tài liệu trả lời' },
      { key: 'Danh_gia_vendor', ic: 'factory', desc: 'Hồ sơ năng lực nhà cung cấp' },
      { key: 'Cong_viec_duoc_giao', ic: 'check', desc: 'Việc được giao thêm' },
      { key: 'Kiem_tra_hang', ic: 'inspect', desc: 'Kiểm đếm, mở kiện' },
      { key: 'Danh_sach_goi_thau', ic: 'folder', desc: 'Hợp đồng, nhà thầu' },
      { key: 'Danh_Ba', ic: 'contacts', desc: 'Danh bạ phòng' },
      { key: 'Tool', ic: 'tool', desc: 'File công cụ' },
      { key: 'Link', ic: 'link', desc: 'Liên kết hay dùng' },
      { key: 'Calendar', ic: 'calendar', desc: 'Lịch họp, sự kiện' }
    ] },
    { key: 'g5', label: 'Hình ảnh', ic: 'image', color: 'var(--g5)', albums: true, items: [] },
    { key: 'g8', label: 'Giải trí', ic: 'music', color: 'var(--g8)', items: [
      { key: 'NHAC', label: 'Nghe nhạc', ic: 'music', desc: 'Nhạc trong thư mục Google Drive', type: 'music' }
    ] },
    { key: 'g6', label: 'Bảo mật & tiện ích', ic: 'lock', color: 'var(--g6)', items: [
      { key: 'TAIKHOAN_MATKHAU', ic: 'key', desc: 'Mã hoá bằng mật khẩu chủ' }
    ] }
  ];
  GROUPS.forEach(g => g.items.forEach(it => {
    if (!it.type) { it.type = 'table'; it.table = it.key; it.label = it.label || T[it.key].label; }
    it.perm = it.key;
    it.color = g.color;
  }));

  // Nhóm 5 lấy danh sách album từ bảng ALBUM
  function groupsWithAlbums(db) {
    const albums = db.rows('ALBUM').slice().sort((a, b) => U.num(a.Thu_tu) - U.num(b.Thu_tu));
    return GROUPS.map(g => g.albums ? { ...g, items: albums.map(a => ({
      key: 'HINH_ANH#' + a.id, perm: 'HINH_ANH#' + a.id, label: a.Ten_album, ic: 'image', desc: a.Mo_ta || 'Album ảnh', color: g.color,
      type: 'album', table: 'HINH_ANH', album: a.id
    })) } : g);
  }

  window.SCHEMA = { tables: T, groups: GROUPS, groupsWithAlbums, transStatus, transPending, transferred, deadlineOf, expiryDays, transDocRows,
    vendorIssued, vendorWaiting, vendorDue, vendorStatus, vendorsOf, vendorResults: V_KQ };
})();
