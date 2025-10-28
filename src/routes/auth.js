const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { authMiddleware } = require('../middleware/auth');

// Routes d'authentification
router.post('/register', authController.register);
router.post('/login', authController.login);
router.get('/wallet', authMiddleware, authController.getHederaWallet);

// Route pour les investissements d'un utilisateur
router.get('/:userId/investments', authController.getUserInvestments);

module.exports = router;