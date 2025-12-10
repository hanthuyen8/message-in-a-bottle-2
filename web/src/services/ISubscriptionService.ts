import type IService from "./IService.ts";

export default interface ISubscriptionService extends IService {
    subscribe(email: string, language: 'vi' | 'en'): Promise<ResData<void>>;
    
    unsubscribe(): Promise<ResData<void>>;
    
    getSubscriptionStatus(): Promise<boolean>;
    
    setSubscriptionStatus(isSubscribed: boolean): void;
}

export type ResData<T> = {
    success: boolean;
    error: string;
    data: T;
};