const dataSource = require('../data-sources/mongo-data-source');

const { toObjectId } = dataSource;

function orders() {
  return dataSource.collection('orders');
}

async function create({ code, customerId, items, total }) {
  const order = { code, customerId, items, total, status: 'pending', createdAt: new Date() };
  const result = await orders().insertOne(order);
  return { ...order, _id: result.insertedId };
}

async function findById(id) {
  return orders().findOne({ _id: toObjectId(id) });
}

async function remove(id) {
  await orders().deleteOne({ _id: toObjectId(id) });
}

module.exports = { create, findById, remove };
