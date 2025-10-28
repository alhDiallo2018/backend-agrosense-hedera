const express = require('express');
const router = express.Router();
const UsersController = require('../controllers/authController');

// POST /api/users (create user profile)
router.post('/', UsersController.register);

// // GET /api/users/:id (get user profile)
// router.get('/:id', UsersController.getUser);


// // GET /api/users/:id/investments
router.get('/:id/investments', UsersController.getUserInvestments);

module.exports = router;
