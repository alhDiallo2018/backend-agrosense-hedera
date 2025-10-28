const express = require('express');
const router = express.Router();
const apiKeyMiddleware = require('../middleware/apiKey');

const projects = require('./projects');
const tokens = require('./tokens');
const investments = require('./investments');
const accounts = require('./accounts');
const users = require('./users');
const auth = require('./auth');

// Protect all api routes with apiKey
router.use(apiKeyMiddleware);

router.use('/projects', projects);
router.use('/tokens', tokens);
router.use('/investments', investments);
router.use('/accounts', accounts);
router.use('/users', users);
router.use('/auth', auth); // Ajout du point-virgule manquant

module.exports = router;