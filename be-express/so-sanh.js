// So sánh server Node thuần (node-thuan/, port 3001) với server Express (port 3000): gửi cùng một bộ request không ghi DB tới cả hai, in giống hoặc khác.
// Hai server nối cùng một database đã có dữ liệu mẫu (chạy node kiem-tra.js một lần là có). So status và body, không so header (Express tự thêm charset, ETag).
// Bật trước: node server/server.js   và   PORT=3001 node node-thuan/server.js   (Windows PowerShell: $env:PORT=3001; node node-thuan/server.js). Chạy: node so-sanh.js
const { isDeepStrictEqual } = require('util');

const EXPRESS_URL = process.env.EXPRESS_URL || 'http://localhost:3000';
const NODE_URL = process.env.NODE_URL || 'http://localhost:3001';
const TOKEN = { Authorization: 'Bearer demo-token' };
const id = (n) => String(n).padStart(24, '0');

const REQUESTS = [
  ['GET', '/products'],
  ['GET', '/products?limit=2&page=2&sort=price'],
  ['GET', '/products?limit=3&sort=-price'],
  ['GET', '/products?page=0'],
  ['GET', '/products/count'],
  ['GET', `/products/${id(3)}`],
  ['GET', `/products/${id(99)}`],
  ['GET', '/products/abc'],
  ['POST', '/products', '{"name": "Ghim bấm", "price": 3000,', TOKEN],
  ['POST', '/products', '{"name": "Ghim bấm", "price": 3000}', TOKEN],
  ['PATCH', `/products/${id(11)}/stock`, '{"change": -100}', TOKEN],
  ['GET', `/orders/${id(201)}`, undefined, TOKEN],
  ['GET', `/orders/${id(201)}`],
  ['GET', '/reports/revenue', undefined, TOKEN],
  ['GET', '/reports/revenue'],
  ['GET', '/khong-co'],
];

async function send(baseUrl, [method, urlPath, body, headers = {}]) {
  const options = { method, headers: { ...headers }, signal: AbortSignal.timeout(3000) };
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = body;
  }
  try {
    const res = await fetch(baseUrl + urlPath, options);
    const text = await res.text();
    let data = text;
    try {
      data = JSON.parse(text);
    } catch (err) {}
    return { status: res.status, data, text };
  } catch (err) {
    if (err.cause?.code === 'ECONNREFUSED') {
      console.log(`\nKhông kết nối được ${baseUrl}. Server ở port đó chưa chạy hoặc vừa crash.`);
      process.exit(1);
    }
    return { status: 0, data: undefined, text: `lỗi: ${err.name === 'TimeoutError' ? 'không có response sau 3 giây' : err.message}` };
  }
}

async function main() {
  console.log(`Express: ${EXPRESS_URL}   Node thuần: ${NODE_URL}\n`);
  let same = 0;
  let different = 0;
  for (const [i, request] of REQUESTS.entries()) {
    const [express, node] = [await send(EXPRESS_URL, request), await send(NODE_URL, request)];
    const label = `${i + 1}. ${request[0]} ${request[1]}${request[2] ? ` body ${request[2]}` : ''}${request[3] ? ' (có token)' : ''}`;
    const statuses = `Express ${express.status}, Node thuần ${node.status}`;
    if (express.status === node.status && isDeepStrictEqual(express.data, node.data)) {
      same++;
      console.log(`giống  ${label}  -> ${statuses}`);
    } else {
      different++;
      console.log(`khác   ${label}  -> ${statuses}`);
      console.log(`      Express:    ${express.text.slice(0, 300) || '(body rỗng)'}`);
      console.log(`      Node thuần: ${node.text.slice(0, 300) || '(body rỗng)'}`);
    }
  }
  console.log(`\nGiống ${same}, khác ${different}.`);
  process.exitCode = different > 0 ? 1 : 0;
}

main();
