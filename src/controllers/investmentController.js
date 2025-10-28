const hedera = require('../services/hedera');
const Project = require('../models/Project');
const Investment = require('../models/Investment');
const User = require('../models/User'); // IMPORT AJOUTÉ
const mongoose = require('mongoose');
const tokenAssociationService = require('../services/tokenAssociationService');


module.exports = {
  async listRecentInvestments(req, res) {
    try {
      const investments = await Investment.find()
        .sort({ date: -1 })
        .limit(50)
        .populate('projectId', 'title farmerName');
      
      res.json(investments);
    } catch (err) {
      res.status(500).json({ success: false, error: 'Erreur lors de la récupération des investissements' });
    }
  },

  async getInvestment(req, res) {
    try {
      const investment = await Investment.findById(req.params.id)
        .populate('projectId');
      
      if (!investment) {
        return res.status(404).json({ success: false, error: 'Investissement non trouvé' });
      }
      
      res.json({ success: true, item: investment });
    } catch (err) {
      res.status(500).json({ success: false, error: 'Erreur lors de la récupération de l\'investissement' });
    }
  },

  async investInProject(req, res, next) {
    try {
      const { id } = req.params;
      const { investorId, amount } = req.body;
      
      console.log('📥 Données reçues:', { projectId: id, investorId, amount });
      
      if (!investorId || !amount) {
        return res.status(400).json({ success: false, error: 'InvestorId ou montant manquant' });
      }

      // 1. RECHERCHE DE L'INVESTISSEUR
      const investor = await User.findOne({ id: investorId });
      if (!investor) {
        return res.status(404).json({ 
          success: false, 
          error: `Investisseur avec l'ID ${investorId} non trouvé` 
        });
      }

      if (!investor.hederaAccountId || !investor.hederaPrivateKey) {
        return res.status(400).json({ 
          success: false, 
          error: `L'investisseur ${investorId} n'a pas de compte Hedera configuré correctement` 
        });
      }

      console.log('👤 Investisseur trouvé:', {
        id: investor.id,
        name: investor.name,
        hederaAccountId: investor.hederaAccountId
      });

      // 2. RECHERCHE DU PROJET
      const project = await Project.findOne({ id: id });
      if (!project) {
        return res.status(404).json({ 
          success: false, 
          error: `Projet avec l'ID ${id} non trouvé` 
        });
      }

      console.log('🌾 Projet trouvé:', {
        id: project.id,
        title: project.title,
        tokenId: project.tokenId,
        availableTokens: project.availableTokens,
        tokenPrice: project.tokenPrice
      });

      // 3. VÉRIFICATIONS
      if (project.status !== 'funding') {
        return res.status(400).json({ 
          success: false, 
          error: `Le projet n'est pas en phase de financement. Statut actuel: ${project.status}` 
        });
      }

      const tokensToBuy = Math.floor(amount / project.tokenPrice);
      console.log('💰 Calcul des tokens:', {
        amount,
        tokenPrice: project.tokenPrice,
        tokensToBuy
      });

      if (tokensToBuy <= 0) {
        return res.status(400).json({ 
          success: false, 
          error: `Montant trop petit. Minimum: ${project.tokenPrice} FCFA pour 1 token` 
        });
      }
      
      if (tokensToBuy > project.availableTokens) {
        return res.status(400).json({ 
          success: false, 
          error: `Pas assez de tokens disponibles. Demande: ${tokensToBuy}, Disponibles: ${project.availableTokens}` 
        });
      }

      // 4. ASSOCIATION DU TOKEN (AVEC LA CLÉ PRIVÉE DE L'INVESTISSEUR)
      console.log('🔗 Association du token au compte...');
      let associationResult;
      try {
        associationResult = await tokenAssociationService.associateTokenWithOperator(
          investor.hederaAccountId,
          investor.hederaPrivateKey,
          project.tokenId
        );
        console.log('✅ Association réussie:', associationResult);
        
        // Attendre que l'association soit propagée
        await new Promise(resolve => setTimeout(resolve, 3000));
      } catch (assocError) {
        console.error('❌ Erreur association token:', assocError.message);
        
        // Vérifier si le token est déjà associé en consultant le mirror node
        try {
          const accountTokens = await hedera.getAccountTokens(investor.hederaAccountId);
          const isAssociated = accountTokens.some(token => token.token_id === project.tokenId);
          
          if (isAssociated) {
            console.log('ℹ️  Token déjà associé au compte (vérifié via mirror node)');
            associationResult = { status: 'ALREADY_ASSOCIATED' };
          } else {
            return res.status(500).json({ 
              success: false, 
              error: `Erreur lors de l'association du token: ${assocError.message}. Le compte doit être associé au token avant de pouvoir investir.` 
            });
          }
        } catch (mirrorError) {
          return res.status(500).json({ 
            success: false, 
            error: `Erreur lors de l'association du token: ${assocError.message}. Impossible de vérifier l'état de l'association.` 
          });
        }
      }

      // 5. TRANSFERT HEDERA
      console.log('🔄 Début du transfert Hedera...');
      console.log('   Token ID:', project.tokenId);
      console.log('   Vers compte:', investor.hederaAccountId);
      console.log('   Montant tokens:', tokensToBuy);

      let transfer;
      try {
        transfer = await hedera.transferToken(
          project.tokenId, 
          investor.hederaAccountId,
          tokensToBuy
        );
        console.log('✅ Transfert Hedera réussi:', transfer);
      } catch (transferError) {
        console.error('❌ Erreur transfert:', transferError.message);
        
        // Si l'erreur est encore TOKEN_NOT_ASSOCIATED, essayer une deuxième fois après un délai
        if (transferError.message.includes('TOKEN_NOT_ASSOCIATED_TO_ACCOUNT')) {
          console.log('🔄 Deuxième tentative après délai...');
          await new Promise(resolve => setTimeout(resolve, 5000));
          
          transfer = await hedera.transferToken(
            project.tokenId, 
            investor.hederaAccountId,
            tokensToBuy
          );
          console.log('✅ Transfert Hedera réussi (2ème tentative):', transfer);
        } else {
          throw transferError;
        }
      }

      // 6. CRÉATION DE L'INVESTISSEMENT
      const investment = new Investment({
        projectId: project._id,
        tokenId: project.tokenId,
        investorId: investor.id,
        hederaInvestorId: investor.hederaAccountId,
        amount,
        tokensPurchased: tokensToBuy,
        transaction: transfer,
        association: associationResult,
        date: new Date()
      });

      await investment.save();
      console.log('💾 Investissement sauvegardé en base');

      // 7. MISE À JOUR DU PROJET
      project.availableTokens -= tokensToBuy;
      project.currentInvestment = (project.currentInvestment || 0) + amount;
      
      project.progressPercentage = Math.round((project.currentInvestment / project.totalInvestmentNeeded) * 100);
      
      if (project.availableTokens === 0) {
        project.status = 'funded';
        console.log('🎉 Projet entièrement financé !');
      }
      
      await project.save();
      console.log('📈 Projet mis à jour en base');

      res.json({ 
        success: true, 
        investment: {
          id: investment._id,
          investorId: investment.investorId,
          amount: investment.amount,
          tokensPurchased: investment.tokensPurchased,
          transaction: investment.transaction,
          date: investment.date
        },
        project: {
          id: project.id,
          title: project.title,
          availableTokens: project.availableTokens,
          currentInvestment: project.currentInvestment,
          progressPercentage: project.progressPercentage,
          status: project.status
        },
        message: `Investissement réussi! Vous avez acheté ${tokensToBuy} tokens.`
      });
    } catch (err) {
      console.error('❌ Erreur lors de l\'investissement:', err);
      
      let errorMessage = err.message;
      if (err.message.includes('TOKEN_NOT_ASSOCIATED_TO_ACCOUNT')) {
        errorMessage = 'Le compte n\'est pas associé au token. L\'association a échoué.';
      } else if (err.message.includes('INSUFFICIENT_TOKEN_BALANCE')) {
        errorMessage = 'Fonds insuffisants pour cet investissement.';
      }
      
      res.status(500).json({ 
        success: false, 
        error: errorMessage 
      });
    }
  },

  async distributeRevenue(req, res, next) {
    try {
      const { tokenId, totalRevenue, investorShares } = req.body;
      
      if (!tokenId || !totalRevenue || !investorShares) {
        return res.status(400).json({ success: false, error: 'tokenId, totalRevenue et investorShares requis' });
      }

      // Convertir les IDs utilisateurs en comptes Hedera
      const hederaInvestorShares = {};
      
      for (const [userId, share] of Object.entries(investorShares)) {
        const user = await User.findOne({ id: userId });
        if (user && user.hederaAccountId) {
          hederaInvestorShares[user.hederaAccountId] = share;
        } else {
          console.warn(`Utilisateur ${userId} non trouvé ou sans compte Hedera`);
        }
      }

      const result = await hedera.distributeRevenue(tokenId, Number(totalRevenue), hederaInvestorShares);
      
      // Enregistrer les distributions dans MongoDB
      const distributions = result.distributions || [];
      const distributionRecords = distributions.map(d => new Investment({
        type: 'distribution',
        tokenId: d.tokenId,
        investorId: Object.keys(investorShares).find(userId => {
          const user = User.findOne({ id: userId });
          return user && user.hederaAccountId === d.investorId;
        }),
        hederaInvestorId: d.investorId,
        amount: d.amount,
        transaction: d.transaction,
        date: new Date()
      }));

      await Investment.insertMany(distributionRecords);

      res.json({ success: true, result });
    } catch (err) {
      next(err);
    }
  }
};