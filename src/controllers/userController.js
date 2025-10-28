const User = require('../models/User');
const Investment = require('../models/Investment');

const userController = {
    async getUserInvestments(req, res) {
        try {
            const { userId } = req.params;

            console.log(`📊 Récupération des investissements pour l'utilisateur: ${userId}`);

            const user = await User.findOne({ id: userId });
            if (!user) {
                return res.status(404).json({
                    success: false,
                    error: `Utilisateur avec l'ID ${userId} non trouvé`
                });
            }

            const investments = await Investment.find({ investorId: userId })
                .populate('projectId', 'title farmerName cropType location status progressPercentage imageUrls tokenSymbol estimatedROI harvestDate')
                .sort({ date: -1 });

            console.log(`✅ ${investments.length} investissements trouvés pour ${user.name}`);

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
                    status: this.getInvestmentStatus(inv.projectId.status)
                }
            }));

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
    },

    getInvestmentStatus(projectStatus) {
        const statusMap = {
            'funding': 'En financement',
            'active': 'En cours',
            'harvested': 'Récolté',
            'completed': 'Terminé',
            'cancelled': 'Annulé'
        };
        return statusMap[projectStatus] || projectStatus;
    }
};

module.exports = userController;