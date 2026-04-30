import { Router, Response } from 'express';
import { prisma } from '../lib/prisma';
import { sendSMS } from '../services/sms.service';
import { requireAuth, AuthRequest } from '../middleware/auth.middleware';
import { z } from 'zod';

const router = Router();

// Max 160 characters to save money on SMS segmentation!
const broadcastSchema = z.object({
    message: z.string().min(1).max(160, "SMS messages must be under 160 characters")
});

// POST /api/sms/broadcast (SECURED WITH requireAuth)
router.post('/broadcast', requireAuth, async (req: AuthRequest, res: Response): Promise<any> => {
    try {
        // SECURITY: Extract organizationId from the JWT Token, not the body!
        const organizationId = req.user?.organizationId;
        if (!organizationId) {
            return res.status(403).json({ error: "Unauthorized access." });
        }

        const validation = broadcastSchema.safeParse(req.body);
        if (!validation.success) {
            return res.status(400).json({ errors: validation.error.format() });
        }

        const { message } = validation.data;

        const farmers = await prisma.farmer.findMany({
            where: { organizationId }
        });

        if (farmers.length === 0) {
            return res.status(404).json({ error: "No farmers found for this organization." });
        }

        let successCount = 0;
        let failCount = 0;

        for (const farmer of farmers) {
            try {
                await sendSMS(farmer.phoneNumber, message);
                successCount++;
            } catch (err) {
                failCount++;
            }
        }

        return res.status(200).json({
            message: "Broadcast complete",
            totalFarmers: farmers.length,
            successCount,
            failCount
        });

    } catch (error) {
        console.error("[Broadcast Route Error]:", error);
        return res.status(500).json({ error: "Internal server error during broadcast." });
    }
});

export default router;