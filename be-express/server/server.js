const app = require('./app');
const dataSource = require('./data-sources/mongo-data-source');
const { setupDb } = require('./data-sources/setup-db');
const { PORT } = require('./config');

dataSource
  .connect()
  .then(() => setupDb(dataSource.db()))
  .then(() => {
    app.listen(PORT, (err) => {
      if (err) {
        console.error(`Không mở được port ${PORT}: ${err.message}`);
        process.exit(1);
      }
      console.log(`Server đang chạy ở http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error(`Không nối được MongoDB: ${err.message}`);
    console.error('MongoDB đã bật chưa? MONGO_URL trong file .env đúng chưa?');
    process.exit(1);
  });
