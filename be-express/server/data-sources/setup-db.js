const PRODUCT_SCHEMA = {
  $jsonSchema: {
    bsonType: 'object',
    required: ['name', 'price', 'stock'],
    properties: {
      name: { bsonType: 'string' },
      price: { bsonType: 'number', minimum: 0 },
      stock: { bsonType: 'int', minimum: 0 },
      cost: { bsonType: 'number', minimum: 0 },
      deleted: { bsonType: 'bool' },
    },
  },
};

const CUSTOMER_SCHEMA = {
  $jsonSchema: {
    bsonType: 'object',
    required: ['name'],
    properties: {
      name: { bsonType: 'string' },
    },
  },
};

const ORDER_SCHEMA = {
  $jsonSchema: {
    bsonType: 'object',
    required: ['code', 'customerId', 'items', 'total', 'status', 'createdAt'],
    properties: {
      code: { bsonType: 'string' },
      customerId: { bsonType: 'objectId' },
      items: {
        bsonType: 'array',
        minItems: 1,
        items: {
          bsonType: 'object',
          required: ['productId', 'name', 'price', 'quantity'],
          properties: {
            productId: { bsonType: 'objectId' },
            name: { bsonType: 'string' },
            price: { bsonType: 'number', minimum: 0 },
            quantity: { bsonType: 'int', minimum: 1 },
          },
        },
      },
      total: { bsonType: 'number', minimum: 0 },
      status: { enum: ['pending', 'paid', 'cancelled'] },
      createdAt: { bsonType: 'date' },
    },
  },
};

const COLLECTIONS = [
  { name: 'products', validator: PRODUCT_SCHEMA, indexes: [[{ price: 1 }]] },
  { name: 'customers', validator: CUSTOMER_SCHEMA, indexes: [] },
  {
    name: 'orders',
    validator: ORDER_SCHEMA,
    indexes: [[{ code: 1 }, { unique: true }], [{ customerId: 1, createdAt: -1 }]],
  },
];

// Chỉ tạo collection còn thiếu, không sửa schema của collection đã có: sửa schema cần quyền collMod,
// user Atlas "Read and write to any database" không có. kiem-tra.js xoá rồi tạo lại cả 3 collection.
async function setupDb(db) {
  for (const { name, validator, indexes } of COLLECTIONS) {
    const exists = await db.listCollections({ name }).hasNext();
    if (!exists) await db.createCollection(name, { validator });
    for (const [keys, options] of indexes) await db.collection(name).createIndex(keys, options);
  }
}

module.exports = { setupDb, COLLECTIONS };
