const dataSource = require('../data-sources/mongo-data-source');

const REVENUE_PIPELINE = [
  { $match: { status: 'paid' } },
  { $group: { _id: '$customerId', orders: { $sum: 1 }, revenue: { $sum: '$total' } } },
  { $sort: { revenue: -1 } },
  { $lookup: { from: 'customers', localField: '_id', foreignField: '_id', as: 'customer' } },
  { $project: { _id: 0, customerId: '$_id', name: { $first: '$customer.name' }, orders: 1, revenue: 1 } },
];

async function revenueByCustomer() {
  return dataSource.collection('orders').aggregate(REVENUE_PIPELINE).toArray();
}

module.exports = { REVENUE_PIPELINE, revenueByCustomer };
