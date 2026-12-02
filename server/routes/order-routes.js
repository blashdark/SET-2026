const express = require('express');
const orderController = require('../controllers/order-controller');
const requireToken = require('../middlewares/require-token');

const router = express.Router();

router.use(requireToken);

router.post('/', orderController.create);
router.get('/orders/:id', orderController.getById);

module.exports = router;
