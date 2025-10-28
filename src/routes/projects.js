const express = require('express');
const router = express.Router();
const { authMiddleware } = require('../middleware/auth');
const { upload } = require('../middleware/upload');

const projectController = require('../controllers/projectController');

// Public
router.get('/', projectController.listProjects);
router.get('/:id', projectController.getProject);

// Protected: create project (multipart) — user must be authenticated
// Accept multiple images in field 'images'
router.post(
    '/',
    authMiddleware,
    upload.array('images', 8), // up to 8 images
    projectController.createProject
);

// Add update to project (multipart images optional)
router.post(
    '/:id/updates',
    authMiddleware,
    upload.array('images', 8),
    projectController.addProjectUpdate
);

module.exports = router;
