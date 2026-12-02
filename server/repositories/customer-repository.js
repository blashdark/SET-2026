const dataSource = require('../data-sources/mongo-data-source');

const { toObjectId } = dataSource;

async function findById(id) {
  return dataSource.collection('customers').findOne({ _id: toObjectId(id) });
}

module.exports = { findById };
