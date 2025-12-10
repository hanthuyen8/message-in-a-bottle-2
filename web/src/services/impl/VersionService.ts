import type ILogger from "../ILogger.ts";
import type IToastService from "../IToastService.ts";
import IVersionService, {VersionInfo} from "../IVersionService.ts";

export default class VersionService implements IVersionService {
    private logger: ILogger;
    private toastService: IToastService;
    private currentVersion: string;
    private checkInterval: NodeJS.Timeout | null = null;
    private isCheckingForUpdates = false;

    constructor(logger: ILogger, toastService: IToastService) {
        this.logger = logger;
        this.toastService = toastService;
        this.currentVersion = import.meta.env.VITE_APP_VERSION || 'unknown';
    }

    async initialize(): Promise<void> {
        this.logger.log(`VersionService initialized with version: ${this.currentVersion}`);

        // Check for updates on app start
        await this.checkForUpdates();

        // Start periodic checking
        this.startPeriodicCheck();

        // Check for updates when tab becomes visible again
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden) {
                this.checkForUpdates();
            }
        });
    }

    getCurrentVersion(): string {
        return this.currentVersion;
    }

    async checkForUpdates(): Promise<void> {
        if (this.isCheckingForUpdates) {
            return;
        }

        this.isCheckingForUpdates = true;

        try {
            const response = await fetch('/version.json', {
                cache: 'no-store',
                headers: {
                    'Cache-Control': 'no-cache',
                    'Pragma': 'no-cache'
                }
            });

            if (!response.ok) {
                return;
            }

            const text = await response.text();
            if (!text || text.length == 0 || text[0] != '{') {
                // Likely an HTML error page
                return;
            }

            const versionInfo: VersionInfo = JSON.parse(text);

            this.logger.log(`Current version: ${this.currentVersion}, Remote version: ${versionInfo.id}`);

            if (versionInfo.id > this.currentVersion) {
                this.logger.log('New version detected, showing update notification');
                this.showUpdateNotification();
            }
        } catch (error) {
            this.logger.errors('Error checking for updates:', error);
        } finally {
            this.isCheckingForUpdates = false;
        }
    }

    startPeriodicCheck(): void {
        // Check every 30 minutes
        const CHECK_INTERVAL = 30 * 60 * 1000;

        if (this.checkInterval) {
            clearInterval(this.checkInterval);
        }

        this.checkInterval = setInterval(() => {
            if (!document.hidden) {
                this.checkForUpdates();
            }
        }, CHECK_INTERVAL);

        this.logger.log('Started periodic version checking (every 30 minutes)');
    }

    stopPeriodicCheck(): void {
        if (this.checkInterval) {
            clearInterval(this.checkInterval);
            this.checkInterval = null;
            this.logger.log('Stopped periodic version checking');
        }
    }

    destroy(): void {
        this.stopPeriodicCheck();
        this.logger.log('VersionService destroyed');
    }

    private showUpdateNotification(): void {
        this.toastService.showToast({
            message: 'toast.update.available',
            type: 'update',
            duration: 0, // Not used for persistent toasts
            persistent: true,
            action: {
                text: 'UPDATE',
                onClick: () => {
                    this.logger.log('User clicked update, reloading page');
                    window.location.reload();
                }
            }
        });
    }
}