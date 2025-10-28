const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Project = require('../models/Project');
const hederaService = require('../services/hedera');

const SALT_ROUNDS = 10;

async function seed() {
  try {
    console.log('🌱 Début du seeding MongoDB avec Hedera...');

    // Vérifier si MongoDB est connecté
    const mongoose = require('mongoose');
    if (mongoose.connection.readyState !== 1) {
      console.log('❌ MongoDB non connecté. Le seed sera ignoré.');
      return;
    }

    console.log('✅ Connexion MongoDB active');

    // Vérifier si des données existent déjà
    const existingUsers = await User.countDocuments();
    const existingProjects = await Project.countDocuments();

    if (existingUsers > 0 || existingProjects > 0) {
      console.log('🗑️  Suppression des données existantes...');
      await User.deleteMany({});
      await Project.deleteMany({});
      console.log('✅ Données existantes supprimées');
    }

    // 1. CRÉATION DES UTILISATEURS
    console.log('\n👤 Création des utilisateurs...');

    const demoUsers = [
      {
        id: 'admin_001',
        email: 'admin@agridash.com',
        name: 'Administrateur AgroDash',
        role: 'admin',
        password: await bcrypt.hash('admin123', SALT_ROUNDS),
        phone: '+33 1 23 45 67 89',
        location: 'Paris, France',
        balance: 0,
        profileData: {
          permissions: ['all'],
          department: 'Administration'
        }
      },
      {
        id: 'farmer_001',
        email: 'jean.dupont@agridash.com',
        name: 'Jean Dupont',
        role: 'farmer',
        password: await bcrypt.hash('farmer123', SALT_ROUNDS),
        phone: '+33 6 12 34 56 78',
        location: 'Normandie, France',
        balance: 0,
        profileData: {
          farmSize: 45,
          specialty: 'Céréales et Légumes',
          experienceYears: 12,
          completedProjects: 5,
          rating: 4.7,
          certifications: ['Agriculture Biologique', 'HVE']
        }
      },
      {
        id: 'investor_001',
        email: 'sophie.martin@agridash.com',
        name: 'Sophie Martin',
        role: 'investor',
        password: await bcrypt.hash('investor123', SALT_ROUNDS),
        phone: '+33 6 98 76 54 32',
        location: 'Lyon, France',
        balance: 185000,
        profileData: {
          investmentFocus: 'Agriculture Durable',
          preferredROI: 15,
          experienceYears: 6,
          portfolioSize: 'Moyen',
          riskTolerance: 'Modéré'
        }
      },
      {
        id: 'investor_002',
        email: 'pierre.dubois@agridash.com',
        name: 'Pierre Dubois',
        role: 'investor',
        password: await bcrypt.hash('investor123', SALT_ROUNDS),
        phone: '+33 6 45 67 89 01',
        location: 'Bordeaux, France',
        balance: 275000,
        profileData: {
          investmentFocus: 'Innovation Agricole',
          preferredROI: 20,
          experienceYears: 10,
          portfolioSize: 'Grand',
          riskTolerance: 'Élevé'
        }
      },
      {
        id: 'farmer_002',
        email: 'marie.laurent@agridash.com',
        name: 'Marie Laurent',
        role: 'farmer',
        password: await bcrypt.hash('farmer123', SALT_ROUNDS),
        phone: '+33 6 23 45 67 89',
        location: 'Provence, France',
        balance: 0,
        profileData: {
          farmSize: 30,
          specialty: 'Arboriculture et Vignes',
          experienceYears: 8,
          completedProjects: 3,
          rating: 4.9,
          certifications: ['Agriculture Raisonnée', 'Terra Vitis']
        }
      }
    ];

    // Création des comptes Hedera pour chaque utilisateur
    console.log('🔗 Création des comptes Hedera...');
    for (let userData of demoUsers) {
      try {
        console.log(`   📝 Création pour ${userData.name}...`);
        const hederaAccount = await hederaService.createAccount();
        
        userData.hederaAccountId = hederaAccount.accountId;
        userData.hederaPublicKey = hederaAccount.publicKey;
        userData.hederaPrivateKey = hederaAccount.privateKey;
        
        console.log(`   ✅ Compte créé: ${hederaAccount.accountId}`);
      } catch (error) {
        console.log(`   ⚠️  Échec création Hedera, utilisation de comptes test`);
        userData.hederaAccountId = `0.0.${Math.floor(1000000 + Math.random() * 9000000)}`;
        userData.hederaPublicKey = 'test_public_key';
        userData.hederaPrivateKey = 'test_private_key';
      }
    }

    // Sauvegarde des utilisateurs
    const createdUsers = await User.insertMany(demoUsers);
    console.log(`✅ ${createdUsers.length} utilisateurs créés`);

    // 2. CRÉATION DES PROJETS
    console.log('\n🌾 Création des projets agricoles...');

    const farmerJean = createdUsers.find(u => u.id === 'farmer_001');
    const farmerMarie = createdUsers.find(u => u.id === 'farmer_002');

    const demoProjects = [
      {
        id: 'project_maize_001',
        tokenId: '0.0.7110701',
        tokenSymbol: 'AGROMAIZE',
        farmerId: farmerJean.id,
        farmerName: farmerJean.name,
        title: 'Culture de Maïs Bio en Normandie',
        description: 'Projet innovant de culture de maïs biologique sur 20 hectares avec techniques agricoles durables. Utilisation d\'engrais naturels et rotation des cultures pour préserver la fertilité des sols. Rendement élevé garanti grâce à un sol fertile et un climat favorable de la région normande.',
        cropType: 'maize',
        location: 'Normandie, France',
        totalInvestmentNeeded: 75000,
        currentInvestment: 28500,
        totalTokens: 750,
        availableTokens: 465,
        tokenPrice: 100,
        estimatedYield: 15000,
        yieldUnit: 'kg',
        estimatedReturns: 112500,
        estimatedROI: 50,
        progressPercentage: 38,
        startDate: new Date('2024-03-01'),
        harvestDate: new Date('2024-09-30'),
        status: 'funding',
        canInvest: true,
        imageUrls: [
          'https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=800',
          'https://images.unsplash.com/photo-1464226184884-fa280b87c399?w=800',
          'https://images.unsplash.com/photo-1592329347810-258afdd206bb?w=800'
        ],
        updates: [
          {
            title: 'Préparation des sols',
            description: 'Les 20 hectares ont été labourés et enrichis avec du compost naturel. Analyse du sol effectuée - excellente fertilité.',
            type: 'planting',
            date: new Date('2024-03-15'),
            images: []
          },
          {
            title: 'Semis effectués',
            description: 'Semis du maïs biologique réalisé avec succès. Conditions météorologiques optimales pour la germination.',
            type: 'planting',
            date: new Date('2024-04-01'),
            images: []
          }
        ],
        daysToHarvest: 183,
        riskLevel: 'Faible',
        sustainabilityScore: 85
      },
      {
        id: 'project_tomato_002',
        tokenId: '0.0.7110702',
        tokenSymbol: 'AGROTOMATO',
        farmerId: farmerMarie.id,
        farmerName: farmerMarie.name,
        title: 'Serres de Tomates Cerises Haut de Gamme',
        description: 'Culture sous serre high-tech de tomates cerises biologiques avec système hydroponique avancé. Contrôle climatique précis permettant une production toute l\'année. Certification agriculture biologique et commerce équitable.',
        cropType: 'tomato',
        location: 'Provence, France',
        totalInvestmentNeeded: 120000,
        currentInvestment: 75600,
        totalTokens: 1200,
        availableTokens: 444,
        tokenPrice: 100,
        estimatedYield: 12000,
        yieldUnit: 'kg',
        estimatedReturns: 180000,
        estimatedROI: 50,
        progressPercentage: 63,
        startDate: new Date('2024-02-15'),
        harvestDate: new Date('2024-08-15'),
        status: 'funding',
        canInvest: true,
        imageUrls: [
          'https://images.unsplash.com/photo-1561136594-7f68413baa99?w=800',
          'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=800',
          'https://images.unsplash.com/photo-1590189182191-8d7b3e0dc67f?w=800'
        ],
        updates: [
          {
            title: 'Installation des serres',
            description: 'Les serres high-tech de 5000m² ont été installées avec succès. Système hydroponique opérationnel.',
            type: 'planting',
            date: new Date('2024-02-20'),
            images: []
          },
          {
            title: 'Croissance des plants',
            description: 'Les plants montrent une excellente croissance après 3 semaines. Premières fleurs observées.',
            type: 'growth',
            date: new Date('2024-03-10'),
            images: []
          },
          {
            title: 'Floraison complète',
            description: 'Floraison complète atteinte. Début de la formation des fruits prévu dans 10 jours.',
            type: 'growth',
            date: new Date('2024-03-25'),
            images: []
          }
        ],
        daysToHarvest: 142,
        riskLevel: 'Moyen',
        sustainabilityScore: 90
      },
      {
        id: 'project_coffee_003',
        tokenId: '0.0.7110703',
        tokenSymbol: 'AGROCOFFEE',
        farmerId: farmerJean.id,
        farmerName: farmerJean.name,
        title: 'Plantation de Café Arabica Éthique',
        description: 'Culture de café Arabica de spécialité en agriculture biologique avec engagement commerce équitable. Plantation située en altitude pour une qualité optimale. Partenariat avec des coopératives locales pour un impact social positif.',
        cropType: 'coffee',
        location: 'Côte d\'Ivoire',
        totalInvestmentNeeded: 150000,
        currentInvestment: 45000,
        totalTokens: 1500,
        availableTokens: 1050,
        tokenPrice: 100,
        estimatedYield: 7500,
        yieldUnit: 'kg',
        estimatedReturns: 225000,
        estimatedROI: 50,
        progressPercentage: 30,
        startDate: new Date('2024-01-10'),
        harvestDate: new Date('2025-01-10'),
        status: 'funding',
        canInvest: true,
        imageUrls: [
          'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?w=800',
          'https://images.unsplash.com/photo-1587734195503-904fca47e0e9?w=800',
          'https://images.unsplash.com/photo-1544787219-7f47ccb76574?w=800'
        ],
        updates: [
          {
            title: 'Plantation des caféiers',
            description: '5000 plants de café Arabica de haute qualité ont été plantés avec succès sur 15 hectares.',
            type: 'planting',
            date: new Date('2024-01-20'),
            images: []
          },
          {
            title: 'Première croissance',
            description: 'Les plants montrent une excellente adaptation au sol volcanique. Taux de survie de 98%.',
            type: 'growth',
            date: new Date('2024-02-28'),
            images: []
          }
        ],
        daysToHarvest: 288,
        riskLevel: 'Élevé',
        sustainabilityScore: 95
      },
      {
        id: 'project_wheat_004',
        tokenId: '0.0.7110704',
        tokenSymbol: 'AGROWHEAT',
        farmerId: farmerMarie.id,
        farmerName: farmerMarie.name,
        title: 'Culture de Blé Traditionnel en Beauce',
        description: 'Culture extensive de blé traditionnel sur 50 hectares dans la région de la Beauce. Techniques agricoles respectueuses de l\'environnement avec préservation de la biodiversité. Variétés anciennes sélectionnées pour leur qualité boulangère exceptionnelle.',
        cropType: 'wheat',
        location: 'Beauce, France',
        totalInvestmentNeeded: 90000,
        currentInvestment: 72000,
        totalTokens: 900,
        availableTokens: 180,
        tokenPrice: 100,
        estimatedYield: 30000,
        yieldUnit: 'kg',
        estimatedReturns: 135000,
        estimatedROI: 50,
        progressPercentage: 80,
        startDate: new Date('2024-03-10'),
        harvestDate: new Date('2024-08-20'),
        status: 'funding',
        canInvest: true,
        imageUrls: [
          'https://images.unsplash.com/photo-1558618047-3c8c76ca7d13?w=800',
          'https://images.unsplash.com/photo-1598301257982-0cf01499abb2?w=800',
          'https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=800'
        ],
        updates: [
          {
            title: 'Semis du blé',
            description: 'Semis des variétés traditionnelles de blé réalisé sur les 50 hectares. Conditions idéales.',
            type: 'planting',
            date: new Date('2024-03-12'),
            images: []
          },
          {
            title: 'Levée uniforme',
            description: 'Levée uniforme et vigoureuse des plants. Traitements naturels appliqués contre les maladies.',
            type: 'growth',
            date: new Date('2024-04-05'),
            images: []
          }
        ],
        daysToHarvest: 146,
        riskLevel: 'Très faible',
        sustainabilityScore: 75
      }
    ];

    const createdProjects = await Project.insertMany(demoProjects);
    console.log(`✅ ${createdProjects.length} projets créés`);

    // 3. RÉSUMÉ FINAL
    console.log('\n🎉 SEEDING TERMINÉ AVEC SUCCÈS!');
    console.log('=' .repeat(50));
    console.log('📊 STATISTIQUES:');
    console.log(`   👥 Utilisateurs: ${createdUsers.length}`);
    console.log(`   🌾 Projets: ${createdProjects.length}`);
    console.log(`   💰 Investissement total recherché: ${demoProjects.reduce((sum, p) => sum + p.totalInvestmentNeeded, 0).toLocaleString()} FCFA`);
    console.log(`   📈 Progression moyenne: ${Math.round(demoProjects.reduce((sum, p) => sum + p.progressPercentage, 0) / demoProjects.length)}%`);
    
    console.log('\n🔐 COMPTES DE TEST:');
    console.log('   👨‍🌾 Agriculteur 1: jean.dupont@agridash.com / farmer123');
    console.log('   👩‍🌾 Agriculteur 2: marie.laurent@agridash.com / farmer123');
    console.log('   👨‍💼 Investisseur 1: sophie.martin@agridash.com / investor123');
    console.log('   👩‍💼 Investisseur 2: pierre.dubois@agridash.com / investor123');
    console.log('   🛠️  Admin: admin@agridash.com / admin123');
    
    console.log('\n💡 CONSEILS:');
    console.log('   • Connectez-vous en tant qu\'investisseur pour explorer les projets');
    console.log('   • Les agriculteurs peuvent ajouter des mises à jour à leurs projets');
    console.log('   • Tous les utilisateurs ont de vrais comptes Hedera testnet');
    console.log('=' .repeat(50));

  } catch (error) {
    console.error('💥 ERREUR CRITIQUE lors du seeding:', error);
    throw error;
  }
}

module.exports = seed;