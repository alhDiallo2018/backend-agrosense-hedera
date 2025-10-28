require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const bodyParser = require('body-parser');
const routes = require('./routes');
const logger = require('./utils/logger');
const path = require('path');
const connectDb = require('./config/db');
const seed = require('./seed/seed');

const app = express();
const PORT = process.env.PORT || 3000;

// ✅ Dossier d'upload — à définir avant usage
const uploadDir = process.env.UPLOAD_DIR || 'src/uploads';

// ✅ Middlewares de sécurité et logging
app.use(helmet());
app.use(cors({
  origin: '*', // ⚠️ à restreindre en production
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'X-Requested-With',
    'x-auth-token',
    'x-api-key'
  ],
  optionsSuccessStatus: 200
}));
app.use(morgan('combined', { stream: logger.stream }));

// ✅ Gestion des corps de requête
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(bodyParser.json({ limit: '5mb' }));
app.use(bodyParser.urlencoded({ extended: true }));

// ✅ Servir les fichiers uploadés
app.use('/uploads', express.static(path.join(process.cwd(), uploadDir)));

// ✅ Route de santé
app.get('/health', (req, res) => {
  res.json({
    ok: true,
    env: process.env.NODE_ENV || 'dev',
    uploadsPath: path.join(process.cwd(), uploadDir),
    timestamp: new Date().toISOString()
  });
});

// ✅ Routes principales de l'API
app.use('/api', routes);

// ✅ Gestion globale des erreurs
app.use((err, req, res, next) => {
  logger.error(err);
  const status = err.status || 500;
  res.status(status).json({
    success: false,
    error: err.message || 'Internal server error'
  });
});

// ✅ Fonction de démarrage asynchrone
async function startServer() {
  try {
    console.log('🔗 Connexion à la base de données...');
    
    // Attendre la connexion à MongoDB
    await connectDb();
    console.log('✅ MongoDB connecté avec succès');

    // Exécuter le seed APRÈS la connexion si demandé
    if (process.env.RUN_SEED === 'true') {
      console.log('🌱 Exécution du seed...');
      try {
        await seed();
        console.log('✅ Seed terminé avec succès');
      } catch (seedError) {
        console.error('❌ Erreur lors du seed:', seedError);
        // Ne pas arrêter le serveur en cas d'erreur de seed
      }
    } else {
      console.log('ℹ️  Seed non exécuté (RUN_SEED != true)');
    }

    // Démarrer le serveur
    app.listen(PORT, '0.0.0.0', () => {
      logger.info(`🚀 AgroDash backend démarré sur le port ${PORT}`);
      console.log(`✅ Backend opérationnel sur http://localhost:${PORT}`);
      console.log(`🔍 Health check: http://localhost:${PORT}/health`);
      
      if (process.env.RUN_SEED === 'true') {
        console.log('\n📋 Comptes de test créés:');
        console.log('   👨‍🌾 Agriculteur 1: jean.dupont@agridash.com / farmer123');
        console.log('   👩‍🌾 Agriculteur 2: marie.laurent@agridash.com / farmer123');
        console.log('   👨‍💼 Investisseur 1: sophie.martin@agridash.com / investor123');
        console.log('   👩‍💼 Investisseur 2: pierre.dubois@agridash.com / investor123');
        console.log('   🛠️  Admin: admin@agridash.com / admin123');
      }
    });

  } catch (error) {
    console.error('❌ Erreur critique lors du démarrage:', error);
    process.exit(1);
  }
}

// Gestion propre de la fermeture
process.on('SIGINT', async () => {
  console.log('\n🛑 Arrêt du serveur...');
  const mongoose = require('mongoose');
  await mongoose.connection.close();
  console.log('✅ Connexion MongoDB fermée');
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\n🛑 Arrêt du serveur (SIGTERM)...');
  const mongoose = require('mongoose');
  await mongoose.connection.close();
  console.log('✅ Connexion MongoDB fermée');
  process.exit(0);
});

// Démarrer l'application
startServer();