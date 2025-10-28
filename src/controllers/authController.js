const bcrypt = require('bcryptjs');
const { randomUUID } = require('crypto');
const User = require('../models/User');
const Investment = require('../models/Investment');
const { generateToken } = require('../middleware/auth');
const hederaService = require('../services/hedera');

const SALT_ROUNDS = 10;

async function ensureDemoUsers() {
  const count = await User.countDocuments();
  if (count === 0) {
    console.log('Création des utilisateurs de démo avec comptes Hedera...');
    
    const users = [
      {
        id: 'admin_001',
        email: 'admin@agrosense.com',
        name: 'Admin AgroSense',
        role: 'admin',
        password: await bcrypt.hash('password123', SALT_ROUNDS),
        balance: 0,
        hederaAccountId: '0.0.1234567',
        hederaPrivateKey: '302e020100300506032b657004220420fakekey1234567890abcdef1234567890abcdef1234567890abcdef1234567890'
      },
      {
        id: 'farmer_001',
        email: 'farmer@agrosense.com',
        name: 'Jean Dupont Agriculteur',
        role: 'farmer',
        password: await bcrypt.hash('password123', SALT_ROUNDS),
        phone: '+33 6 12 34 56 78',
        location: 'Normandie, France',
        profileData: {
          farmSize: 50,
          specialty: 'Céréales',
          experienceYears: 15,
          completedProjects: 3,
          rating: 4.8
        },
        hederaAccountId: '0.0.1234568',
        hederaPrivateKey: '302e020100300506032b657004220420fakekeyabcdef1234567890abcdef1234567890abcdef1234567890abcdef'
      },
      {
        id: 'investor_001',
        email: 'investor@agrosense.com',
        name: 'Marie Investisseur',
        role: 'investor',
        password: await bcrypt.hash('password123', SALT_ROUNDS),
        phone: '+33 6 98 76 54 32',
        location: 'Paris, France',
        balance: 150000,
        hederaAccountId: '0.0.1234569',
        hederaPrivateKey: '302e020100300506032b657004220420fakekey1234567890abcdef1234567890abcdef1234567890abcdef1234'
      }
    ];
    await User.insertMany(users);
    console.info('✅ Demo users created with Hedera accounts');
  }
}

async function register(req, res) {
  try {
    await ensureDemoUsers();
    const { email, password, name, role = 'farmer', phone, location } = req.body;
    
    if (!email || !password || !name || !role) {
      return res.status(400).json({ success: false, error: 'Tous les champs sont requis' });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(400).json({ success: false, error: 'Cet email est déjà utilisé' });
    }

    // Création du compte Hedera
    console.log(`Création d'un compte Hedera pour ${email}...`);
    let hederaAccount;
    try {
      hederaAccount = await hederaService.createAccount();
      console.log('Compte Hedera créé:', hederaAccount.accountId);
    } catch (hederaError) {
      console.error('Erreur lors de la création du compte Hedera:', hederaError);
      return res.status(500).json({ 
        success: false, 
        error: 'Erreur lors de la création du compte blockchain' 
      });
    }

    const hashed = await bcrypt.hash(password, SALT_ROUNDS);
    const newUser = new User({
      id: `user_${randomUUID()}`,
      email,
      password: hashed,
      name,
      role,
      phone,
      location,
      balance: role === 'investor' ? 100000 : 0,
      hederaAccountId: hederaAccount.accountId,
      hederaPublicKey: hederaAccount.publicKey,
      hederaPrivateKey: hederaAccount.privateKey
    });

    await newUser.save();

    const token = generateToken(newUser);
    const userObj = newUser.toObject();
    
    // Ne pas envoyer la clé privée au frontend
    delete userObj.password;
    delete userObj.hederaPrivateKey;
    
    res.status(201).json({ 
      success: true, 
      user: userObj, 
      token,
      message: 'Compte créé avec succès avec un portefeuille blockchain'
    });
  } catch (err) {
    console.error('auth.register', err);
    res.status(500).json({ success: false, error: err.message });
  }
}

async function login(req, res) {
  try {
    await ensureDemoUsers();
    const { email, password, role } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({ success: false, error: 'Email et mot de passe requis' });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ success: false, error: 'Email ou mot de passe incorrect' });
    }

    if (role && user.role !== role) {
      return res.status(401).json({ success: false, error: 'Rôle incorrect' });
    }

    const ok = await bcrypt.compare(password, user.password);
    if (!ok) {
      return res.status(401).json({ success: false, error: 'Email ou mot de passe incorrect' });
    }

    const token = generateToken(user);
    const userObj = user.toObject();
    
    // Ne pas envoyer les données sensibles
    delete userObj.password;
    delete userObj.hederaPrivateKey;
    
    res.json({ 
      success: true, 
      user: userObj, 
      token 
    });
  } catch (err) {
    console.error('auth.login', err);
    res.status(500).json({ success: false, error: err.message });
  }
}

// Fonction pour récupérer le wallet Hedera d'un utilisateur
async function getHederaWallet(req, res) {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, error: 'Utilisateur non trouvé' });
    }

    res.json({
      success: true,
      wallet: {
        accountId: user.hederaAccountId,
        publicKey: user.hederaPublicKey
      }
    });
  } catch (err) {
    console.error('auth.getHederaWallet', err);
    res.status(500).json({ success: false, error: err.message });
  }
}

// Fonction pour récupérer les investissements d'un utilisateur
async function getUserInvestments(req, res) {
  try {
    console.log("req.params: ", req.params);
    const { id } = req.params;
    const userId = id;
    
    console.log(`📊 Récupération des investissements pour l'utilisateur: ${userId}`);
    
    // Vérifier si l'utilisateur existe
    const user = await User.findOne({ id: userId });
    if (!user) {
      return res.status(404).json({ 
        success: false, 
        error: `Utilisateur avec l'ID ${userId} non trouvé` 
      });
    }

    // Récupérer les investissements de l'utilisateur
    const investments = await Investment.find({ investorId: userId })
      .populate('projectId', 'title farmerName cropType location status progressPercentage imageUrls tokenSymbol estimatedROI harvestDate')
      .sort({ date: -1 });

    console.log(`✅ ${investments.length} investissements trouvés pour ${user.name}`);

    // Formater la réponse
    const formattedInvestments = investments.map(inv => ({
      id: inv._id,
      project: {
        id: inv.projectId.id,
        title: inv.projectId.title,
        farmerName: inv.projectId.farmerName,
        cropType: inv.projectId.cropType,
        location: inv.projectId.location,
        status: inv.projectId.status,
        progressPercentage: inv.projectId.progressPercentage,
        imageUrls: inv.projectId.imageUrls,
        tokenSymbol: inv.projectId.tokenSymbol,
        estimatedROI: inv.projectId.estimatedROI,
        harvestDate: inv.projectId.harvestDate
      },
      investment: {
        amount: inv.amount,
        tokensPurchased: inv.tokensPurchased,
        tokenId: inv.tokenId,
        date: inv.date,
        transaction: inv.transaction
      },
      returns: {
        estimatedROI: inv.projectId.estimatedROI,
        potentialReturns: Math.round(inv.amount * (inv.projectId.estimatedROI / 100)),
        status: getInvestmentStatus(inv.projectId.status)
      }
    }));

    // Calculer les statistiques
    const totalInvested = investments.reduce((sum, inv) => sum + inv.amount, 0);
    const activeInvestments = investments.filter(inv => 
      ['funding', 'active'].includes(inv.projectId.status)
    );
    const completedInvestments = investments.filter(inv => 
      ['completed', 'harvested'].includes(inv.projectId.status)
    );

    res.json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        role: user.role,
        email: user.email
      },
      investments: formattedInvestments,
      summary: {
        totalInvested,
        totalTokens: investments.reduce((sum, inv) => sum + inv.tokensPurchased, 0),
        totalProjects: new Set(investments.map(inv => inv.projectId.id)).size,
        activeInvestments: activeInvestments.length,
        completedInvestments: completedInvestments.length,
        estimatedTotalReturns: Math.round(
          activeInvestments.reduce((sum, inv) => sum + (inv.amount * (inv.projectId.estimatedROI / 100)), 0)
        )
      }
    });

  } catch (err) {
    console.error('❌ Erreur lors de la récupération des investissements:', err);
    res.status(500).json({ 
      success: false, 
      error: 'Erreur lors de la récupération des investissements' 
    });
  }
}

// Fonction utilitaire pour mapper les statuts
function getInvestmentStatus(projectStatus) {
  const statusMap = {
    'funding': 'En financement',
    'active': 'En cours',
    'harvested': 'Récolté',
    'completed': 'Terminé',
    'cancelled': 'Annulé'
  };
  return statusMap[projectStatus] || projectStatus;
}

// EXPORT CORRECT - toutes les fonctions doivent être exportées
module.exports = {
  register,
  login, 
  getHederaWallet,
  getUserInvestments
};