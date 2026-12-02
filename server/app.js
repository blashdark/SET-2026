const express = require('express');
const logRequest = require('./middlewares/log-request');
const { notFound, errorHandler } = require('./middlewares/error-handler');
const productRoutes = require('./routes/product-routes');
const orderRoutes = require('./routes/order-routes');
const reportRoutes = require('./routes/report-routes');

const app = express();

app.use(logRequest);

app.use('/products', productRoutes);
app.use('/orders', orderRoutes);
app.use('/reports', reportRoutes);
app.use(express.json());

app.use(notFound);
app.use(errorHandler);

module.exports = app;
