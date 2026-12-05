import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';

export interface AuthenticatedUser {
    id: number;
    email: string;
    role: string;
}

declare global {
    namespace Express {
        interface Request {
            user?: AuthenticatedUser;
        }
    }
}

export const authenticate = (req: Request, res: Response, next: NextFunction) => {
    const authorization = req.get('authorization');
    const bearerMatch = authorization?.match(/^Bearer\s+(.+)$/i);
    const token = (bearerMatch ? bearerMatch[1] : authorization)?.trim();

    if (!token) {
        return res.status(401).json({
            success: false,
            message: 'Authentication token is required'
        });
    }

    const jwtSecret = process.env.JWT_SECRET;

    if (!jwtSecret) {
        return res.status(500).json({
            success: false,
            message: 'Authentication is not configured'
        });
    }

    try {
        const decoded = jwt.verify(token, jwtSecret);

        if (
            typeof decoded === 'string' ||
            typeof decoded.id !== 'number' ||
            typeof decoded.email !== 'string' ||
            typeof decoded.role !== 'string'
        ) {
            return res.status(401).json({
                success: false,
                message: 'Invalid authentication token'
            });
        }

        req.user = {
            id: decoded.id,
            email: decoded.email,
            role: decoded.role
        };

        return next();
    } catch {
        return res.status(401).json({
            success: false,
            message: 'Invalid authentication token'
        });
    }
};

export const requireOrganizer = (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
        return res.status(401).json({
            success: false,
            message: 'Authentication token is required'
        });
    }

    if (req.user.role !== 'organizer') {
        return res.status(403).json({
            success: false,
            message: 'Organizer access is required'
        });
    }

    return next();
};
