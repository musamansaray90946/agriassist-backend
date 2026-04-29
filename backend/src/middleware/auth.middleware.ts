import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret';

// We extend the standard Express Request so we can attach the user's data to it
export interface AuthRequest extends Request {
    user?: any;
}

export const requireAuth = (req: AuthRequest, res: Response, next: NextFunction): any => {
    // 1. Look for the token in the headers
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: "Access Denied. No valid token provided." });
    }

    // 2. Extract the token string (Remove the word "Bearer ")
    const token = authHeader.split(' ')[1];

    // 3. Verify the token hasn't been faked or expired
    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        
        // 4. Attach the decoded payload (userId, organizationId, role) to the request!
        req.user = decoded; 
        
        // 5. Open the door and let them into the route
        next(); 
    } catch (error) {
        return res.status(401).json({ error: "Access Denied. Token is invalid or expired." });
    }
};