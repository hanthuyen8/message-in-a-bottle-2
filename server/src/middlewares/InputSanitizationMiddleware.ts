import { Request, Response, NextFunction } from 'express';
import * as validator from 'validator';
import { InputValidationError } from '../types/Errors';

// For now, let's not use express-validator middleware chains
// We'll implement manual validation instead

/**
 * Input sanitization middleware that cleans and validates incoming requests
 * to prevent XSS, injection attacks, and other security vulnerabilities
 */
export class InputSanitizationMiddleware {
    /**
     * Basic middleware placeholder (we'll handle validation in GameHandler directly)
     */
    static sanitizeHeaders(): any[] {
        return []; // No middleware chains for now
    }

    /**
     * Basic middleware placeholder (we'll handle validation in GameHandler directly)
     */
    static sanitizeReadBody(): any[] {
        return []; // No middleware chains for now
    }

    /**
     * Basic middleware placeholder (we'll handle validation in GameHandler directly)
     */
    static sanitizeWriteBody(): any[] {
        return []; // No middleware chains for now
    }

    /**
     * Express middleware to handle validation errors
     */
    static handleValidationErrors = (req: Request, res: Response, next: NextFunction): void => {
        // Pass through - actual validation happens in GameHandler
        next();
    };

    /**
     * Sanitize IP address from request
     */
    static sanitizeIpAddress(req: Request): string {
        const ip = req.ip || req.socket.remoteAddress || '';
        // Basic IP address validation and sanitization
        if (validator.isIP(ip)) {
            return ip;
        }
        return ''; // Return empty string for invalid IP
    }

    /**
     * Manual sanitization function for strings (used by handlers)
     */
    static sanitizeString(input: string | undefined | null): string {
        if (!input) return '';
        return validator.escape(input.toString().trim());
    }

    /**
     * Validate and sanitize username specifically
     */
    static validateUsername(username: string | undefined | null): { isValid: boolean; sanitized: string; error?: string } {
        if (!username) {
            return { isValid: false, sanitized: '', error: 'Username is required' };
        }

        const sanitized = validator.escape(username.trim());
        
        if (sanitized.length === 0) {
            return { isValid: false, sanitized: '', error: 'Username cannot be empty' };
        }

        if (sanitized.length > 36) {
            return { isValid: false, sanitized: '', error: 'Username must be less than 36 characters' };
        }

        if (!/^[a-zA-Z0-9_-]+$/.test(sanitized)) {
            return { isValid: false, sanitized: '', error: 'Username can only contain alphanumeric characters, underscores, and hyphens' };
        }

        return { isValid: true, sanitized };
    }
}