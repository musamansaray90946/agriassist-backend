import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { sendSMS } from '../services/sms.service';

const router = Router();

// POST /api/sms/broadcast
router.post('/broadcast', async (req: Request, res: Response): Promise<any> => {
    try {
        const { organizationId, message } = req.body;

        if (!organizationId || !message) {
            return res.status(400).json({ error: "Organization ID and message are required." });
        }

        // 1. Fetch all farmers belonging to this NGO
        const farmers = await prisma.farmer.findMany({
            where: { organizationId }
        });

        if (farmers.length === 0) {
            return res.status(404).json({ error: "No farmers found for this organization." });
        }

        let successCount = 0;
        let failCount = 0;

        // 2. Loop through farmers and send SMS
        // We use a safe try/catch inside the loop so one bad phone number doesn't crash the whole broadcast!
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