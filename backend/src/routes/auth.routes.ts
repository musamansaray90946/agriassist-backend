import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { requireAuth, AuthRequest } from '../middleware/auth.middleware';

const router = Router();

// FAIL-FAST SECURITY CHECK
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
    throw new Error('FATAL: JWT_SECRET must be set in .env');
}

// --- Validation Schemas ---
const registerAdminSchema = z.object({
    email: z.string().email("Invalid email address"),
    password: z.string().min(6, "Password must be at least 6 characters"),
    organizationId: z.string().uuid("Invalid Organization ID")
});

const loginSchema = z.object({
    email: z.string().email("Invalid email address"),
    password: z.string().min(1, "Password is required")
});

// --- Routes ---

// 1. Register a new NGO Admin
router.post('/register', async (req: Request, res: Response): Promise<any> => {
    try {
        const validation = registerAdminSchema.safeParse(req.body);
        if (!validation.success) {
            return res.status(400).json({ errors: validation.error.format() });
        }

        const { email, password, organizationId } = validation.data;

        const existingUser = await prisma.user.findUnique({ where: { email } });
        if (existingUser) {
            return res.status(400).json({ error: "User with this email already exists." });
        }

        const salt = await bcrypt.genSalt(10);
        const passwordHash = await bcrypt.hash(password, salt);

        const newUser = await prisma.user.create({
            data: {
                email,
                passwordHash,
                organizationId,
                role: 'NGO_ADMIN'
            }
        });

        return res.status(201).json({ message: "Admin registered successfully", userId: newUser.id });
    } catch (error) {
        console.error("[Auth Register Error]:", error);
        return res.status(500).json({ error: "Internal server error" });
    }
});

// 2. Login & Generate JWT Ticket
router.post('/login', async (req: Request, res: Response): Promise<any> => {
    try {
        const validation = loginSchema.safeParse(req.body);
        if (!validation.success) {
            return res.status(400).json({ errors: validation.error.format() });
        }

        const { email, password } = validation.data;

        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) {
            return res.status(401).json({ error: "Invalid email or password." });
        }

        const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
        if (!isPasswordValid) {
            return res.status(401).json({ error: "Invalid email or password." });
        }

        // Generate the digital passport
        const token = jwt.sign(
            { userId: user.id, organizationId: user.organizationId, role: user.role },
            JWT_SECRET,
            { expiresIn: '7d' } 
        );

        return res.status(200).json({
            message: "Login successful",
            token,
            user: { 
                id: user.id, 
                email: user.email, 
                role: user.role, 
                organizationId: user.organizationId 
            }
        });

    } catch (error) {
        console.error("[Auth Login Error]:", error);
        return res.status(500).json({ error: "Internal server error" });
    }
});

// 3. Get My Profile (Protected Route - Requires Token)
router.get('/me', requireAuth, async (req: AuthRequest, res: Response): Promise<any> => {
    try {
        // req.user exists because the requireAuth middleware successfully decoded the token
        const userId = req.user?.userId;

        const user = await prisma.user.findUnique({
            where: { id: userId },
            // Security: We only select safe fields. Never send the passwordHash back to the frontend!
            select: { 
                id: true, 
                email: true, 
                role: true, 
                organizationId: true 
            } 
        });

        if (!user) {
            return res.status(404).json({ error: "User not found." });
        }

        return res.status(200).json({ data: user });
    } catch (error) {
        console.error("[Auth Profile Error]:", error);
        return res.status(500).json({ error: "Internal server error" });
    }
});

export default router;