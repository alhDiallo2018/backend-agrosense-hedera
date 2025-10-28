const mongoose = require('mongoose');

const ProjectUpdateSchema = new mongoose.Schema({
    id: { type: String, required: true, unique: true },
    projectId: { type: String, required: true, index: true },
    title: String,
    description: String,
    images: [String],
    type: { type: String, default: 'general' },
    createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('ProjectUpdate', ProjectUpdateSchema);
