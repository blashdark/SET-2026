const reportRepository = require('../repositories/report-repository');
const { sendJson } = require('../http-utils');

async function revenue(req, res) {
  sendJson(res, 200, await reportRepository.revenueByCustomer());
}

module.exports = { revenue };
