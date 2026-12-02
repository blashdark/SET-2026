// Kiểm tra server Express: 18 bước, gồm request tới server và những lần nhìn thẳng vào DB, in PASS hoặc FAIL từng bước.
// Lúc bắt đầu, script xoá rồi tạo lại 3 collection products, customers, orders theo server/data-sources/setup-db.js.
// Trước mỗi bước, nó đưa database về dữ liệu mẫu trong du-lieu-mau.js. Server trong server/ phải đang chạy ở port 3000. Chạy: node kiem-tra.js
const { MongoClient, ObjectId } = require('mongodb');
const path = require('path');
const { id, recreateCollections, fillSeed } = require('./du-lieu-mau');

const SERVER_DIR = path.resolve(__dirname, process.env.SERVER_DIR || 'server');
const { MONGO_URL, DB_NAME } = require(path.join(SERVER_DIR, 'config'));
const { setupDb } = require(path.join(SERVER_DIR, 'data-sources', 'setup-db'));
const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const TOKEN = { Authorization: 'Bearer demo-token' };

const client = new MongoClient(MONGO_URL, { serverSelectionTimeoutMS: 10000 });
const db = () => client.db(DB_NAME);
let passCount = 0;
let failCount = 0;
let stepNo = 0;

async function call(method, urlPath, body, headers = TOKEN) {
  const options = { method, headers: { ...headers }, signal: AbortSignal.timeout(3000) };
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = typeof body === 'string' ? body : JSON.stringify(body);
  }
  try {
    const res = await fetch(BASE_URL + urlPath, options);
    const text = await res.text();
    let data = text;
    try {
      data = JSON.parse(text);
    } catch (err) {}
    return { status: res.status, data, text };
  } catch (err) {
    if (err.cause?.code === 'ECONNREFUSED') {
      console.log(`\nKhông kết nối được ${BASE_URL}. Server tắt rồi hoặc chưa chạy. Xem terminal của server: nếu có stack trace thì server vừa crash, đọc file và dòng trong đó.`);
      await fillSeed(db());
      await client.close();
      process.exit(1);
    }
    const reason = err.name === 'TimeoutError' ? 'không có response sau 3 giây (middleware quên gọi next, hoặc đang dừng ở breakpoint?)' : err.message;
    return { status: 0, data: undefined, text: `lỗi: ${reason}` };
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

const product = (n) => db().collection('products').findOne({ _id: new ObjectId(id(n)) });
const names = (res) => (Array.isArray(res.data) ? res.data.map((p) => p.name).join(', ') : '');
const newOrder = (code, productNo, quantity) => ({ code, customerId: id(102), items: [{ productId: id(productNo), quantity }] });

function findCustomer(res, customerNo) {
  return Array.isArray(res.data) ? res.data.find((r) => String(r.customerId) === id(customerNo)) : undefined;
}

async function main() {
  await client.connect();
  await recreateCollections(db(), setupDb);
  console.log(`Kiểm tra ${BASE_URL}, database "${DB_NAME}"\n`);

  await step('GET /products: 11 product, không lộ cost', async () => {
    const res = await call('GET', '/products');
    const ok = res.status === 200 && Array.isArray(res.data) && res.data.length === 11 && !res.data.some((p) => 'cost' in p);
    return { res, problem: ok ? null : 'mong đợi 200 và 11 product không có cost' };
  });
  await step('GET /products/count: count 11', async () => {
    const res = await call('GET', '/products/count');
    return { res, problem: res.status === 200 && res.data?.count === 11 ? null : 'mong đợi 200 và { "count": 11 }' };
  });
  await step('GET /products/<id 3>: "Bìa hồ sơ"', async () => {
    const res = await call('GET', `/products/${id(3)}`);
    return { res, problem: res.status === 200 && res.data?.name === 'Bìa hồ sơ' ? null : 'mong đợi 200 và name "Bìa hồ sơ"' };
  });
  await step('GET /products/<id 99>: 404 "Không có product này"', async () => {
    const res = await call('GET', `/products/${id(99)}`);
    return { res, problem: res.status === 404 && res.data?.message === 'Không có product này' ? null : 'mong đợi 404 và message "Không có product này"' };
  });
  await step('GET /products?limit=2&page=2&sort=price: Bút bi, Hồ dán', async () => {
    const res = await call('GET', '/products?limit=2&page=2&sort=price');
    return { res, problem: res.status === 200 && names(res) === 'Bút bi, Hồ dán' ? null : `mong đợi 200 và đúng thứ tự "Bút bi, Hồ dán", nhận "${names(res)}"` };
  });
  await step('GET /products?page=0: 400', async () => {
    const res = await call('GET', '/products?page=0');
    return { res, problem: res.status === 400 ? null : 'mong đợi status 400' };
  });

  await step('POST /products đủ name, price, stock: 201 và DB có product mới', async () => {
    const res = await call('POST', '/products', { name: 'Thước dẻo', price: 7000, stock: 15, cost: 4500 });
    const saved = await db().collection('products').findOne({ name: 'Thước dẻo' });
    const ok = res.status === 201 && res.data?.name === 'Thước dẻo' && saved?.price === 7000 && saved?.stock === 15;
    return { res, problem: ok ? null : `mong đợi 201 và DB có "Thước dẻo" price 7000 stock 15; trong DB: ${saved ? `price ${saved.price}, stock ${saved.stock}` : 'không có'}` };
  });
  await step('POST /products thiếu stock: 400 "Cần đủ name, price và stock"', async () => {
    const res = await call('POST', '/products', { name: 'Ghim bấm', price: 3000 });
    const ok = res.status === 400 && res.data?.message === 'Cần đủ name, price và stock';
    return { res, problem: ok ? null : 'mong đợi 400 và message "Cần đủ name, price và stock"' };
  });
  await step('POST /products body JSON hỏng: 400, JSON "Body không phải JSON hợp lệ"', async () => {
    const res = await call('POST', '/products', '{"name": "Ghim bấm", "price": 3000,');
    const ok = res.status === 400 && res.data?.message === 'Body không phải JSON hợp lệ';
    return { res, problem: ok ? null : 'mong đợi 400 và body JSON { "message": "Body không phải JSON hợp lệ" }' };
  });

  await step('DELETE /products/<id 1> không có token: 401 và Bút bi vẫn còn trong DB', async () => {
    const res = await call('DELETE', `/products/${id(1)}`, undefined, {});
    // Server quên return sau 401 thì vẫn xoá, nhưng sau khi đã trả response: chờ một chút để lần xoá đó kịp vào DB.
    await new Promise((resolve) => setTimeout(resolve, 300));
    const butBi = await product(1);
    const ok = res.status === 401 && butBi && butBi.deleted !== true;
    return { res, problem: ok ? null : `mong đợi 401 và Bút bi chưa bị xoá; trong DB Bút bi deleted: ${butBi?.deleted}` };
  });
  await step('DELETE /products/<id 1> có token: 204 và DB đánh dấu deleted true', async () => {
    const res = await call('DELETE', `/products/${id(1)}`);
    const butBi = await product(1);
    return { res, problem: res.status === 204 && butBi?.deleted === true ? null : `mong đợi 204 và Bút bi deleted true; trong DB deleted: ${butBi?.deleted}` };
  });
  await step('PATCH /products/<id 11>/stock change -100 (kho còn 10): 409', async () => {
    const res = await call('PATCH', `/products/${id(11)}/stock`, { change: -100 });
    return { res, problem: res.status === 409 ? null : 'mong đợi status 409' };
  });

  await step('POST /orders DH-900 mua 2 Bút bi: 201 và Bút bi còn 98', async () => {
    const res = await call('POST', '/orders', newOrder('DH-900', 1, 2));
    const butBi = await product(1);
    return { res, problem: res.status === 201 && butBi?.stock === 98 ? null : `mong đợi 201 và Bút bi stock 98; trong DB stock ${butBi?.stock}` };
  });
  await step('POST /orders trùng mã DH-201 (đã có): 409', async () => {
    const res = await call('POST', '/orders', newOrder('DH-201', 7, 1));
    return { res, problem: res.status === 409 ? null : 'mong đợi status 409' };
  });
  await step('GET /orders/<id 201> có token: 200, đơn DH-201', async () => {
    const res = await call('GET', `/orders/${id(201)}`);
    return { res, problem: res.status === 200 && res.data?.code === 'DH-201' ? null : 'mong đợi 200 và code "DH-201"' };
  });
  await step('GET /orders/<id 201> không có token: 401', async () => {
    const res = await call('GET', `/orders/${id(201)}`, undefined, {});
    return { res, problem: res.status === 401 ? null : 'mong đợi status 401' };
  });
  await step('GET /reports/revenue: An 104000, Bình 34000', async () => {
    const res = await call('GET', '/reports/revenue');
    const ok = res.status === 200 && findCustomer(res, 101)?.revenue === 104000 && findCustomer(res, 102)?.revenue === 34000;
    return { res, problem: ok ? null : 'mong đợi 200, An revenue 104000, Bình revenue 34000' };
  });
  await step('GET /khong-co: 404, JSON "Không tìm thấy route"', async () => {
    const res = await call('GET', '/khong-co');
    return { res, problem: res.status === 404 && res.data?.message === 'Không tìm thấy route' ? null : 'mong đợi 404 và body JSON { "message": "Không tìm thấy route" }' };
  });

  await fillSeed(db());
  await client.close();
  console.log(`\nPASS ${passCount}, FAIL ${failCount}.`);
  process.exitCode = failCount > 0 ? 1 : 0;
}

main().catch(async (err) => {
  console.log(`Không chạy được: ${err.message}`);
  await client.close();
  process.exit(1);
});
