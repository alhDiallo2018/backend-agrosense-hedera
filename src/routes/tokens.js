const express = require('express');
const router = express.Router();
const TokensController = require('../controllers/tokensController');

// POST /api/tokens/create
router.post('/create', TokensController.createToken);

// POST /api/tokens/:tokenId/associate
router.post('/:tokenId/associate', TokensController.associateToken);

// POST /api/tokens/:tokenId/transfer
router.post('/:tokenId/transfer', TokensController.transferToken);

// GET /api/tokens/:tokenId
router.get('/:tokenId', TokensController.getTokenInfo);

module.exports = router;
