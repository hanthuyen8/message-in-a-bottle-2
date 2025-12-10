export interface IRedisDataOperations {
    // Hash operations

    /**
     * Set a hash field with optional TTL
     * @param key Redis hash key
     * @param field Hash field name
     * @param value Value to set
     * @param ttlSeconds Optional TTL in seconds
     */
    hashSet(key: string, field: string, value: string, ttlSeconds?: number): Promise<void>;

    /**
     * Get a hash field value
     * @param key Redis hash key
     * @param field Hash field name
     * @returns Field value or null if not found
     */
    hashGet(key: string, field: string): Promise<string | null>;

    /**
     * Remove a hash field
     * @param key Redis hash key
     * @param field Hash field name
     * @returns Number of fields removed (0 or 1)
     */
    hashRemove(key: string, field: string): Promise<number>;

    /**
     * Get all hash fields and values
     * @param key Redis hash key
     * @returns Object with all field-value pairs
     */
    hashGetAll(key: string): Promise<Record<string, string>>;

    /**
     * Check if hash field exists
     * @param key Redis hash key
     * @param field Hash field name
     * @returns True if field exists
     */
    hashExists(key: string, field: string): Promise<boolean>;

    // Set operations

    /**
     * Add member to set with optional TTL
     * @param key Redis set key
     * @param member Member to add
     * @param ttlSeconds Optional TTL in seconds (applies to entire set)
     * @returns Number of members added (0 if already exists, 1 if new)
     */
    setAdd(key: string, member: string, ttlSeconds?: number): Promise<number>;

    /**
     * Get all members of a set
     * @param key Redis set key
     * @returns Array of set members
     */
    setMembers(key: string): Promise<string[]>;

    /**
     * Remove member from set
     * @param key Redis set key
     * @param member Member to remove
     * @returns Number of members removed (0 or 1)
     */
    setRemove(key: string, member: string): Promise<number>;

    /**
     * Check if member exists in set
     * @param key Redis set key
     * @param member Member to check
     * @returns True if member exists in set
     */
    setExists(key: string, member: string): Promise<boolean>;

    /**
     * Get the size of a set
     * @param key Redis set key
     * @returns Number of members in set
     */
    setSize(key: string): Promise<number>;

    // String operations (bonus)

    /**
     * Set string value with optional TTL
     * @param key Redis key
     * @param value Value to set
     * @param ttlSeconds Optional TTL in seconds
     */
    set(key: string, value: string, ttlSeconds?: number): Promise<void>;

    /**
     * Get string value
     * @param key Redis key
     * @returns Value or null if not found
     */
    get(key: string): Promise<string | null>;

    /**
     * Delete key
     * @param key Redis key
     * @returns Number of keys deleted (0 or 1)
     */
    delete(key: string): Promise<number>;

    /**
     * Check if key exists
     * @param key Redis key
     * @returns True if key exists
     */
    exists(key: string): Promise<boolean>;
}