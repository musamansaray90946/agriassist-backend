import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { z } from 'zod';

const router = Router();

// --- Validation Schemas ---
const registerFarmerSchema = z.object({
    firstName: z.string().min(2, "First name is too short"),
    lastName: z.string().min(2, "Last name is too short"),
    phoneNumber: z.string().min(8, "Phone number is invalid"),
    village: z.string().min(1, "Village is required"),
    district: z.string().min(1, "District is required"),
    organizationId: z.string().uuid("Invalid Organization ID")
});

const cropLogSchema = z.object({
    cropType: z.string().min(2, "Crop type is required"),
    plantingDate: z.string(), // format: "YYYY-MM-DD"
    plotSize: z.number().positive("Plot size must be greater than zero")
});

// --- Helpers ---
// Cleans up messy local phone numbers and ensures it has the country code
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

// 1. Register a new farmer
router.post('/register', async (req: Request, res: Response): Promise<any> => {
    try {
        const validation = registerFarmerSchema.safeParse(req.body);
        if (!validation.success) {
            return res.status(400).json({ errors: validation.error.format() });
        }

        const data = validation.data;
        const normalizedPhone = normalizePhoneNumber(data.phoneNumber);

        const existingFarmer = await prisma.farmer.findUnique({
            where: { phoneNumber: normalizedPhone }
        });

        if (existingFarmer) {
            return res.status(400).json({ error: "A farmer with this phone number already exists." });
        }

        const newFarmer = await prisma.farmer.create({
            data: {
                ...data,
                phoneNumber: normalizedPhone
            }
        });

        return res.status(201).json({ message: "Farmer registered successfully", data: newFarmer });
    } catch (error) {
        console.error("[Farmer Registration Error]:", error);
        return res.status(500).json({ error: "Internal server error while registering farmer." });
    }
});

// 2. Log a crop for a specific farmer
router.post('/:farmerId/crops', async (req: Request, res: Response): Promise<any> => {
    try {
        const { farmerId } = req.params;
        
        const validation = cropLogSchema.safeParse(req.body);
        if (!validation.success) {
            return res.status(400).json({ errors: validation.error.format() });
        }

        const data = validation.data;

        // Verify the farmer actually exists before adding a crop
        const farmer = await prisma.farmer.findUnique({
            where: { id: farmerId }
        });

        if (!farmer) {
            return res.status(404).json({ error: "Farmer not found in the system." });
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

// 3. Get all farmers for a specific NGO/Organization
router.get('/', async (req: Request, res: Response): Promise<any> => {
    try {
        const { organizationId } = req.query;
        
        if (!organizationId) {
            return res.status(400).json({ error: "Organization ID is required in the query parameters." });
        }

        const farmers = await prisma.farmer.findMany({
            where: { organizationId: String(organizationId) },
            include: { crops: true } // Magic Prisma feature: pulls their crop history too!
        });

        return res.status(200).json({ data: farmers });
    } catch (error) {
        console.error("[Fetch Farmers Error]:", error);
        return res.status(500).json({ error: "Internal server error fetching farmers." });
    }
});

export default router;