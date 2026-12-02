// Demo cho giờ giảng: 5 lỗi hay gặp với middleware, error middleware và route trong Express 5, mỗi lỗi một route. Không cần MongoDB.
// Script tự bật server, tự gửi request tới từng route, in kết quả theo số thứ tự rồi tắt. Chạy: node demo-middleware.js
const express = require('express');

const app = express();

app.get(
  '/1-quen-next',
  (req, res, next) => {
    req.startedAt = Date.now();
  },
  (req, res) => {
    res.json({ message: 'không bao giờ tới được đây' });
  },
);

app.get(
  '/2-gui-roi-van-next',
  (req, res, next) => {
    res.json({ message: 'response đầu tiên' });
    next();
  },
  (req, res) => {
    res.json({ message: 'response thứ hai' });
  },
);

app.get('/3-async-nem-loi', async (req, res) => {
  await new Promise((resolve) => setTimeout(resolve, 10));
  throw new Error('MongoDB mất kết nối');
});

app.get('/5-tep/*splat', (req, res) => {
  res.json({ splat: req.params.splat });
});

app.use((err, req, res, next) => {
  console.log(`   server: error middleware nhận ${err.code || 'lỗi'}: ${err.message}`);
  if (res.headersSent) return;
  res.status(500).json({ message: err.message });
});

const appBaThamSo = express();

appBaThamSo.get('/4-error-middleware-3-tham-so', (req, res) => {
  throw new Error('lỗi trong handler');
});

appBaThamSo.use((err, req, res) => {
  res.status(500).json({ message: err.message });
});

function listen(expressApp) {
  return new Promise((resolve, reject) => {
    const server = expressApp.listen(0, '127.0.0.1', (err) => (err ? reject(err) : resolve(server)));
  });
}

async function send(server, urlPath, timeoutMs = 3000) {
  try {
    const res = await fetch(`http://127.0.0.1:${server.address().port}${urlPath}`, { signal: AbortSignal.timeout(timeoutMs) });
    const text = await res.text();
    const html = text.match(/<pre>(.*?)(<br>|<\/pre>)/s);
    return `${res.status} ${res.headers.get('content-type')}: ${html ? `trang HTML <pre>${html[1]}</pre>` : text}`;
  } catch (err) {
    return err.name === 'TimeoutError' ? `không có response sau ${timeoutMs / 1000} giây, request treo` : `lỗi: ${err.message}`;
  }
}

async function main() {
  const server = await listen(app);
  const serverBaThamSo = await listen(appBaThamSo);

  console.log('1. Middleware không gọi next() và không trả response');
  console.log(`   client: ${await send(server, '/1-quen-next', 1000)}`);

  console.log('2. Trả response rồi vẫn gọi next(), handler sau trả thêm lần nữa');
  console.log(`   client: ${await send(server, '/2-gui-roi-van-next')}`);

  console.log('3. Handler async ném lỗi: Express 5 tự chuyển vào error middleware');
  console.log(`   client: ${await send(server, '/3-async-nem-loi')}`);

  console.log('4. Error middleware chỉ có 3 tham số (err, req, res): Express bỏ qua, lỗi rơi vào handler mặc định');
  console.log('   server: handler mặc định của Express in stack lỗi ra terminal:');
  console.log(`   client: ${await send(serverBaThamSo, '/4-error-middleware-3-tham-so')}`);

  console.log("5. app.get('*') trong Express 5");
  try {
    express().get('*', (req, res) => res.end());
    console.log('   đăng ký được, không lỗi');
  } catch (err) {
    console.log(`   lỗi ngay lúc đăng ký route: ${err.message}`);
  }
  console.log(`   viết kiểu Express 5 '/5-tep/*splat', gọi /5-tep/a/b.png -> ${await send(server, '/5-tep/a/b.png')}`);

  for (const s of [server, serverBaThamSo]) {
    s.closeAllConnections();
    s.close();
  }
}

main().catch((err) => {
  console.error(`Demo lỗi: ${err.message}`);
  process.exit(1);
});
