const reportRepository = require('../repositories/report-repository');

async function revenue(req, res) {
  res.json(await reportRepository.revenueByCustomer());
}

module.exports = { revenue };
