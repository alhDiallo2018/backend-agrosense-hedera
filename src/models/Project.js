const mongoose = require('mongoose');

const ProjectSchema = new mongoose.Schema({
    id: { type: String, required: true, unique: true },
    tokenId: String,
    tokenSymbol: String,
    farmerId: { type: String, required: true, index: true },
    farmerName: String,
    title: { type: String, required: true },
    description: { type: String, required: true },
    cropType: { type: String },
    location: String,
    totalInvestmentNeeded: { type: Number, required: true },
    currentInvestment: { type: Number, default: 0 },
    totalTokens: { type: Number, default: 0 },
    availableTokens: { type: Number, default: 0 },
    tokenPrice: { type: Number, default: 100 },
    startDate: Date,
    harvestDate: Date,
    estimatedYield: { type: Number, default: 0 },
    yieldUnit: String,
    status: { type: String, default: 'funding' },
    imageUrls: [String],
    isRealBlockchain: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Project', ProjectSchema);
