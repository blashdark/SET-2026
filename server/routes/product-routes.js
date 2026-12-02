const express = require('express');
const productController = require('../controllers/product-controller');
const requireToken = require('../middlewares/require-token');

const router = express.Router();

router.get('/', productController.list);
router.get('/count', productController.count);
router.get('/:id', productController.getById);
router.post('/', requireToken, productController.create);
router.patch('/:id', requireToken, productController.update);
router.patch('/:id/stock', requireToken, productController.changeStock);
router.delete('/:id', requireToken, productController.remove);

module.exports = router;
