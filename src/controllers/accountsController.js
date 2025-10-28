const hedera = require('../services/hedera');

module.exports = {
  async getBalance(req, res, next) {
    try {
      const { accountId } = req.params;
      const result = await hedera.getAccountBalance(accountId);
      res.json({ success: true, ...result });
    } catch (err) {
      next(err);
    }
  },

  async getTokens(req, res, next) {
    try {
      const { accountId } = req.params;
      const tokens = await hedera.getAccountTokens(accountId);
      res.json({ success: true, tokens });
    } catch (err) {
      next(err);
    }
  },

  async getTransaction(req, res, next) {
    try {
      const { transactionId } = req.params;
      const tx = await hedera.getTransaction(transactionId);
      res.json({ success: true, tx });
    } catch (err) {
      next(err);
    }
  }
};
