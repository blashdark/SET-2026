// Kiểm tra bài tập về nhà: upload ảnh bằng Multer, mở ảnh qua express.static, CORS chỉ cho http://localhost:5173. In PASS hoặc FAIL từng bước.
// Trước mỗi bước, script đưa database về dữ liệu mẫu trong du-lieu-mau.js; xong thì xoá các ảnh nó đã upload trong server/uploads/.
// Server trong server/ phải đang chạy ở port 3000. Chạy: node kiem-tra-btvn.js
const { MongoClient, ObjectId } = require('mongodb');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { id, recreateCollections, fillSeed } = require('./du-lieu-mau');

const SERVER_DIR = path.resolve(__dirname, process.env.SERVER_DIR || 'server');
const UPLOAD_DIR = path.join(SERVER_DIR, 'uploads');
const { MONGO_URL, DB_NAME } = require(path.join(SERVER_DIR, 'config'));
const { setupDb } = require(path.join(SERVER_DIR, 'data-sources', 'setup-db'));
const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const TOKEN = { Authorization: 'Bearer demo-token' };
const ALLOWED_ORIGIN = 'http://localhost:5173';

const client = new MongoClient(MONGO_URL, { serverSelectionTimeoutMS: 10000 });
const db = () => client.db(DB_NAME);
const uploaded = [];
let passCount = 0;
let failCount = 0;
let stepNo = 0;

async function call(method, urlPath, { body, headers = TOKEN } = {}) {
  try {
    const res = await fetch(BASE_URL + urlPath, { method, headers, body, signal: AbortSignal.timeout(3000) });
    const bytes = Buffer.from(await res.arrayBuffer());
    const text = bytes.toString('utf8');
    let data = text;
    try {
      data = JSON.parse(text);
    } catch (err) {}
    return { status: res.status, headers: res.headers, bytes, data, text };
  } catch (err) {
    if (err.cause?.code === 'ECONNREFUSED') {
      console.log(`\nKhông kết nối được ${BASE_URL}. Server tắt rồi hoặc chưa chạy. Xem terminal của server: nếu có stack trace thì server vừa crash, đọc file và dòng trong đó.`);
      await finish();
      process.exit(1);
    }
    const reason = err.name === 'TimeoutError' ? 'không có response sau 3 giây' : err.message;
    return { status: 0, headers: new Headers(), bytes: Buffer.alloc(0), data: undefined, text: `lỗi: ${reason}` };
  }
}

function report(title, problem, res) {
  stepNo++;
  const label = `${stepNo}. ${title}`;
  if (problem) {
    failCount++;
    console.log(`FAIL  ${label}\n      ${problem}${res ? `\n      nhận: ${res.status} ${res.text.slice(0, 300) || '(body rỗng)'}` : ''}`);
  } else {
    passCount++;
    console.log(`PASS  ${label}${res ? `  -> ${res.status}` : ''}`);
  }
}

async function step(title, run) {
  await fillSeed(db());
  const { problem, res } = await run();
  report(title, problem, res);
}

// Ảnh PNG thật 2x2 điểm ảnh, tạo bằng code để không phải kèm file ảnh theo bài.
function makePng() {
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(zlib.crc32(body));
    return Buffer.concat([length, body, crc]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(2, 0);
  header.writeUInt32BE(2, 4);
  header[8] = 8;
  header[9] = 2;
  const pixels = Buffer.from([0, 255, 0, 0, 0, 255, 0, 0, 0, 0, 255, 255, 255, 255]);
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([signature, chunk('IHDR', header), chunk('IDAT', zlib.deflateSync(pixels)), chunk('IEND', Buffer.alloc(0))]);
}

const PNG = makePng();

async function upload(productNo, blob, filename, headers = TOKEN) {
  const form = new FormData();
  form.append('image', blob, filename);
  const res = await call('POST', `/products/${id(productNo)}/image`, { body: form, headers });
  if (res.status === 200 && typeof res.data?.imageUrl === 'string') uploaded.push(res.data.imageUrl);
  return res;
}

const uploadPng = (productNo, headers) => upload(productNo, new Blob([PNG], { type: 'image/png' }), 'anh-nho.png', headers);
const isJsonMessage = (res) => res.headers.get('content-type')?.includes('application/json') && typeof res.data?.message === 'string';
const countUploads = () => (fs.existsSync(UPLOAD_DIR) ? fs.readdirSync(UPLOAD_DIR).length : 0);

async function finish() {
  for (const url of uploaded) fs.rmSync(path.join(UPLOAD_DIR, path.basename(url)), { force: true });
  await fillSeed(db());
  await client.close();
}

async function main() {
  await client.connect();
  await recreateCollections(db(), setupDb);
  console.log(`Kiểm tra bài về nhà trên ${BASE_URL}, database "${DB_NAME}"\n`);

  await step('POST /products/<id 3>/image gửi ảnh PNG, có token: 200, imageUrl /uploads/..., DB lưu imageUrl', async () => {
    const res = await uploadPng(3);
    const saved = await db().collection('products').findOne({ _id: new ObjectId(id(3)) });
    const url = res.data?.imageUrl;
    const ok = res.status === 200 && res.data?.name === 'Bìa hồ sơ' && url?.startsWith('/uploads/') && saved?.imageUrl === url;
    return { res, problem: ok ? null : `mong đợi 200, product "Bìa hồ sơ" có imageUrl bắt đầu bằng /uploads/, DB lưu cùng imageUrl; trong DB: ${saved?.imageUrl}` };
  });
  await step('GET imageUrl vừa nhận: trả đúng file đã gửi, Content-Type image/png', async () => {
    const url = (await uploadPng(3)).data?.imageUrl;
    if (typeof url !== 'string') return { problem: 'upload không trả imageUrl nên không mở ảnh được' };
    const res = await call('GET', url, { headers: {} });
    const ok = res.status === 200 && res.headers.get('content-type') === 'image/png' && res.bytes.equals(PNG);
    return { res: { ...res, text: `Content-Type ${res.headers.get('content-type')}, ${res.bytes.length} byte` }, problem: ok ? null : `mong đợi 200, Content-Type image/png và đúng ${PNG.length} byte đã gửi (GET ${url})` };
  });
  await step('POST ảnh 2MB: 400, JSON có message', async () => {
    const res = await upload(3, new Blob([Buffer.alloc(2 * 1024 * 1024)], { type: 'image/png' }), 'anh-to.png');
    return { res, problem: res.status === 400 && isJsonMessage(res) ? null : 'mong đợi 400 và body JSON có message' };
  });
  await step('POST file text thay vì ảnh: 400, JSON có message', async () => {
    const res = await upload(3, new Blob(['đây không phải ảnh'], { type: 'text/plain' }), 'ghi-chu.txt');
    return { res, problem: res.status === 400 && isJsonMessage(res) ? null : 'mong đợi 400 và body JSON có message' };
  });
  await step('POST ảnh không có token: 401', async () => {
    const res = await uploadPng(3, {});
    return { res, problem: res.status === 401 ? null : 'mong đợi status 401' };
  });
  await step('POST ảnh cho product <id 99> (không có): 404, không để lại file trong uploads/', async () => {
    const before = countUploads();
    const res = await uploadPng(99);
    const left = countUploads() - before;
    return { res, problem: res.status === 404 && left === 0 ? null : `mong đợi 404 và uploads/ không thêm file nào; thêm ${left} file` };
  });

  await step(`GET /products với Origin ${ALLOWED_ORIGIN}: có Access-Control-Allow-Origin ${ALLOWED_ORIGIN}`, async () => {
    const res = await call('GET', '/products', { headers: { Origin: ALLOWED_ORIGIN } });
    const allow = res.headers.get('access-control-allow-origin');
    return { res, problem: res.status === 200 && allow === ALLOWED_ORIGIN ? null : `mong đợi 200 và Access-Control-Allow-Origin ${ALLOWED_ORIGIN}, nhận: ${allow}` };
  });
  await step('GET /products với Origin http://localhost:4000: không có Access-Control-Allow-Origin', async () => {
    const res = await call('GET', '/products', { headers: { Origin: 'http://localhost:4000' } });
    const allow = res.headers.get('access-control-allow-origin');
    return { res, problem: res.status === 200 && allow === null ? null : `mong đợi 200 và không có header Access-Control-Allow-Origin, nhận: ${allow}` };
  });
  await step('OPTIONS /products (preflight của POST có authorization, content-type): 204 và đủ header cho phép', async () => {
    const res = await call('OPTIONS', '/products', {
      headers: { Origin: ALLOWED_ORIGIN, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'authorization,content-type' },
    });
    const methods = (res.headers.get('access-control-allow-methods') || '').toUpperCase();
    const allowHeaders = (res.headers.get('access-control-allow-headers') || '').toLowerCase();
    const ok =
      res.status === 204 &&
      res.headers.get('access-control-allow-origin') === ALLOWED_ORIGIN &&
      methods.includes('POST') &&
      allowHeaders.includes('authorization') &&
      allowHeaders.includes('content-type');
    const got = `Allow-Origin ${res.headers.get('access-control-allow-origin')}, Allow-Methods ${methods || '(không có)'}, Allow-Headers ${allowHeaders || '(không có)'}`;
    return { res: { ...res, text: got }, problem: ok ? null : `mong đợi 204, Allow-Origin ${ALLOWED_ORIGIN}, Allow-Methods có POST, Allow-Headers có authorization và content-type` };
  });

  await finish();
  console.log(`\nPASS ${passCount}, FAIL ${failCount}.`);
  process.exitCode = failCount > 0 ? 1 : 0;
}

main().catch(async (err) => {
  console.log(`Không chạy được: ${err.message}`);
  await client.close();
  process.exit(1);
});
