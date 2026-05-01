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
    plantingDate: z.string().refine(
        (date) => !isNaN(Date.parse(date)), 
        { message: "Invalid date format" }
    ),
    plotSize: z.number().positive("Plot size must be greater than zero")
});

const updateFarmerSchema = z.object({
    firstName: z.string().min(2).optional(),
    lastName: z.string().min(2).optional(),
    phoneNumber: z.string().min(8).optional(),
    village: z.string().min(1).optional(),
    district: z.string().min(1).optional()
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

// 1. Register a new farmer (SECURED)
router.post('/register', requireAuth, async (req: AuthRequest, res: Response): Promise<any> => {
    try {
        const validation = registerFarmerSchema.safeParse(req.body);
        if (!validation.success) {
            return res.status(400).json({ errors: validation.error.format() });
        }

        const data = validation.data;
        const normalizedPhone = normalizePhoneNumber(data.phoneNumber);
        const organizationId = req.user!.organizationId; // TYPESCRIPT FIX: ! added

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
                organizationId
            }
        });

        return res.status(201).json({ message: "Farmer registered successfully", data: newFarmer });
    } catch (error) {
        console.error("[Farmer Registration Error]:", error);
        return res.status(500).json({ error: "Internal server error while registering farmer." });
    }
});

// 2. Log a crop for a specific farmer (SECURED)
router.post('/:farmerId/crops', requireAuth, async (req: AuthRequest, res: Response): Promise<any> => {
    try {
        const { farmerId } = req.params;
        const organizationId = req.user!.organizationId; // TYPESCRIPT FIX: ! added
        
        const validation = cropLogSchema.safeParse(req.body);
        if (!validation.success) {
            return res.status(400).json({ errors: validation.error.format() });
        }

        const data = validation.data;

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

// 3. Get all farmers for YOUR NGO (SECURED)
router.get('/', requireAuth, async (req: AuthRequest, res: Response): Promise<any> => {
    try {
        const organizationId = req.user!.organizationId; // TYPESCRIPT FIX: ! added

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

// 4. Get a SINGLE farmer by their ID (SECURED)
router.get('/:id', requireAuth, async (req: AuthRequest, res: Response): Promise<any> => {
    try {
        const { id } = req.params;
        const organizationId = req.user!.organizationId; // TYPESCRIPT FIX: ! added

        const farmer = await prisma.farmer.findFirst({
            where: { 
                id: id,
                organizationId: organizationId 
            },
            include: { crops: true } 
        });

        if (!farmer) {
            return res.status(404).json({ error: "Farmer not found or access denied." });
        }

        return res.status(200).json({ data: farmer });
    } catch (error) {
        console.error("[Fetch Single Farmer Error]:", error);
        return res.status(500).json({ error: "Internal server error." });
    }
});

// 5. Update a farmer's details (SECURED)
router.put('/:id', requireAuth, async (req: AuthRequest, res: Response): Promise<any> => {
    try {
        const { id } = req.params;
        const organizationId = req.user!.organizationId; // TYPESCRIPT FIX: ! added

        const validation = updateFarmerSchema.safeParse(req.body);
        if (!validation.success) {
            return res.status(400).json({ errors: validation.error.format() });
        }

        let dataToUpdate = validation.data;

        if (dataToUpdate.phoneNumber) {
            dataToUpdate.phoneNumber = normalizePhoneNumber(dataToUpdate.phoneNumber);
            
            const existing = await prisma.farmer.findUnique({
                where: { phoneNumber: dataToUpdate.phoneNumber }
            });
            if (existing && existing.id !== id) {
                return res.status(400).json({ error: "This phone number is already registered to another farmer." });
            }
        }

        const farmer = await prisma.farmer.findFirst({
            where: { id: id, organizationId: organizationId }
        });

        if (!farmer) {
            return res.status(404).json({ error: "Farmer not found or access denied." });
        }

        const updatedFarmer = await prisma.farmer.update({
            where: { id: id },
            data: dataToUpdate
        });

        return res.status(200).json({ message: "Farmer updated successfully", data: updatedFarmer });
    } catch (error) {
        console.error("[Update Farmer Error]:", error);
        return res.status(500).json({ error: "Internal server error." });
    }
});

export default router;