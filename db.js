// Bật một MongoDB thật trên máy này. Chạy: npm run db   (hoặc node db.js)
// Lần đầu tải mongod về (Windows ~540MB, Mac ~120MB), các lần sau bật ngay. Dữ liệu nằm trong data-db/, tắt bật vẫn còn. Ctrl+C để tắt.
const { MongoMemoryServer } = require('mongodb-memory-server');
const fs = require('fs');
const os = require('os');
const path = require('path');

const PORT = 27017;
const dbPath = path.join(__dirname, 'data-db');

function lanAddresses() {
  return Object.values(os.networkInterfaces())
    .flat()
    .filter((i) => i.family === 'IPv4' && !i.internal)
    .map((i) => i.address);
}

async function main() {
  fs.mkdirSync(dbPath, { recursive: true });
  console.log('Đang bật MongoDB (lần đầu phải tải mongod về, chờ vài phút)...');
  const mongod = await MongoMemoryServer.create({
    instance: { port: PORT, ip: '0.0.0.0', portGeneration: false, dbPath, storageEngine: 'wiredTiger' },
  });
  console.log(`MongoDB đang chạy. Máy này nối bằng: mongodb://127.0.0.1:${PORT}`);
  for (const ip of lanAddresses()) console.log(`Máy khác cùng wifi nối bằng: mongodb://${ip}:${PORT}`);
  console.log(`Dữ liệu lưu ở ${dbPath}. Ctrl+C để tắt.`);
  const stop = async () => {
    await mongod.stop({ doCleanup: false });
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}

main().catch((err) => {
  console.error('Không bật được MongoDB:', err.message);
  if (/port/i.test(err.message)) console.error(`Port ${PORT} đang có chương trình khác dùng (một MongoDB khác?). Tắt nó rồi chạy lại.`);
  process.exit(1);
});
