const orderRepository = require('../repositories/order-repository');
const productRepository = require('../repositories/product-repository');
const customerRepository = require('../repositories/customer-repository');
const { sendJson } = require('../http-utils');

function orderError(body) {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return 'Body phải là một object';
  if (typeof body.code !== 'string' || body.code === '') return 'code phải là chuỗi, không rỗng';
  if (!Array.isArray(body.items) || body.items.length === 0) return 'items phải là mảng có ít nhất 1 món';
  for (const line of body.items) {
    if (!Number.isInteger(line?.quantity) || line.quantity < 1) return 'quantity phải là số nguyên >= 1';
  }
}

async function create(req, res) {
  const body = req.body;
  const error = orderError(body);
  if (error) {
    sendJson(res, 400, { message: error });
    return;
  }
  const customer = await customerRepository.findById(body.customerId);
  if (!customer) {
    sendJson(res, 404, { message: 'Không có customer này' });
    return;
  }

  const items = [];
  for (const line of body.items) {
    const product = await productRepository.findById(line.productId);
    if (!product) {
      sendJson(res, 404, { message: `Không có product ${line.productId}` });
      return;
    }
    items.push({ productId: product._id, name: product.name, price: product.price, quantity: line.quantity });
  }
  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  let order;
  try {
    order = await orderRepository.create({ code: body.code, customerId: customer._id, items, total });
  } catch (err) {
    if (err.code === 11000) {
      sendJson(res, 409, { message: 'Mã đơn này đã có' });
      return;
    }
    throw err;
  }

  const reserved = [];
  for (const item of items) {
    const product = await productRepository.changeStock(item.productId, -item.quantity);
    if (!product) {
      for (const done of reserved) await productRepository.changeStock(done.productId, done.quantity);
      await orderRepository.remove(order._id);
      sendJson(res, 409, { message: `Không đủ hàng: ${item.name}` });
      return;
    }
    reserved.push(item);
  }
  sendJson(res, 201, order);
}

async function getById(req, res, params) {
  const order = await orderRepository.findById(params.id);
  if (!order) {
    sendJson(res, 404, { message: 'Không có đơn này' });
    return;
  }
  sendJson(res, 200, order);
}

module.exports = { create, getById };
