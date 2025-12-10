export default interface ILogger {
    log(message: unknown): void;

    logs(...messages: unknown[]): void;

    warn(message: unknown): void;

    warns(...messages: unknown[]): void;

    error(message: unknown): void;

    errors(...messages: unknown[]): void;
}