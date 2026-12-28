/**
 * Máy chủ nhỏ của trang lấy thông tin xuất hóa đơn. Chạy ngay trong Gmail của bạn, không tốn phí.
 *   Khách bấm kính lúp: tra mã số thuế, trả về tên và địa chỉ.
 *   Khách bấm Done: gửi một mail về cho bạn, số bill nằm ngay ở tiêu đề.
 */

// ===== Có thể sửa, để trống vẫn chạy =====
var MAIL_NHAN = '';                       // mail nhận thông tin; để trống là gửi về chính Gmail này
var XINVOICE = { clientId: '', apiKey: '' }; // khóa tra cứu miễn phí của xinvoice.vn, cần từ 01/03/2027
// =========================================

/** Chạy hàm này một lần để cấp quyền. Nhận được mail thử là xong. */
function guiThu() {
  MailApp.sendEmail(mailNhan_(), 'Chạy thử trang xuất hóa đơn', 'Nhận được mail này nghĩa là máy chủ đã sẵn sàng. Tra thử mã 0316794479: ' + JSON.stringify(tra_('0316794479')));
}

function doGet(e) {
  var mst = e && e.parameter ? e.parameter.mst : '';
  return json_(mst ? tra_(mst) : { ok: true });
}

function doPost(e) {
  var d;
  try { d = JSON.parse(e.postData.contents); } catch (x) { return json_({ ok: false, loi: 'hong' }); }
  if (d.web) return json_({ ok: true }); // ô bẫy khách không nhìn thấy, chỉ máy gửi rác mới điền
  var y = { mst: chuan_(d.mst), ten: sach_(d.ten, 300), diaChi: sach_(d.diaChi, 500), email: sach_(d.email, 120), bill: sach_(d.bill, 40) };
  if (!y.mst || !y.ten || !y.diaChi || !y.bill || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(y.email)) return json_({ ok: false, loi: 'thieu' });

  var khoa = LockService.getScriptLock(); khoa.tryLock(8000);
  try {
    var kho = CacheService.getScriptCache(), ma = 'gui' + sach_(d.ma, 40);
    if (d.ma && kho.get(ma)) return json_({ ok: true }); // mạng chập chờn nên điện thoại gửi lại: đã có mail rồi
    if (dem_('gui', 600) > 40) return json_({ ok: false, loi: 'ban' });
    MailApp.sendEmail(thu_(y, d.sua === true));
    if (d.ma) kho.put(ma, '1', 21600);
    return json_({ ok: true });
  } catch (x) {
    console.error(x);
    return json_({ ok: false, loi: 'mail' });
  } finally { khoa.releaseLock(); }
}

/** Bấm Trả lời ở mail này là gửi thẳng cho khách */
function thu_(y, sua) {
  var gio = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'HH:mm dd/MM/yyyy');
  var dong = [['Số bill', y.bill], ['Mã số thuế', y.mst], ['Tên đơn vị', y.ten], ['Địa chỉ', y.diaChi], ['Email nhận hóa đơn', y.email], ['Khách gửi lúc', gio]];
  return {
    to: mailNhan_(), replyTo: y.email, name: 'Xuất hóa đơn',
    subject: (sua ? 'Sửa lại: ' : '') + 'Bill ' + y.bill + ' - ' + y.ten + ' - ' + y.mst,
    body: dong.map(function (a) { return a[0] + ': ' + a[1]; }).join('\n'),
    htmlBody: '<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;font:16px/1.45 Arial,sans-serif;color:#14161c">' + dong.map(function (a, i) {
      return '<tr><td style="padding:9px 22px 9px 0;border-bottom:1px solid #e3e5ec;color:#5a6072;white-space:nowrap;vertical-align:top">' + a[0] + '</td><td style="padding:9px 0;border-bottom:1px solid #e3e5ec;font-weight:' + (i < 5 ? 'bold' : 'normal') + '">' + thoat_(a[1]) + '</td></tr>';
    }).join('') + '</table>' + (sua ? '<p style="font:15px Arial,sans-serif;color:#c4161c">Khách sửa lại thông tin đã gửi trước đó, bạn dùng bản này.</p>' : '')
  };
}

/** -> { ok, ten, diaChi } hoặc { ok: false, loi: 'khong-thay' | 'ban' | 'sai' } */
function tra_(tho) {
  var mst = chuan_(tho); if (!mst) return { ok: false, loi: 'sai' };
  var kho = CacheService.getScriptCache(), nho = kho.get('mst' + mst); if (nho) return JSON.parse(nho);
  if (dem_('tra', 60) > 120) return { ok: false, loi: 'ban' };
  var nguon = [
    XINVOICE.apiKey && { url: 'https://api.xinvoice.vn/gdt-api/tax-payer/' + mst, dau: { 'client-id': XINVOICE.clientId, 'api-key': XINVOICE.apiKey }, doc: function (j) { var d = j.data || j; return d && d.name ? { ten: d.name, diaChi: d.address } : null; } },
    { url: 'https://api.vietqr.io/v2/business/' + mst, doc: function (j) { return j.code === '00' && j.data && j.data.name ? { ten: j.data.name, diaChi: j.data.address } : null; } },
    { url: 'https://esgoo.net/api-mst/' + mst + '.htm', doc: function (j) { return Number(j.error) === 0 && j.data && j.data.ten ? { ten: j.data.ten, diaChi: j.data.dc } : null; } }
  ].filter(Boolean), traLoi = 0;
  for (var i = 0; i < nguon.length; i++) {
    try {
      var r = UrlFetchApp.fetch(nguon[i].url, { muteHttpExceptions: true, headers: nguon[i].dau || {} }), ma = r.getResponseCode();
      if (ma === 429 || ma >= 500 || ma === 401 || ma === 403) continue;
      var k = nguon[i].doc(JSON.parse(r.getContentText())); traLoi++;
      if (k) { var kq = { ok: true, ten: sach_(k.ten, 300), diaChi: k.diaChi === 'null' ? '' : sach_(k.diaChi, 500).replace(/(\s*,)+/g, ',') }; kho.put('mst' + mst, JSON.stringify(kq), 21600); return kq; }
    } catch (x) { console.warn(nguon[i].url, x); }
  }
  return { ok: false, loi: traLoi ? 'khong-thay' : 'ban' };
}

function mailNhan_() { return MAIL_NHAN || Session.getEffectiveUser().getEmail(); }
/** Đơn vị 10 số, chi nhánh 13 số viết dạng 0123456789-001, cá nhân và hộ kinh doanh 12 số */
function chuan_(s) { var m = String(s || '').replace(/\D/g, ''); return m.length === 13 ? m.slice(0, 10) + '-' + m.slice(10) : m.length === 10 || m.length === 12 ? m : ''; }
function sach_(s, dai) { return String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f\s]+/g, ' ').trim().slice(0, dai); }
function thoat_(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
/** Đếm số lần trong một khoảng thời gian, để máy gửi rác không làm hết lượt mail trong ngày */
function dem_(ten, giay) { var kho = CacheService.getScriptCache(), k = ten + Math.floor(Date.now() / 1000 / giay), n = Number(kho.get(k) || 0) + 1; kho.put(k, String(n), giay); return n; }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
