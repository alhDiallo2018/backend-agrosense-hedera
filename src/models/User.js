const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
    id: { type: String, unique: true, required: true },
    email: { type: String, unique: true, required: true },
    password: { type: String, required: true },
    name: { type: String, required: true },
    role: { type: String, enum: ['admin', 'farmer', 'investor'], default: 'farmer' },
    phone: { type: String },
    location: { type: String },
    balance: { type: Number, default: 0 },
    
    // Compatibilité avec l'ancien champ
    accountId: { type: String },
    
    // Nouveaux champs Hedera
    hederaAccountId: { type: String, unique: true, sparse: true },
    hederaPublicKey: String,
    hederaPrivateKey: String,
    
    profileData: {
        farmSize: Number,
        specialty: String,
        experienceYears: Number,
        completedProjects: { type: Number, default: 0 },
        rating: Number
    },
    
    joinedDate: { type: Date, default: Date.now }
    
}, { timestamps: true });

// Synchronisation automatique des champs accountId
UserSchema.pre('save', function(next) {
    // Si hederaAccountId est défini mais pas accountId, on les synchronise
    if (this.hederaAccountId && !this.accountId) {
        this.accountId = this.hederaAccountId;
    }
    // Si accountId est défini mais pas hederaAccountId, on les synchronise
    if (this.accountId && !this.hederaAccountId) {
        this.hederaAccountId = this.accountId;
    }
    next();
});

module.exports = mongoose.model('User', UserSchema);