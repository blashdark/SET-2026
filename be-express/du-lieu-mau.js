// Dữ liệu mẫu mà các script kiểm tra nạp vào database: 12 product (product 12 "Bút mực" đã xoá mềm), 3 customer, 6 đơn hàng.
const { ObjectId } = require('mongodb');

const id = (n) => String(n).padStart(24, '0');
const oid = (n) => new ObjectId(id(n));

function seed() {
  return [
    { _id: oid(1), name: 'Bút bi', price: 5000, stock: 100, cost: 3000 },
    { _id: oid(2), name: 'Vở kẻ ngang', price: 12000, stock: 50, cost: 8000 },
    { _id: oid(3), name: 'Bìa hồ sơ', price: 8000, stock: 30, cost: 5000 },
    { _id: oid(4), name: 'Thước kẻ', price: 7000, stock: 40, cost: 4000 },
    { _id: oid(5), name: 'Gôm tẩy', price: 3000, stock: 80, cost: 1500 },
    { _id: oid(6), name: 'Bút chì', price: 4000, stock: 60, cost: 2000 },
    { _id: oid(7), name: 'Kéo', price: 15000, stock: 20, cost: 9000 },
    { _id: oid(8), name: 'Hồ dán', price: 6000, stock: 25, cost: 3500 },
    { _id: oid(9), name: 'Bút dạ quang', price: 9000, stock: 35, cost: 5500 },
    { _id: oid(10), name: 'Giấy note', price: 10000, stock: 45, cost: 6000 },
    { _id: oid(11), name: 'Compa', price: 20000, stock: 10, cost: 12000 },
    { _id: oid(12), name: 'Bút mực', price: 18000, stock: 5, cost: 11000, deleted: true },
  ];
}

function seedCustomers() {
  return [
    { _id: oid(101), name: 'An', email: 'an@example.com' },
    { _id: oid(102), name: 'Bình', email: 'binh@example.com' },
    { _id: oid(103), name: 'Chi', email: 'chi@example.com' },
  ];
}

function item(productNo, quantity) {
  const product = seed().find((p) => p._id.equals(oid(productNo)));
  return { productId: product._id, name: product.name, price: product.price, quantity };
}

function order(no, customerNo, status, createdAt, items) {
  const total = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  return { _id: oid(no), code: `DH-${no}`, customerId: oid(customerNo), items, total, status, createdAt: new Date(createdAt) };
}

function seedOrders() {
  return [
    order(201, 101, 'paid', '2026-11-09T02:00:00Z', [item(7, 2)]),
    order(202, 101, 'paid', '2026-11-09T23:00:00Z', [item(1, 10), item(2, 2)]),
    order(203, 102, 'paid', '2026-11-10T03:00:00Z', [item(11, 1), item(4, 2)]),
    order(204, 102, 'pending', '2026-11-10T08:00:00Z', [item(10, 3)]),
    order(205, 103, 'cancelled', '2026-11-10T09:00:00Z', [item(11, 5)]),
    order(206, 103, 'cancelled', '2026-11-10T10:00:00Z', [item(7, 1)]),
  ];
}

const SEEDS = { products: seed, customers: seedCustomers, orders: seedOrders };

// Xoá hẳn 3 collection rồi tạo lại bằng setupDb của server: collection mới có đúng schema và index trong server/data-sources/setup-db.js.
async function recreateCollections(db, setupDb) {
  for (const name of Object.keys(SEEDS)) {
    if (await db.listCollections({ name }).hasNext()) await db.collection(name).drop();
  }
  await setupDb(db);
}

async function fillSeed(db) {
  for (const [name, make] of Object.entries(SEEDS)) {
    await db.collection(name).deleteMany({});
    await db.collection(name).insertMany(make());
  }
}

module.exports = { id, seed, seedCustomers, seedOrders, recreateCollections, fillSeed };
