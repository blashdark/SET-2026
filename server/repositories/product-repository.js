const dataSource = require('../data-sources/mongo-data-source');

const { toObjectId } = dataSource;
const ACTIVE = { deleted: { $ne: true } };
const HIDDEN = { cost: 0 };

function products() {
  return dataSource.collection('products');
}

async function findAll({ limit, skip, maxPrice, sort }) {
  const filter = { ...ACTIVE };
  if (maxPrice !== undefined) filter.price = { $lte: maxPrice };
  const cursor = products().find(filter, { projection: HIDDEN });
  if (sort) cursor.sort(sort);
  if (skip) cursor.skip(skip);
  if (limit) cursor.limit(limit);
  return cursor.toArray();
}

async function count() {
  return products().countDocuments(ACTIVE);
}

async function findById(id) {
  return products().findOne({ _id: toObjectId(id), ...ACTIVE }, { projection: HIDDEN });
}

async function create({ name, price, stock, cost }) {
  const result = await products().insertOne({ name, price, stock, cost });
  return { _id: result.insertedId, name, price, stock };
}

async function update(id, changes) {
  const result = await products().updateOne({ _id: toObjectId(id), ...ACTIVE }, { $set: changes });
  if (result.matchedCount === 0) return null;
  return findById(id);
}

async function changeStock(id, change) {
  const filter = { _id: toObjectId(id), ...ACTIVE };
  if (change < 0) filter.stock = { $gte: -change };
  const result = await products().updateOne(filter, { $inc: { stock: change } });
  if (result.matchedCount === 0) return null;
  return findById(id);
}

async function remove(id) {
  const result = await products().updateOne({ _id: toObjectId(id), ...ACTIVE }, { $set: { deleted: true } });
  return result.matchedCount === 1;
}

module.exports = { findAll, count, findById, create, update, changeStock, remove };
