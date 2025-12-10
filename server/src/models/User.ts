export type User = {
    uid: number;
    username: string;
    nickname?: string;
    createdAt: Date;
    ipAddress?: string;
    deviceInfo?: string;
    clientSecret: string;
};