import {NextFunction, Request, Response} from "express";

export function useCorsMiddleware(req: Request, res: Response, next: NextFunction): void {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-signature, x-device, x-username, x-timestamp, Cache-Control');
    
    // SSE-specific headers for CORS
    if (req.path === '/events/stream') {
        res.setHeader('Access-Control-Expose-Headers', 'Content-Type, Cache-Control');
    }

    // Handle preflight requests
    if (req.method === 'OPTIONS') {
        res.sendStatus(204);
        return;
    }

    next();
}