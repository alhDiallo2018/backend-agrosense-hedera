const express = require('express');
const router = express.Router();
const AccountsController = require('../controllers/accountsController');

// GET /api/accounts/:accountId/balance
router.get('/:accountId/balance', AccountsController.getBalance);

// GET /api/accounts/:accountId/tokens
router.get('/:accountId/tokens', AccountsController.getTokens);

// GET /api/accounts/tx/:transactionId
router.get('/tx/:transactionId', AccountsController.getTransaction);

module.exports = router;
