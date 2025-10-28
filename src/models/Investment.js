const mongoose = require('mongoose');
const { randomUUID } = require('crypto');

const investmentSchema = new mongoose.Schema({
  id: {
    type: String,
    unique: true,
    default: () => `inv_${randomUUID()}`
  },
  projectId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Project', 
    required: true 
  },
  tokenId: { type: String, required: true },
  investorId: { type: String, required: true },
  hederaInvestorId: { type: String, required: true },
  amount: { type: Number, required: true },
  tokensPurchased: { type: Number, required: true },
  transaction: { type: Object },
  association: { type: Object }, // Corrigé: association au lieu de associationTransaction
  type: { 
    type: String, 
    enum: ['investment', 'distribution'],
    default: 'investment'
  },
  date: { type: Date, default: Date.now }
}, {
  timestamps: true
});

module.exports = mongoose.model('Investment', investmentSchema);