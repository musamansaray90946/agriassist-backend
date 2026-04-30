import { Router, Response } from 'express';
import { prisma } from '../lib/prisma';
import { z } from 'zod';
import { requireAuth, AuthRequest } from '../middleware/auth.middleware';

const router = Router();

// --- Validation Schemas ---
const registerFarmerSchema = z.object({
    firstName: z.string().min(2, "First name is too short"),
    lastName: z.string().min(2, "Last name is too short"),
    phoneNumber: z.string().min(8, "Phone number is invalid"),
    village: z.string().min(1, "Village is required"),
    district: z.string().min(1, "District is required")
});

const cropLogSchema = z.object({
    cropType: z.string().min(2, "Crop type is required"),
    plantingDate: z.string(), 
    plotSize: z.number().positive("Plot size must be greater than zero")
});

// --- Helpers ---
const normalizePhoneNumber = (phone: string): string => {
    let cleaned = phone.replace(/\s+/g, '');
    if (cleaned.startsWith('0')) {
        cleaned = '+232' + cleaned.substring(1);
    } else if (!cleaned.startsWith('+')) {
        cleaned = '+' + cleaned;
    }
    return cleaned;
};

// --- Routes ---

// 1. Register a new farmer (SECURED with requireAuth)
router.post('/register', requireAuth, async (req: AuthRequest, res: Response): Promise<any> => {
    try {
        const validation = registerFarmerSchema.safeParse(req.body);
        if (!validation.success) {
            return res.status(400).json({ errors: validation.error.format() });
        }

        const data = validation.data;
        const normalizedPhone = normalizePhoneNumber(data.phoneNumber);

        // SECRET WEAPON: Get the NGO ID directly from the logged-in user's token!
        const organizationId = req.user.organizationId;

        const existingFarmer = await prisma.farmer.findUnique({
            where: { phoneNumber: normalizedPhone }
        });

        if (existingFarmer) {
            return res.status(400).json({ error: "A farmer with this phone number already exists." });
        }

        const newFarmer = await prisma.farmer.create({
            data: {
                ...data,
                phoneNumber: normalizedPhone,
                organizationId // Automatically assigns them to the logged-in Admin's NGO
            }
        });

        return res.status(201).json({ message: "Farmer registered successfully", data: newFarmer });
    } catch (error) {
        console.error("[Farmer Registration Error]:", error);
        return res.status(500).json({ error: "Internal server error while registering farmer." });
    }
});

// 2. Log a crop for a specific farmer (SECURED with requireAuth)
router.post('/:farmerId/crops', requireAuth, async (req: AuthRequest, res: Response): Promise<any> => {
    try {
        const { farmerId } = req.params;
        const organizationId = req.user.organizationId;
        
        const validation = cropLogSchema.safeParse(req.body);
        if (!validation.success) {
            return res.status(400).json({ errors: validation.error.format() });
        }

        const data = validation.data;

        // SECURITY CHECK: Does this farmer exist AND do they belong to THIS Admin's NGO?
        const farmer = await prisma.farmer.findFirst({
            where: { 
                id: farmerId,
                organizationId: organizationId 
            }
        });

        if (!farmer) {
            return res.status(404).json({ error: "Farmer not found or you do not have permission to edit them." });
        }

        const newCrop = await prisma.cropLog.create({
            data: {
                farmerId,
                cropType: data.cropType,
                plantingDate: new Date(data.plantingDate),
                plotSize: data.plotSize
            }
        });

        return res.status(201).json({ message: "Crop logged successfully", data: newCrop });
    } catch (error) {
        console.error("[Crop Logging Error]:", error);
        return res.status(500).json({ error: "Internal server error while logging crop." });
    }
});

// 3. Get all farmers for YOUR NGO (SECURED with requireAuth)
router.get('/', requireAuth, async (req: AuthRequest, res: Response): Promise<any> => {
    try {
        // No need for a query parameter! We know who they are asking for based on the token.
        const organizationId = req.user.organizationId;

        const farmers = await prisma.farmer.findMany({
            where: { organizationId: organizationId },
            include: { crops: true } 
        });

        return res.status(200).json({ data: farmers });
    } catch (error) {
        console.error("[Fetch Farmers Error]:", error);
        return res.status(500).json({ error: "Internal server error fetching farmers." });
    }
});

export default router;