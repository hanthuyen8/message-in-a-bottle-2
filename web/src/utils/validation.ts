/**
 * Email validation utility
 */

/**
 * RFC 5322 compliant email validation regex
 * This pattern validates the most common email formats while being practical
 */
const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

/**
 * Validates if an email address has a valid format
 * @param email - The email address to validate
 * @returns true if the email is valid, false otherwise
 */
export function isValidEmail(email: string): boolean {
    if (!email || typeof email !== 'string') {
        return false;
    }
    
    const trimmedEmail = email.trim();
    
    // Check basic length constraints
    if (trimmedEmail.length === 0 || trimmedEmail.length > 254) {
        return false;
    }
    
    // Test against regex pattern
    return EMAIL_REGEX.test(trimmedEmail);
}