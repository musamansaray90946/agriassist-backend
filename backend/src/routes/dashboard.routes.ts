import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth, AuthRequest } from '../middleware/auth.middleware';

const router = Router();

router.get('/stats', requireAuth, async (req: Request, res: Response): Promise<void> => {
    try {
        const organizationId = (req as AuthRequest).user?.organizationId;

        const totalFarmers = await prisma.farmer.count({
            where: { organizationId }
        });

        const cropGroup = await prisma.cropLog.groupBy({
            by: ['cropType'],
            where: { farmer: { organizationId } },
            _count: { cropType: true }
        });

        const cropDistribution: Record<string, number> = {};
        cropGroup.forEach(group => {
            cropDistribution[group.cropType] = group._count.cropType;
        });

        const acreageAgg = await prisma.cropLog.aggregate({
            where: { farmer: { organizationId } },
            _sum: { plotSize: true }
        });

        const totalAcreage = acreageAgg._sum.plotSize ?? 0;

        const recentFarmers = await prisma.farmer.findMany({
            where: { organizationId },
            orderBy: { createdAt: 'desc' },
            take: 5,
            select: {
                id: true,
                firstName: true,
                lastName: true,
                village: true,
                createdAt: true
            }
        });

        res.status(200).json({
            data: {
                totalFarmers,
                totalCropsLogged: cropGroup.reduce((acc, curr) => acc + curr._count.cropType, 0),
                totalAcreage,
                cropDistribution,
                recentFarmers
            }
        });
    } catch (error) {
        console.error('[Dashboard Stats Error]:', error);
        res.status(500).json({ error: 'Internal server error fetching dashboard stats.' });
    }
});

export default router;