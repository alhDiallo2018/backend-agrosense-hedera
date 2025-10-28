const hedera = require('../services/hedera');
const axios = require('axios');

module.exports = {
  async createToken(req, res, next) {
    try {
      const { tokenName, tokenSymbol, initialSupply = 0, decimals = 0, maxSupply = null, infiniteSupply = false } = req.body;
      if (!tokenName || !tokenSymbol) return res.status(400).json({ success: false, error: 'tokenName and tokenSymbol required' });

      const result = await hedera.createToken({ tokenName, tokenSymbol, initialSupply, decimals, maxSupply, infiniteSupply });
      res.json({ success: true, ...result });
    } catch (err) {
      next(err);
    }
  },

  async associateToken(req, res, next) {
    try {
      const { tokenId } = req.params;
      const { accountId } = req.body;
      if (!accountId) return res.status(400).json({ success: false, error: 'accountId is required' });
      const result = await hedera.associateToken(accountId, tokenId);
      res.json({ success: true, ...result });
    } catch (err) {
      next(err);
    }
  },

  async transferToken(req, res, next) {
    try {
      const { tokenId } = req.params;
      const { toAccountId, amount } = req.body;
      if (!toAccountId || amount == null) return res.status(400).json({ success: false, error: 'toAccountId and amount required' });

      const result = await hedera.transferToken(tokenId, toAccountId, Number(amount));
      res.json({ success: true, ...result });
    } catch (err) {
      next(err);
    }
  },

  async getTokenInfo(req, res, next) {
    try {
      const { tokenId } = req.params;
      const url = `${process.env.MIRROR_NODE_BASE}/tokens/${tokenId}`;
      const resp = await axios.get(url);
      res.json({ success: true, data: resp.data });
    } catch (err) {
      next(err);
    }
  },
};
