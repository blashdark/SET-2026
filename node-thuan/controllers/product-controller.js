const productRepository = require('../repositories/product-repository');
const { sendJson } = require('../http-utils');

function bodyError(body) {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return 'Body phải là một object';
  if ('price' in body && (typeof body.price !== 'number' || body.price < 0)) return 'price phải là số >= 0';
  if ('stock' in body && (!Number.isInteger(body.stock) || body.stock < 0)) return 'stock phải là số nguyên >= 0';
}

function createError(body) {
  const error = bodyError(body);
  if (error) return error;
  if (typeof body.name !== 'string' || !('price' in body) || !('stock' in body)) return 'Cần đủ name, price và stock';
}

function stockError(body) {
  if (typeof body !== 'object' || body === null || !Number.isInteger(body.change)) return 'change phải là số nguyên';
}

async function list(req, res, params, url) {
  const query = url.searchParams;
  const limit = Number(query.get('limit'));
  const page = query.has('page') ? Number(query.get('page')) : 1;
  const sort = query.get('sort');
  if (!Number.isInteger(page) || page < 1) {
    sendJson(res, 400, { message: 'page phải là số nguyên >= 1' });
    return;
  }
  if (sort !== null && sort !== 'price' && sort !== '-price') {
    sendJson(res, 400, { message: 'sort chỉ nhận price hoặc -price' });
    return;
  }
  const products = await productRepository.findAll({
    limit: limit > 0 ? limit : undefined,
    skip: limit > 0 ? (page - 1) * limit : 0,
    maxPrice: query.has('maxPrice') ? Number(query.get('maxPrice')) : undefined,
    sort: sort === null ? undefined : { price: sort === 'price' ? 1 : -1 },
  });
  sendJson(res, 200, products);
}

async function count(req, res) {
  sendJson(res, 200, { count: await productRepository.count() });
}

async function getById(req, res, params) {
  const product = await productRepository.findById(params.id);
  if (!product) {
    sendJson(res, 404, { message: 'Không có product này' });
    return;
  }
  sendJson(res, 200, product);
}

async function create(req, res) {
  const body = req.body;
  const error = createError(body);
  if (error) {
    sendJson(res, 400, { message: error });
    return;
  }
  const product = await productRepository.create({ name: body.name, price: body.price, stock: body.stock, cost: body.cost });
  sendJson(res, 201, product);
}

async function update(req, res, params) {
  const body = req.body;
  const error = bodyError(body);
  if (error) {
    sendJson(res, 400, { message: error });
    return;
  }
  const changes = {};
  if ('name' in body) changes.name = body.name;
  if ('price' in body) changes.price = body.price;
  const product = await productRepository.update(params.id, changes);
  if (!product) {
    sendJson(res, 404, { message: 'Không có product này' });
    return;
  }
  sendJson(res, 200, product);
}

async function changeStock(req, res, params) {
  const body = req.body;
  const error = stockError(body);
  if (error) {
    sendJson(res, 400, { message: error });
    return;
  }
  const product = await productRepository.changeStock(params.id, body.change);
  if (!product) {
    const exists = await productRepository.findById(params.id);
    if (exists) {
      sendJson(res, 409, { message: 'Không đủ hàng trong kho' });
      return;
    }
    sendJson(res, 404, { message: 'Không có product này' });
    return;
  }
  sendJson(res, 200, product);
}

async function remove(req, res, params) {
  const removed = await productRepository.remove(params.id);
  if (!removed) {
    sendJson(res, 404, { message: 'Không có product này' });
    return;
  }
  res.writeHead(204);
  res.end();
}

module.exports = { list, count, getById, create, update, changeStock, remove };
