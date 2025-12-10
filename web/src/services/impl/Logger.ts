import type ILogger from "../ILogger.ts";

export class ConsoleLogger implements ILogger {
    log(message: unknown): void {
        console.log(message);
    }

    logs(...messages: unknown[]): void {
        console.log(messages);
    }

    warn(message: unknown): void {
        if (message instanceof Error) {
            console.warn(message.message, message.stack);
        } else {
            console.warn(message);
        }
    }

    warns(...messages: unknown[]): void {
        console.warn(messages);
    }

    error(message: unknown): void {
        if (message instanceof Error) {
            console.error(message.message, message.stack);
        } else {
            console.error(message);
        }
    }

    errors(...messages: unknown[]): void {
        console.error(messages);
    }
}
