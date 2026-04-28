import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';

const router = Router();

// POST - Create a new Organization (NGO)
router.post('/', async (req: Request, res: Response): Promise<any> => {
    try {
        const { name, type } = req.body;

        if (!name) {
            return res.status(400).json({ error: "Organization name is required." });
        }

        const newOrg = await prisma.organization.create({
            data: {
                name,
                type: type || 'NGO'
            }
        });

        return res.status(201).json({ 
            message: "Organization created successfully", 
            data: newOrg 
        });
    } catch (error) {
        console.error("Error creating organization:", error);
        return res.status(500).json({ error: "Internal server error" });
    }
});

// GET - List all Organizations with farmers and users
router.get('/', async (req: Request, res: Response): Promise<any> => {
    try {
        const orgs = await prisma.organization.findMany({
            include: { 
                farmers: true,
                users: true
            },
            orderBy: { createdAt: 'desc' }
        });

        return res.status(200).json({ 
            count: orgs.length,
            data: orgs 
        });
    } catch (error) {
        console.error("Error fetching organizations:", error);
        return res.status(500).json({ error: "Internal server error" });
    }
});

// GET - Get one Organization by ID with farmers
router.get('/:id', async (req: Request, res: Response): Promise<any> => {
    try {
        const { id } = req.params;

        const org = await prisma.organization.findUnique({
            where: { id },
            include: { 
                farmers: { 
                    include: { crops: true } 
                },
                users: true
            }
        });

        if (!org) {
            return res.status(404).json({ error: "Organization not found." });
        }

        return res.status(200).json({ data: org });
    } catch (error) {
        console.error("Error fetching organization:", error);
        return res.status(500).json({ error: "Internal server error" });
    }
});

export default router;