export default interface IStorageService {
    setBool(key: string, value: boolean): Promise<void>;

    getBool(key: string, defaultValue?: boolean): Promise<boolean>;

    setNumber(key: string, value: number): Promise<void>;

    getNumber(key: string, defaultValue?: number): Promise<number>;

    setString(key: string, value: string): Promise<void>;

    getString(key: string, defaultValue?: string): Promise<string | null>;

    setObject<T>(key: string, value: T): Promise<void>;

    getObject<T>(key: string): Promise<T | null>;
}

