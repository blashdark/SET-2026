const { unlink } = require('node:fs/promises');
const productRepository = require('../repositories/product-repository');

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

async function list(req, res) {
  const query = req.query;
  const limit = Number(query.limit);
  const page = query.page !== undefined ? Number(query.page) : 1;
  const sort = query.sort;
  if (!Number.isInteger(page) || page < 1) {
    res.status(400).json({ message: 'page phải là số nguyên >= 1' });
    return;
  }
  if (sort !== undefined && sort !== 'price' && sort !== '-price') {
    res.status(400).json({ message: 'sort chỉ nhận price hoặc -price' });
    return;
  }
  const products = await productRepository.findAll({
    limit: limit > 0 ? limit : undefined,
    skip: limit > 0 ? (page - 1) * limit : 0,
    maxPrice: query.maxPrice !== undefined ? Number(query.maxPrice) : undefined,
    sort: sort === undefined ? undefined : { price: sort === 'price' ? 1 : -1 },
  });
  res.json(products);
}

async function count(req, res) {
  res.json({ count: await productRepository.count() });
}

async function getById(req, res) {
  const product = await productRepository.findById(req.params.id);
  if (!product) {
    res.status(404).json({ message: 'Không có product này' });
    return;
  }
  res.json(product);
}

async function create(req, res) {
  const body = req.body;
  const error = createError(body);
  if (error) {
    res.status(400).json({ message: error });
    return;
  }
  const product = await productRepository.create({ name: body.name, price: body.price, stock: body.stock, cost: body.cost });
  res.status(201).json(product);
}

async function update(req, res) {
  const body = req.body;
  const error = bodyError(body);
  if (error) {
    res.status(400).json({ message: error });
    return;
  }
  const changes = {};
  if ('name' in body) changes.name = body.name;
  if ('price' in body) changes.price = body.price;
  const product = await productRepository.update(req.params.id, changes);
  if (!product) {
    res.status(404).json({ message: 'Không có product này' });
    return;
  }
  res.json(product);
}

async function changeStock(req, res) {
  const body = req.body;
  const error = stockError(body);
  if (error) {
    res.status(400).json({ message: error });
    return;
  }
  const product = await productRepository.changeStock(req.params.id, body.change);
  if (!product) {
    const exists = await productRepository.findById(req.params.id);
    if (exists) {
      res.status(409).json({ message: 'Không đủ hàng trong kho' });
      return;
    }
    res.status(404).json({ message: 'Không có product này' });
    return;
  }
  res.json(product);
}

async function remove(req, res) {
  const removed = await productRepository.remove(req.params.id);
  if (!removed) {
    res.status(404).json({ message: 'Không có product này' });
    return;
  }
  res.status(204).end();
}

async function updateImage(req, res) {
  const product = await productRepository.update(req.params.id, { imageUrl: `/uploads/${req.file.filename}` });
  if (!product) {
    await unlink(req.file.path);
    return res.status(404).json({ message: 'Không có product này' });
  }
  res.status(200).json(product);
}

module.exports = { list, count, getById, create, update, changeStock, remove, updateImage };
