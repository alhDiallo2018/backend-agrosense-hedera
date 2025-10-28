const express = require('express');
const router = express.Router();
const { authMiddleware } = require('../middleware/auth');
const investmentController = require('../controllers/investmentController');

router.get('/recent', investmentController.listRecentInvestments);
router.get('/:id/investments', investmentController.getInvestment);
router.post('/:id/invest', authMiddleware, investmentController.investInProject);
router.post('/distribute', authMiddleware, investmentController.distributeRevenue);

module.exports = router;
