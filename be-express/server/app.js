const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const { uploadDir } = require('./middlewares/upload-product-image');
const { notFound, errorHandler } = require('./middlewares/error-handler');
const productRoutes = require('./routes/product-routes');
const orderRoutes = require('./routes/order-routes');
const reportRoutes = require('./routes/report-routes');

const app = express();

app.use(morgan('dev'));
app.use(cors({ origin: ['http://localhost:5173'] }));
app.use('/uploads', express.static(uploadDir));

app.use(express.json());
app.use('/products', productRoutes);
app.use('/orders', orderRoutes);
app.use('/reports', reportRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
