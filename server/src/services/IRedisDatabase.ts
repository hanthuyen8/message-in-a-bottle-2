import { Result } from "neverthrow";
import { DatabaseError } from "../types/Errors";

export default interface IRedisDatabase {
    testConnection(): Promise<boolean>;

    getAllKeys(pattern: string): Promise<Result<string[], DatabaseError>>;

    delAllKeys(pattern: string): Promise<Result<void, DatabaseError>>;

    fields: IRedisField;
    sets: IRedisSet;
    hashes: IRedisHash;
}

export interface IRedisField {
    get(key: string): Promise<Result<string | null, DatabaseError>>;

    mGet(keys: string[]): Promise<Result<(string | null)[], DatabaseError>>;

    set(key: string, value: string): Promise<Result<boolean, DatabaseError>>;

    setWithTTL(key: string, value: string, ttlSeconds: number): Promise<Result<boolean, DatabaseError>>;

    del(key: string): Promise<Result<void, DatabaseError>>;

    mDel(keys: string[]): Promise<Result<void, DatabaseError>>;
}

export interface IRedisSet {
    read(key: string): Promise<Result<string[], DatabaseError>>;

    fieldExists(key: string, fieldName: string): Promise<Result<boolean, DatabaseError>>;

    add(key: string, values: string[]): Promise<Result<boolean, DatabaseError>>;

    remove(key: string, values: string[]): Promise<Result<boolean, DatabaseError>>;
}

export interface IRedisHash {
    read(key: string): Promise<Result<MultipleFields, DatabaseError>>;

    readFields(key: string, fieldsNames: string[]): Promise<Result<(string | undefined)[], DatabaseError>>;

    readField(key: string, fieldName: string): Promise<Result<string | undefined, DatabaseError>>;

    add(key: string, fieldsValues: SingleField | MultipleFields): Promise<Result<boolean, DatabaseError>>;

    addWithTTL(key: string, fieldsValues: SingleField | MultipleFields, ttlSeconds: number): Promise<Result<boolean, DatabaseError>>;

    setTTL(key: string, fields: string[], ttlSeconds: number): Promise<Result<boolean, DatabaseError>>;

    remove(key: string, fieldsNames: string[]): Promise<Result<boolean, DatabaseError>>;
}

export type SingleField = [fieldKey: string, fieldValue: string];
export type MultipleFields = Map<string, string>;