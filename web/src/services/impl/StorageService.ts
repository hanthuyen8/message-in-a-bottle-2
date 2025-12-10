import type IStorageService from "../IStorageService.ts";

export default class StorageService implements IStorageService {
    async setBool(key: string, value: boolean): Promise<void> {
        localStorage.setItem(key, value.toString());
    }

    async getBool(key: string, defaultValue?: boolean): Promise<boolean> {
        const value = localStorage.getItem(key);
        if (value === null) return defaultValue ?? false;
        return value === 'true';
    }

    async setNumber(key: string, value: number): Promise<void> {
        localStorage.setItem(key, value.toString());
    }

    async getNumber(key: string, defaultValue?: number): Promise<number> {
        const value = localStorage.getItem(key);
        if (value === null) return defaultValue ?? 0;
        const parsed = Number(value);
        return isNaN(parsed) ? defaultValue ?? 0 : parsed;
    }

    async setString(key: string, value: string): Promise<void> {
        localStorage.setItem(key, value);
    }

    async getString(key: string, defaultValue?: string): Promise<string | null> {
        const value = localStorage.getItem(key);
        return value ?? defaultValue ?? null;
    }

    async setObject<T>(key: string, value: T): Promise<void> {
        localStorage.setItem(key, JSON.stringify(value));
    }

    async getObject<T>(key: string): Promise<T | null> {
        const value = localStorage.getItem(key);
        if (value === null) return null;
        try {
            return JSON.parse(value);
        } catch {
            return null;
        }
    }
}