export const EnvConfig = {
    apiHost(): string {
        return import.meta.env.VITE_API_HOST;
    },
    wsHost(): string {
        return import.meta.env.VITE_WS_HOST;
    }
}