// node cong-cu/kt.cjs [thư mục lưu ảnh] : chạy trang thật với Ma.gs thật, chỉ giả lập phần của Google và nguồn tra cứu
const http = require('http'), fs = require('fs'), path = require('path'), vm = require('vm'), { chromium } = require('playwright');
const G = path.join(__dirname, '..'), CONG = +process.env.P || 8450, ANH = process.argv[2]; let dat = 0, hong = 0;
const kt = (ten, dung, them) => { dung ? dat++ : hong++; if (!dung) console.log('HỎNG', ten, them === undefined ? '' : JSON.stringify(them)); };

// ----- Google giả lập
const mail = [], kho = new Map(), nguon = { vietqr: 'co', esgoo: 'co' }; let goiNguon = [];
const DN = { '0316794479': ['CÔNG TY TNHH THỬ NGHIỆM ĐẠI LỘC', 'Số 12 Đường Nguyễn Huệ, Phường Sài Gòn, Thành phố Hồ Chí Minh, Việt Nam'], '0100109106-001': ['CHI NHÁNH THỬ NGHIỆM', 'Hà Nội'] };
const tl = (ma, o) => ({ getResponseCode: () => ma, getContentText: () => JSON.stringify(o) });
const traNguon = (u) => { goiNguon.push(u); const m = /(\d{10}(?:-\d{3})?|\d{12})/.exec(u)[1], d = DN[m], v = u.includes('vietqr'), t = nguon[v ? 'vietqr' : 'esgoo']; if (t === 'chet') throw new Error('không tới được'); if (t === 'ban') return tl(429, {}); return v ? tl(200, d ? { code: '00', desc: 'Success', data: { id: m, name: d[0], address: d[1] } } : { code: '52', desc: 'not found', data: null }) : tl(200, d ? { error: 0, data: { ten: d[0], dc: d[1], mst: m } } : { error: 1 }); };
const cx = vm.createContext({ console: { log() {}, warn() {}, error() {} }, JSON, Date, Math, Number, String,
  MailApp: { sendEmail: (...a) => mail.push(a.length > 1 ? { to: a[0], subject: a[1], body: a[2] } : a[0]) }, Session: { getEffectiveUser: () => ({ getEmail: () => 'quan@thu.vn' }) },
  Utilities: { formatDate: () => '12:30 28/12/2026' }, CacheService: { getScriptCache: () => ({ get: (k) => kho.get(k) || null, put: (k, v) => { if (typeof v !== 'string') throw new Error('kho chỉ nhận chữ'); kho.set(k, v); } }) },
  LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) }, UrlFetchApp: { fetch: (u) => traNguon(u) }, ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ t, setMimeType() { return this; } }) } });
vm.runInContext(fs.readFileSync(G + '/may-chu/Ma.gs', 'utf8'), cx);

// ----- máy chủ: trang và /exec (trả lời bằng cách chuyển hướng như Google)
const cho = new Map(); let hoiTruoc = 0, matMang = 0;
const s = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x');
  if (u.pathname === '/exec') {
    if (q.method === 'OPTIONS') { hoiTruoc++; r.writeHead(405); return r.end(); }
    let b = ''; q.on('data', (c) => (b += c)); q.on('end', () => { if (matMang > 0 && q.method === 'POST') { matMang--; if (matMang % 2 === 0) vm.runInContext('doPost', cx)({ postData: { contents: b } }); return q.socket.destroy(); } const k = vm.runInContext(q.method === 'POST' ? 'doPost' : 'doGet', cx)(q.method === 'POST' ? { postData: { contents: b } } : { parameter: Object.fromEntries(u.searchParams) }).t, id = String(cho.size); cho.set(id, k); r.writeHead(302, { location: `http://localhost:${CONG}/echo?id=${id}`, 'access-control-allow-origin': '*' }); r.end(); }); return;
  }
  if (u.pathname === '/echo') { r.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' }); return r.end(cho.get(u.searchParams.get('id'))); }
  if (u.pathname === '/bill-mau.webp') { r.writeHead(200, { 'content-type': 'image/webp' }); return r.end(fs.readFileSync(G + '/bill-mau.webp')); }
  const h = fs.readFileSync(G + '/index.html', 'utf8'); r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  r.end(u.pathname === '/thu' ? h.replace(/const MAY_CHU = '[^']*'/, "const MAY_CHU = ''") : h.replace(/const MAY_CHU = '[^']*'/, `const MAY_CHU = 'http://localhost:${CONG}/exec'`));
}).listen(CONG);

// số bill thử: ngày hôm qua, để bài thử không cũ đi theo thời gian
const HQ = new Date(Date.now() - 864e5), D6 = [HQ.getDate(), HQ.getMonth() + 1, HQ.getFullYear() % 100].map((x) => String(x).padStart(2, '0')).join(''), BILL = `HD${D6}-0123`;
(async () => {
  const b = await chromium.launch(), loi = [];
  const mo = async (duong = '/', o = {}) => { const { chanEsgoo, ...oo } = o, c = await b.newContext(Object.assign({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }, oo)), p = await c.newPage(); p.on('pageerror', (e) => loi.push(e.message)); await p.route(/^https:\/\/(api\.vietqr\.io|esgoo\.net)\//, async (rt) => { const v = rt.request().url().includes('vietqr'), t = nguon[v ? 'vietqr' : 'esgoo']; if (t === 'chet' || o.chanEsgoo && !v) return rt.abort(); if (t === 'cham') await new Promise((r) => setTimeout(r, 4000)); const k = traNguon(rt.request().url()); rt.fulfill({ status: k.getResponseCode(), headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: k.getContentText() }); }); await p.goto(`http://127.0.0.1:${CONG}${duong}`); return p; };
  const chu = (p, i) => p.locator(i).innerText(), gt = (p, i) => p.locator(i).inputValue(), chup = (p, t) => ANH && p.screenshot({ path: `${ANH}/${t}.png`, fullPage: true });
  let p = await mo();
  kt('ô mã số thuế đứng đầu', await p.evaluate(() => document.querySelector('input,textarea').id) === 'mst');
  kt('không hiện dòng xem thử khi đã có máy chủ', !(await p.locator('#thu').isVisible()));
  await p.waitForFunction(() => document.getElementById('mau').complete); kt('ảnh bill mẫu hiện đủ nét', await p.evaluate(() => document.getElementById('mau').naturalWidth >= 2 * document.getElementById('mau').clientWidth)); kt('ảnh nằm giữa tên ô và ô gõ', await p.evaluate(() => { const [a, m, o] = ['label[for=bill]', '#mau', '#bill'].map((q) => document.querySelector(q).getBoundingClientRect()); return a.bottom <= m.top && m.bottom <= o.top; }));
  await chup(p, '1-trong');
  await p.tap('#tim'); kt('chưa nhập mã', /nhập mã số thuế/.test(await chu(p, '#nhan-mst')));
  await p.fill('#mst', '0316 794 4'); kt('chỉ giữ chữ số', (await gt(p, '#mst')) === '03167944', await gt(p, '#mst')); await p.tap('#tim'); kt('báo thiếu số', /còn thiếu 2 số/.test(await chu(p, '#nhan-mst')), await chu(p, '#nhan-mst'));
  await p.fill('#mst', '0316794479'); await p.tap('#tim'); await p.waitForFunction(() => document.getElementById('ten').value);
  kt('tự hiện tên', (await gt(p, '#ten')) === DN['0316794479'][0]); kt('tự hiện địa chỉ', (await gt(p, '#dia')) === DN['0316794479'][1]); kt('con trỏ sang email', await p.evaluate(() => document.activeElement.id) === 'email'); kt('hỏi thẳng nguồn, không qua máy chủ', goiNguon.length === 1, goiNguon);
  kt('ô địa chỉ giãn đủ chữ', await p.evaluate(() => { const e = document.getElementById('dia'); return e.scrollHeight <= e.clientHeight + 1; })); await chup(p, '2-tim-thay');
  await p.tap('#done'); kt('thiếu email thì nhắc', /điền email/.test(await chu(p, '#nhan-email')) && mail.length === 0); kt('thiếu số bill thì nhắc', /số bill/.test(await chu(p, '#nhan-bill'))); await chup(p, '3-thieu');
  await p.fill('#email', 'ketoan@gmial.com'); await p.locator('#email').blur(); kt('gợi ý sửa email', /gmail\.com/.test(await chu(p, '#nhan-email'))); await p.tap('#nhan-email button'); kt('bấm gợi ý là sửa', (await gt(p, '#email')) === 'ketoan@gmail.com');
  await p.fill('#bill', `hd${D6} 0123`); await p.locator('#bill').blur(); kt('số bill tự về đúng kiểu', (await gt(p, '#bill')) === BILL, await gt(p, '#bill')); await p.tap('#done'); await p.waitForSelector('#xong:not([hidden])'); await p.waitForTimeout(700); await chup(p, '4-da-gui');
  kt('một mail', mail.length === 1, mail.length); const m = mail[0] || {}; kt('tiêu đề có số bill', m.subject === `Bill ${BILL} - CÔNG TY TNHH THỬ NGHIỆM ĐẠI LỘC - 0316794479`, m.subject); kt('gửi về mail của quán', m.to === 'quan@thu.vn'); kt('trả lời là tới khách', m.replyTo === 'ketoan@gmail.com'); kt('đủ thông tin', [BILL, '0316794479', DN['0316794479'][0], DN['0316794479'][1], 'ketoan@gmail.com'].every((x) => m.body.includes(x) && m.htmlBody.includes(x)));
  kt('màn đã gửi', (await chu(p, '#tom')).includes(BILL) && !/sẽ được gửi/.test(await chu(p, '#xong')));
  await p.tap('#sua'); kt('sửa: giữ nguyên chữ', (await gt(p, '#bill')) === BILL && (await gt(p, '#ten')) === DN['0316794479'][0]); await p.fill('#ten', 'CÔNG TY <b>A&B</b>'); await p.tap('#done'); await p.waitForSelector('#xong:not([hidden])'); kt('mail ghi là sửa lại', mail.length === 2 && mail[1].subject.startsWith('Sửa lại: Bill ' + BILL)); kt('chữ lạ không thành mã trong mail', mail[1].htmlBody.includes('&#60;b&#62;A&#38;B'), mail[1].htmlBody.slice(0, 60));
  if (ANH) fs.writeFileSync(ANH + '/mail.html', '<meta charset=utf-8><body style="padding:20px">' + mail[0].htmlBody);
  kt('trình duyệt không hỏi trước', hoiTruoc === 0); await p.close();

  p = await mo(`/?bill=${D6}0045`); kt('link có sẵn số bill', (await gt(p, '#bill')) === `HD${D6}-0045`, await gt(p, '#bill'));
  await p.fill('#mst', '0100109106001'); await p.press('#mst', 'Enter'); await p.waitForFunction(() => document.getElementById('ten').value); kt('chi nhánh 13 số', (await gt(p, '#ten')) === 'CHI NHÁNH THỬ NGHIỆM');
  await p.fill('#email', 'a@congty.vn'); await p.tap('#done'); await p.waitForSelector('#xong:not([hidden])'); kt('mã chi nhánh có gạch', mail.at(-1).subject.endsWith('0100109106-001'), mail.at(-1).subject); await p.close();

  p = await mo(); await p.fill('#mst', '0316794478'); await p.tap('#tim'); await p.waitForSelector('#o-mst.hong'); kt('gõ nhầm một số', /nhầm một số/.test(await chu(p, '#nhan-mst')), await chu(p, '#nhan-mst')); await p.close(); nguon.vietqr = 'chet'; p = await mo(); await p.fill('#mst', '0316794478'); await p.tap('#tim'); await p.waitForSelector('#o-mst.hong'); kt('một nguồn nói không có thì báo không thấy', /Không thấy mã này/.test(await chu(p, '#nhan-mst'))); await p.close(); nguon.vietqr = 'co';
  nguon.vietqr = 'cham'; goiNguon = []; p = await mo(); await p.fill('#mst', '0316794479'); const t0 = Date.now(); await p.tap('#tim'); await p.waitForFunction(() => document.getElementById('ten').value); kt('nguồn đầu chậm thì lấy nguồn sau', Date.now() - t0 < 3000 && goiNguon.length === 1 && goiNguon[0].includes('esgoo'), [Date.now() - t0, goiNguon]); await p.close(); nguon.vietqr = 'ban'; p = await mo(); await p.fill('#mst', '0316794479'); await p.tap('#tim'); await p.waitForFunction(() => document.getElementById('ten').value); kt('nguồn đầu quá tải thì sang nguồn sau', (await gt(p, '#ten')) === DN['0316794479'][0]); await p.close();
  kho.clear(); nguon.vietqr = 'chet'; p = await mo('/', { chanEsgoo: true }); await p.fill('#mst', '0316794479'); await p.tap('#tim'); await p.waitForFunction(() => document.getElementById('ten').value); kt('điện thoại không gọi được nguồn nào thì máy chủ tra giúp', (await gt(p, '#dia')) === DN['0316794479'][1]); await p.close();
  kho.clear(); nguon.esgoo = 'ban'; p = await mo(); await p.fill('#mst', '0316794479'); await p.tap('#tim'); await p.waitForFunction(() => /tự điền/.test(document.getElementById('nhan-mst').textContent)); kt('mọi nguồn hỏng vẫn tự điền được', await p.evaluate(() => document.activeElement.id) === 'ten');
  await p.fill('#ten', 'CÔNG TY B'); await p.fill('#dia', 'Hà Nội'); await p.fill('#email', 'b@b.vn'); await p.fill('#bill', BILL); const n0 = mail.length; matMang = 1; await p.tap('#done'); await p.waitForSelector('#xong:not([hidden])', { timeout: 9000 }); kt('mạng chập chờn: tự gửi lại, chỉ một mail', mail.length === n0 + 1, mail.length - n0); await p.close(); nguon.vietqr = nguon.esgoo = 'co'; kho.clear();
  p = await mo(); await p.fill('#mst', '0316794479'); await p.tap('#done'); await p.waitForFunction(() => document.getElementById('ten').value); kt('bấm Done khi chưa tra thì tra giúp, chưa gửi', await p.locator('#khach').isVisible()); await p.close();

  // số bill lạ: nhắc một lần, khách bấm lần nữa thì vẫn gửi
  p = await mo(); await p.fill('#mst', '0316794479'); await p.tap('#tim'); await p.waitForFunction(() => document.getElementById('ten').value); await p.fill('#email', 'a@congty.vn'); await p.fill('#bill', '0123'); const n2 = mail.length; await p.tap('#done'); kt('số bill thiếu thì nhắc', /dạng HDxxxxxx-xxxx/.test(await chu(p, '#nhan-bill')) && mail.length === n2, await chu(p, '#nhan-bill')); await chup(p, '7-so-la'); await p.fill('#bill', '78'); await p.tap('#done'); kt('đổi sang số lạ khác thì nhắc lại', mail.length === n2 && await p.locator('#khach').isVisible()); await p.tap('#done'); await p.waitForSelector('#xong:not([hidden])'); kt('bấm lần nữa thì vẫn gửi', mail.length === n2 + 1 && mail.at(-1).subject.startsWith('Bill 78 - '), mail.at(-1).subject); await p.close();
  p = await mo(); kt('trang không lộ số bill thật', !/\d{6}-\d{4}/.test(await p.evaluate(() => document.documentElement.outerHTML))); const Z = await p.evaluate(({ D6, BILL }) => { const L = { [`Số : HD${D6}-0123 - Bàn 1`]: BILL, [`HĐ ${D6}–0123`]: BILL, [`hd${D6}0123`]: BILL, [`${D6} - 0123`]: BILL, [`HD${D6}-078`]: '', [`HD${D6}-01238`]: '', 'HD321226-0123': '', 'HD271362-0123': '', 'HD010120-0123': '', '0979571996': '' }, o = document.getElementById('bill'), r = []; for (const k in L) { o.focus(); o.value = k; o.blur(); if (o.value !== (L[k] || k)) r.push(k + ' -> ' + o.value); } return r; }, { D6, BILL }); kt('các kiểu gõ số bill', Z.length === 0, Z); await p.close();

  const gui = (o) => JSON.parse(vm.runInContext('doPost', cx)({ postData: { contents: JSON.stringify(o) } }).t), day = { mst: '0316794479', ten: 'A', diaChi: 'B', email: 'c@c.vn', bill: '1' }, n1 = mail.length;
  kt('ô bẫy', gui({ ...day, web: 'x' }).ok && mail.length === n1); kt('thiếu bill thì máy chủ không nhận', gui({ ...day, bill: '' }).loi === 'thieu'); kt('xuống dòng không lọt vào tiêu đề', (gui({ ...day, bill: '1\r\nBcc: x@x.vn' }), !/[\r\n]/.test(mail.at(-1).subject))); let chan = false; for (let i = 0; i < 60; i++) chan = gui(day).loi === 'ban' || chan; kt('gửi rác thì chặn', chan); vm.runInContext('guiThu', cx)(); kt('hàm chạy thử', /sẵn sàng/.test(mail.at(-1).body));

  for (const [r, c] of [[320, 568], [360, 740], [820, 1180], [1440, 800]]) { p = await mo('/', { viewport: { width: r, height: c }, isMobile: r < 700, deviceScaleFactor: 1 }); kt(`không tràn ngang ${r}`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); if (r === 1440) await chup(p, '5-may-tinh'); await p.close(); }
  p = await mo('/thu', { colorScheme: 'dark' }); kt('bản xem thử có ghi rõ', await p.locator('#thu').isVisible()); await p.fill('#mst', '0101234565'); await p.tap('#tim'); await p.waitForFunction(() => document.getElementById('ten').value); await chup(p, '6-toi'); await p.close();
  kt('không lỗi trang', loi.length === 0, loi); console.log(`${dat} đạt, ${hong} hỏng`); await b.close(); s.close(); process.exit(hong ? 1 : 0);
})().catch((e) => { console.log('HỎNG', String(e).slice(0, 700)); process.exit(1); });
