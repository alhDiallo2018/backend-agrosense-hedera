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

// ✅ Fonction de health check automatique
function startHealthCheck() {
  const healthCheckUrl = process.env.HEALTH_CHECK_URL || `http://localhost:${PORT}/health`;
  const interval = 3 * 60 * 1000; // 3 minutes en millisecondes

  console.log(`🩺 Health check configuré toutes les 3 minutes sur: ${healthCheckUrl}`);

  const performHealthCheck = async () => {
    try {
      const fetch = (await import('node-fetch')).default;
      
      const response = await fetch(healthCheckUrl, {
        method: 'GET',
        headers: {
          'User-Agent': 'AgroDash-Health-Check/1.0'
        },
        timeout: 10000 // 10 secondes timeout
      });

      const data = await response.json();
      
      if (response.ok && data.ok) {
        console.log(`✅ Health check réussi - ${new Date().toISOString()}`);
      } else {
        console.warn(`⚠️ Health check warning: ${JSON.stringify(data)}`);
      }
    } catch (error) {
      console.error(`❌ Health check échoué: ${error.message}`);
      
      // Tentative de relance si en production
      if (process.env.NODE_ENV === 'production') {
        console.log('🔄 Tentative de relance du health check...');
      }
    }
  };

  // Démarrer immédiatement puis toutes les 3 minutes
  performHealthCheck();
  const healthCheckInterval = setInterval(performHealthCheck, interval);

  // Nettoyer l'intervalle à l'arrêt du serveur
  process.on('SIGINT', () => {
    clearInterval(healthCheckInterval);
    console.log('🩺 Health check arrêté');
  });

  process.on('SIGTERM', () => {
    clearInterval(healthCheckInterval);
    console.log('🩺 Health check arrêté');
  });

  return healthCheckInterval;
}

// ✅ Fonction de ping externe (optionnel - pour les services comme UptimeRobot)
function startExternalPing() {
  const externalPingUrl = process.env.EXTERNAL_PING_URL;
  
  if (!externalPingUrl) {
    console.log('ℹ️  Aucune URL de ping externe configurée');
    return;
  }

  const interval = 5 * 60 * 1000; // 5 minutes

  const performExternalPing = async () => {
    try {
      const fetch = (await import('node-fetch')).default;
      
      await fetch(externalPingUrl, {
        method: 'GET',
        timeout: 15000
      });
      
      console.log(`🌐 Ping externe envoyé - ${new Date().toISOString()}`);
    } catch (error) {
      console.warn(`⚠️ Ping externe échoué: ${error.message}`);
    }
  };

  performExternalPing();
  const externalPingInterval = setInterval(performExternalPing, interval);

  // Nettoyage
  process.on('SIGINT', () => clearInterval(externalPingInterval));
  process.on('SIGTERM', () => clearInterval(externalPingInterval));

  return externalPingInterval;
}

// ✅ Fonction de monitoring de la mémoire
function startMemoryMonitoring() {
  const interval = 2 * 60 * 1000; // 2 minutes

  const checkMemory = () => {
    const used = process.memoryUsage();
    const memoryUsage = {
      rss: `${Math.round(used.rss / 1024 / 1024)} MB`,
      heapTotal: `${Math.round(used.heapTotal / 1024 / 1024)} MB`,
      heapUsed: `${Math.round(used.heapUsed / 1024 / 1024)} MB`,
      external: `${Math.round(used.external / 1024 / 1024)} MB`
    };

    console.log('🧠 Usage mémoire:', memoryUsage);

    // Alerte si utilisation mémoire trop élevée
    if (used.heapUsed > 500 * 1024 * 1024) { // 500MB
      console.warn('🚨 Alerte: Utilisation mémoire élevée!');
    }
  };
  

  checkMemory();
  const memoryInterval = setInterval(checkMemory, interval);

  // Nettoyage
  process.on('SIGINT', () => clearInterval(memoryInterval));
  process.on('SIGTERM', () => clearInterval(memoryInterval));

  return memoryInterval;
}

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
    const server = app.listen(PORT, '0.0.0.0', () => {
      logger.info(`🚀 AgroDash backend démarré sur le port ${PORT}`);
      console.log(`✅ Backend opérationnel sur http://localhost:${PORT}`);
      console.log(`🔍 Health check: http://localhost:${PORT}/health`);
      
      // Démarrer les services de monitoring
      startHealthCheck();
      startExternalPing();
      startMemoryMonitoring();
      
      console.log('📊 Monitoring activé:');
      console.log('   🩺 Health check: toutes les 3 minutes');
      console.log('   🌐 Ping externe: toutes les 5 minutes');
      console.log('   🧠 Monitoring mémoire: toutes les 2 minutes');

      if (process.env.RUN_SEED === 'true') {
        console.log('\n📋 Comptes de test créés:');
        console.log('   👨‍🌾 Agriculteur 1: jean.dupont@agridash.com / farmer123');
        console.log('   👩‍🌾 Agriculteur 2: marie.laurent@agridash.com / farmer123');
        console.log('   👨‍💼 Investisseur 1: sophie.martin@agridash.com / investor123');
        console.log('   👩‍💼 Investisseur 2: pierre.dubois@agridash.com / investor123');
        console.log('   🛠️  Admin: admin@agridash.com / admin123');
      }
    });

    // Gestion des erreurs du serveur
    server.on('error', (error) => {
      console.error('❌ Erreur du serveur:', error);
      process.exit(1);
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