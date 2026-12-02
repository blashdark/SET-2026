const express = require('express');
const reportController = require('../controllers/report-controller');
const requireToken = require('../middlewares/require-token');

const router = express.Router();

router.use(requireToken);

router.get('/revenue', reportController.revenue);

module.exports = router;
