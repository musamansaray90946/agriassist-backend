import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
    throw new Error('FATAL: JWT_SECRET must be set in .env');
}

export interface JWTPayload {
    userId: string;
    organizationId: string;
    role: string;
}

export interface AuthRequest extends Request {
    user?: JWTPayload;
}

export const requireAuth = (req: AuthRequest, res: Response, next: NextFunction): any => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: "Access Denied. No valid token provided." });
    }

    const token = authHeader.split(' ')[1];

    try {
        // Cast the decoded token to our strict JWTPayload interface
        const decoded = jwt.verify(token, JWT_SECRET) as JWTPayload;
        req.user = decoded; 
        next(); 
    } catch (error) {
        return res.status(401).json({ error: "Access Denied. Token is invalid or expired." });
    }
};