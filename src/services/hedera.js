const {
  Client,
  PrivateKey,
  TokenCreateTransaction,
  TokenType,
  TokenSupplyType,
  TokenAssociateTransaction,
  TransferTransaction,
  AccountBalanceQuery,
  Hbar,
  TransactionRecordQuery,
  AccountCreateTransaction, // IMPORT MANQUANT AJOUTÉ
  AccountId // IMPORT MANQUANT AJOUTÉ
} = require('@hashgraph/sdk');
const axios = require('axios');
const logger = require('../utils/logger');

const OPERATOR_ID = process.env.OPERATOR_ID;
const OPERATOR_KEY = process.env.OPERATOR_KEY;
const MIRROR_NODE_BASE = process.env.MIRROR_NODE_BASE || 'https://testnet.mirror-node.hedera.com/api/v1';

if (!OPERATOR_ID || !OPERATOR_KEY) {
  console.error('Missing OPERATOR_ID or OPERATOR_KEY in environment variables.');
  console.error('Utilisation de comptes de test pour le développement...');
  // Ne pas arrêter le processus pour permettre le développement
}

// Configuration du client Hedera
let client;
try {
  client = Client.forTestnet();
  if (OPERATOR_ID && OPERATOR_KEY) {
    client.setOperator(OPERATOR_ID, OPERATOR_KEY);
    console.log(`✅ Opérateur Hedera configuré: ${OPERATOR_ID}`);
  } else {
    console.warn('⚠️  OPERATOR_ID ou OPERATOR_KEY manquants - utilisation du mode test');
  }
} catch (error) {
  console.error('❌ Erreur configuration client Hedera:', error);
  console.warn('⚠️  Mode test activé - les opérations Hedera seront simulées');
}

module.exports = {
  async createToken({ tokenName, tokenSymbol, initialSupply = 0, decimals = 0, maxSupply = null, infiniteSupply = false }) {
    try {
      if (!OPERATOR_ID || !OPERATOR_KEY) {
        throw new Error('OPERATOR_ID et OPERATOR_KEY requis pour créer des tokens');
      }

      const tx = new TokenCreateTransaction()
        .setTokenName(tokenName)
        .setTokenSymbol(tokenSymbol)
        .setTreasuryAccountId(OPERATOR_ID)
        .setInitialSupply(initialSupply)
        .setDecimals(decimals)
        .setTokenType(TokenType.FungibleCommon)
        .setSupplyType(infiniteSupply ? TokenSupplyType.Infinite : TokenSupplyType.Finite);

      if (!infiniteSupply) {
        tx.setMaxSupply(maxSupply && maxSupply >= initialSupply ? maxSupply : initialSupply);
      }

      await tx.freezeWith(client);

      const signed = await tx.sign(PrivateKey.fromString(OPERATOR_KEY));
      const submitTx = await signed.execute(client);
      const receipt = await submitTx.getReceipt(client);
      const tokenId = receipt.tokenId.toString();

      logger.info(`Token created: ${tokenId}`);
      return {
        tokenId,
        transactionId: submitTx.transactionId.toString(),
        explorerUrl: `https://hashscan.io/testnet/token/${tokenId}`
      };
    } catch (err) {
      logger.error('createToken error', err);
      throw err;
    }
  },

  async associateToken(accountId, tokenId) {
    try {
      if (!OPERATOR_ID || !OPERATOR_KEY) {
        throw new Error('OPERATOR_ID et OPERATOR_KEY requis pour associer des tokens');
      }

      const tx = new TokenAssociateTransaction()
        .setAccountId(accountId)
        .setTokenIds([tokenId])
        .freezeWith(client);

      if (accountId === OPERATOR_ID) {
        const signed = await tx.sign(PrivateKey.fromString(OPERATOR_KEY));
        const submit = await signed.execute(client);
        const receipt = await submit.getReceipt(client);
        return {
          status: receipt.status.toString(),
          transactionId: submit.transactionId.toString(),
          explorerUrl: `https://hashscan.io/testnet/transaction/${submit.transactionId.toString().split('@')[0]}`
        };
      } else {
        const txBytes = tx.toBytes();
        return { unsignedTransaction: Buffer.from(txBytes).toString('base64'), note: 'Client must sign and submit' };
      }
    } catch (err) {
      logger.error('associateToken error', err);
      throw err;
    }
  },

  async createAccount() {
    try {
      // Vérifier que les credentials Hedera sont configurés
      if (!OPERATOR_ID || !OPERATOR_KEY) {
        console.log('⚠️  Mode test - Génération de compte test');
        const testAccountId = `0.0.${Math.floor(1000000 + Math.random() * 9000000)}`;
        const testPrivateKey = PrivateKey.generate().toString();
        const testPublicKey = PrivateKey.fromString(testPrivateKey).publicKey.toString();
        
        return {
          accountId: testAccountId,
          privateKey: testPrivateKey,
          publicKey: testPublicKey,
          note: 'Compte test (OPERATOR_ID/OPERATOR_KEY manquants)'
        };
      }

      console.log('🔄 Création d\'un nouveau compte Hedera...');
      
      // Génération d'une nouvelle paire de clés
      const privateKey = PrivateKey.generate();
      const publicKey = privateKey.publicKey;

      console.log('   📝 Génération des clés...');
      
      // Création du compte
      const transaction = new AccountCreateTransaction()
        .setKey(publicKey)
        .setInitialBalance(Hbar.fromTinybars(1000)); // Petit solde initial

      console.log('   📤 Envoi de la transaction...');
      
      // Exécution de la transaction
      const txResponse = await transaction.execute(client);
      const receipt = await txResponse.getReceipt(client);
      const accountId = receipt.accountId.toString();

      console.log(`   ✅ Compte créé: ${accountId}`);

      return {
        accountId,
        privateKey: privateKey.toString(),
        publicKey: publicKey.toString()
      };
    } catch (error) {
      console.error('❌ Erreur création compte Hedera:', error.message);
      
      // Fallback: générer un compte test
      console.log('🔄 Fallback: génération de compte test...');
      const testAccountId = `0.0.${Math.floor(1000000 + Math.random() * 9000000)}`;
      const testPrivateKey = PrivateKey.generate().toString();
      const testPublicKey = PrivateKey.fromString(testPrivateKey).publicKey.toString();
      
      return {
        accountId: testAccountId,
        privateKey: testPrivateKey,
        publicKey: testPublicKey,
        note: 'Compte test (erreur création réelle)'
      };
    }
  },

  async transferToken(tokenId, toAccountId, amount) {
    try {
      if (!OPERATOR_ID || !OPERATOR_KEY) {
        console.log('⚠️  Mode test - Transfert simulé');
        return {
          status: 'SUCCESS',
          transactionId: `0.0.${Date.now()}`,
          explorerUrl: '#',
          note: 'Transfert simulé (OPERATOR_ID/OPERATOR_KEY manquants)'
        };
      }

      const tx = new TransferTransaction()
        .addTokenTransfer(tokenId, OPERATOR_ID, -amount)
        .addTokenTransfer(tokenId, toAccountId, amount)
        .freezeWith(client);

      const signed = await tx.sign(PrivateKey.fromString(OPERATOR_KEY));
      const submit = await signed.execute(client);
      const receipt = await submit.getReceipt(client);
      return {
        status: receipt.status.toString(),
        transactionId: submit.transactionId.toString(),
        explorerUrl: `https://hashscan.io/testnet/transaction/${submit.transactionId.toString().split('@')[0]}`
      };
    } catch (err) {
      logger.error('transferToken error', err);
      throw err;
    }
  },

  async distributeRevenue(tokenId, totalRevenue, investorShares) {
    try {
      if (!OPERATOR_ID || !OPERATOR_KEY) {
        console.log('⚠️  Mode test - Distribution de revenus simulée');
        const distributions = Object.entries(investorShares).map(([investorId, share]) => ({
          investorId,
          share,
          amount: (totalRevenue * share) / 100.0,
          transactionId: `0.0.${Date.now()}_${investorId}`,
          explorerUrl: '#',
          note: 'Distribution simulée'
        }));
        return { tokenId, totalRevenue, distributions };
      }

      const distributions = [];
      for (const [investorId, share] of Object.entries(investorShares)) {
        const amount = (totalRevenue * share) / 100.0;
        const tx = new TransferTransaction()
          .addHbarTransfer(OPERATOR_ID, Hbar.fromTinybars(-Math.round(amount * 100000000)))
          .addHbarTransfer(investorId, Hbar.fromTinybars(Math.round(amount * 100000000)))
          .freezeWith(client);

        const signed = await tx.sign(PrivateKey.fromString(OPERATOR_KEY));
        const submit = await signed.execute(client);
        const receipt = await submit.getReceipt(client);
        const txId = submit.transactionId.toString();
        distributions.push({
          investorId,
          share,
          amount,
          transactionId: txId,
          explorerUrl: `https://hashscan.io/testnet/transaction/${txId.split('@')[0]}`
        });
      }
      return { tokenId, totalRevenue, distributions };
    } catch (err) {
      logger.error('distributeRevenue error', err);
      throw err;
    }
  },

  async getAccountBalance(accountId) {
    try {
      if (!OPERATOR_ID || !OPERATOR_KEY) {
        console.log('⚠️  Mode test - Balance simulée');
        return {
          accountId,
          hbar: '100',
          tokens: {},
          note: 'Balance simulée'
        };
      }

      const balanceQuery = new AccountBalanceQuery().setAccountId(accountId);
      const balance = await balanceQuery.execute(client);
      return {
        accountId,
        hbar: balance.hbars.toString(),
        tokens: balance.tokens ? Object.fromEntries(Object.entries(balance.tokens)) : {}
      };
    } catch (err) {
      try {
        const resp = await axios.get(`${MIRROR_NODE_BASE}/accounts/${accountId}`);
        if (resp.status === 200) {
          const data = resp.data;
          const hbarBalance = (data.balance || 0) / 100000000;
          return { accountId, hbar: hbarBalance };
        }
      } catch (mirrorErr) {
        logger.error('Mirror fallback error', mirrorErr);
      }
      logger.error('getAccountBalance error', err);
      throw err;
    }
  },

  async getAccountTokens(accountId) {
    try {
      if (!OPERATOR_ID || !OPERATOR_KEY) {
        console.log('⚠️  Mode test - Tokens simulés');
        return [];
      }

      const resp = await axios.get(`${MIRROR_NODE_BASE}/accounts/${accountId}/tokens?limit=50`);
      if (resp.status === 200) return resp.data.tokens || [];
      return [];
    } catch (err) {
      logger.error('getAccountTokens error', err);
      throw err;
    }
  },

  async getTransaction(transactionId) {
    try {
      if (!OPERATOR_ID || !OPERATOR_KEY) {
        console.log('⚠️  Mode test - Transaction simulée');
        return {
          transaction_id: transactionId,
          result: 'SUCCESS',
          note: 'Transaction simulée'
        };
      }

      const resp = await axios.get(`${MIRROR_NODE_BASE}/transactions/${transactionId}`);
      if (resp.status === 200) return resp.data;
      return null;
    } catch (err) {
      logger.error('getTransaction error', err);
      throw err;
    }
  }
};