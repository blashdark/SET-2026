const { MongoClient, ObjectId } = require('mongodb');
const { MONGO_URL, DB_NAME } = require('../config');

// ignoreUndefined: field có giá trị undefined thì không lưu. Mặc định driver lưu nó thành null.
const client = new MongoClient(MONGO_URL, { serverSelectionTimeoutMS: 10000, ignoreUndefined: true });

async function connect() {
  await client.connect();
  console.log(`Đã nối MongoDB, database "${DB_NAME}"`);
}

function db() {
  return client.db(DB_NAME);
}

function collection(name) {
  return db().collection(name);
}

function toObjectId(id) {
  return ObjectId.isValid(id) ? new ObjectId(id) : null;
}

function close() {
  return client.close();
}

module.exports = { connect, db, collection, toObjectId, close };
