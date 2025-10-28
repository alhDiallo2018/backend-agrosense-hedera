const {
    Client,
    PrivateKey,
    TokenAssociateTransaction
} = require('@hashgraph/sdk');

const OPERATOR_ID = process.env.OPERATOR_ID;
const OPERATOR_KEY = process.env.OPERATOR_KEY;

class TokenAssociationService {
    constructor() {
        this.client = Client.forTestnet();
        if (OPERATOR_ID && OPERATOR_KEY) {
            this.client.setOperator(OPERATOR_ID, OPERATOR_KEY);
        }
    }

    // Pour les comptes créés par notre opérateur (nous avons la clé privée)
    async associateTokenWithOperator(accountId, accountPrivateKey, tokenId) {
        try {
            console.log(`🔗 Tentative d'association pour ${accountId} avec token ${tokenId}...`);

            const tx = new TokenAssociateTransaction()
                .setAccountId(accountId)
                .setTokenIds([tokenId])
                .freezeWith(this.client);

            // Signer avec la clé privée du compte
            const signedTx = await tx.sign(PrivateKey.fromString(accountPrivateKey));
            const submitTx = await signedTx.execute(this.client);
            const receipt = await submitTx.getReceipt(this.client);

            console.log(`✅ Association réussie pour ${accountId}`);
            return {
                status: receipt.status.toString(),
                transactionId: submitTx.transactionId.toString(),
                success: true
            };
        } catch (error) {
            // Gérer spécifiquement l'erreur "token déjà associé"
            if (error.message.includes('TOKEN_ALREADY_ASSOCIATED_TO_ACCOUNT')) {
                console.log(`ℹ️  Token ${tokenId} déjà associé au compte ${accountId} (ce n'est pas une erreur)`);
                return {
                    status: 'TOKEN_ALREADY_ASSOCIATED_TO_ACCOUNT',
                    success: true, // Ce n'est pas une erreur bloquante
                    message: 'Le token est déjà associé au compte'
                };
            }
            
            // Gérer d'autres erreurs spécifiques
            if (error.message.includes('ACCOUNT_DELETED')) {
                console.error(`❌ Compte ${accountId} supprimé`);
                throw new Error(`Le compte ${accountId} a été supprimé sur Hedera`);
            }
            
            if (error.message.includes('INVALID_ACCOUNT_ID')) {
                console.error(`❌ Compte ${accountId} invalide`);
                throw new Error(`Le compte ${accountId} n'existe pas sur Hedera`);
            }
            
            console.error(`❌ Erreur d'association pour ${accountId}:`, error.message);
            throw error;
        }
    }

    // Vérifier si un token est déjà associé à un compte (via mirror node)
    async isTokenAssociated(accountId, tokenId) {
        try {
            const hederaService = require('./hedera');
            const accountTokens = await hederaService.getAccountTokens(accountId);
            const isAssociated = accountTokens.some(token => token.token_id === tokenId);
            
            console.log(`🔍 Vérification association: compte ${accountId} avec token ${tokenId} -> ${isAssociated ? 'ASSOCIÉ' : 'NON ASSOCIÉ'}`);
            return isAssociated;
        } catch (error) {
            console.error(`❌ Erreur lors de la vérification d'association:`, error.message);
            // En cas d'erreur, on suppose que le token n'est pas associé pour être sûr
            return false;
        }
    }

    // Méthode intelligente qui vérifie d'abord puis associe si nécessaire
    async ensureTokenAssociation(accountId, accountPrivateKey, tokenId) {
        try {
            console.log(`🔄 Vérification/Gestion de l'association pour ${accountId}...`);
            
            // Vérifier d'abord si le token est déjà associé
            const isAlreadyAssociated = await this.isTokenAssociated(accountId, tokenId);
            
            if (isAlreadyAssociated) {
                console.log(`✅ Token ${tokenId} déjà associé au compte ${accountId}`);
                return {
                    status: 'ALREADY_ASSOCIATED',
                    success: true,
                    message: 'Le token était déjà associé au compte'
                };
            } else {
                console.log(`🔄 Token non associé, procédure d'association pour ${accountId}...`);
                const result = await this.associateTokenWithOperator(accountId, accountPrivateKey, tokenId);
                
                // Attendre un peu que l'association soit propagée
                if (result.success) {
                    console.log(`⏳ Attente de la propagation de l'association...`);
                    await new Promise(resolve => setTimeout(resolve, 3000));
                }
                
                return result;
            }
        } catch (error) {
            console.error(`❌ Erreur lors de la gestion de l'association:`, error.message);
            throw error;
        }
    }

    // Pour les comptes externes (retourne la transaction à signer)
    async createAssociationTransaction(accountId, tokenId) {
        try {
            console.log(`📝 Création de transaction d'association pour ${accountId}...`);
            
            const tx = new TokenAssociateTransaction()
                .setAccountId(accountId)
                .setTokenIds([tokenId])
                .freezeWith(this.client);

            const txBytes = tx.toBytes();
            
            console.log(`✅ Transaction d'association créée pour ${accountId}`);
            return {
                unsignedTransaction: Buffer.from(txBytes).toString('base64'),
                transactionId: tx.transactionId.toString(),
                note: 'Cette transaction doit être signée avec la clé privée du compte'
            };
        } catch (error) {
            console.error('❌ Erreur création transaction association:', error.message);
            throw error;
        }
    }

    // Méthode pour associer plusieurs tokens en une seule transaction
    async associateMultipleTokens(accountId, accountPrivateKey, tokenIds) {
        try {
            console.log(`🔗 Association de ${tokenIds.length} tokens pour ${accountId}...`);
            
            const tx = new TokenAssociateTransaction()
                .setAccountId(accountId)
                .setTokenIds(tokenIds)
                .freezeWith(this.client);

            // Signer avec la clé privée du compte
            const signedTx = await tx.sign(PrivateKey.fromString(accountPrivateKey));
            const submitTx = await signedTx.execute(this.client);
            const receipt = await submitTx.getReceipt(this.client);

            console.log(`✅ Association multiple réussie pour ${accountId}`);
            return {
                status: receipt.status.toString(),
                transactionId: submitTx.transactionId.toString(),
                success: true,
                tokens: tokenIds
            };
        } catch (error) {
            // Gérer l'erreur "déjà associé" pour les associations multiples
            if (error.message.includes('TOKEN_ALREADY_ASSOCIATED_TO_ACCOUNT')) {
                console.log(`ℹ️  Un ou plusieurs tokens déjà associés au compte ${accountId}`);
                
                // Essayer d'associer les tokens un par un
                const results = [];
                for (const tokenId of tokenIds) {
                    try {
                        const result = await this.associateTokenWithOperator(accountId, accountPrivateKey, tokenId);
                        results.push({ tokenId, ...result });
                    } catch (individualError) {
                        results.push({ 
                            tokenId, 
                            success: false, 
                            error: individualError.message 
                        });
                    }
                }
                
                return {
                    status: 'PARTIAL_SUCCESS',
                    success: true,
                    individualResults: results
                };
            }
            
            console.error(`❌ Erreur association multiple pour ${accountId}:`, error.message);
            throw error;
        }
    }
}

module.exports = new TokenAssociationService();