const path = require('path');

// Địa chỉ MongoDB và tên database nằm trong file .env ở folder ngoài cùng, không viết thẳng vào code.
// Địa chỉ Atlas có mật khẩu, nên .env nằm trong .gitignore và không bao giờ lên GitHub.
try {
  process.loadEnvFile(path.join(__dirname, '..', '.env'));
} catch (err) {
  if (err.code !== 'ENOENT') throw err;
}

module.exports = {
  MONGO_URL: process.env.MONGO_URL || 'mongodb://127.0.0.1:27017',
  DB_NAME: process.env.DB_NAME || 'shop',
  PORT: Number(process.env.PORT) || 3000,
};
