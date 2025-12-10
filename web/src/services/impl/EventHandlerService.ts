import type ILogger from "../ILogger.ts";
import type IToastService from "../IToastService.ts";
import type ISSEService from "../ISSEService.ts";
import type IServerService from "../IServerService.ts";
import { getDefaultStore } from 'jotai';
import { notificationSettingsAtom, type NotificationType } from "../../atoms/notifications.ts";
import { setFeedbackListAtom } from "../../atoms/feedback.ts";

const store = getDefaultStore();

export class EventHandlerService {
    private navigateToMailBox?: () => void;

    constructor(
        private readonly logger: ILogger,
        private readonly sseService: ISSEService,
        private readonly toastService: IToastService,
        private readonly serverService: IServerService
    ) {
        this.setupEventHandlers();
    }

    setNavigateToMailBox(navigateToMailBox: () => void): void {
        this.navigateToMailBox = navigateToMailBox;
    }

    setupEventHandlers(): void {
        this.sseService.setEventHandlers({
            onNewBottle: () => {
                this.logger.log('New bottle floating event received');
                this.showToastIfEnabled('newBottle', 'toast.newBottle', 'info');
            },
            onBottlePicked: () => {
                this.logger.log('Bottle picked event received');
                this.showToastIfEnabled('bottlePicked', 'toast.bottlePicked', 'success');
            },
            onSystemMessage: (data: any) => {
                this.logger.logs(`System message received:`, data);
                if (data && typeof data === 'string') {
                    this.toastService.showToast({
                        message: data,
                        type: 'info',
                        duration: 8000 // Longer duration for system messages
                    });
                }
            },
            onConnected: (connectionId: string) => {
                this.logger.log(`SSE connected with ID: ${connectionId}`);
            },
            onMailboxNew: () => {
                this.logger.log('New mailbox item event received');
                this.handleMailboxNew();
            }
        });
    }

    private async handleMailboxNew(): Promise<void> {
        // Update feedback data
        const feedbackResult = await this.serverService.getFeedbackHasReply();
        if (feedbackResult.success) {
            store.set(setFeedbackListAtom, feedbackResult.data);
        }

        // Show toast notification if enabled
        const notificationSettings = store.get(notificationSettingsAtom);
        if (notificationSettings.mailboxNew) {
            this.toastService.showToast({
                message: 'toast.mailboxNew',
                type: 'info',
                action: this.navigateToMailBox ? {
                    text: 'View',
                    onClick: this.navigateToMailBox
                } : undefined
            });
        }
    }

    private showToastIfEnabled(notificationType: NotificationType, translationKey: string, type: 'info' | 'success'): void {
        const notificationSettings = store.get(notificationSettingsAtom);
        
        if (notificationSettings[notificationType]) {
            // Pass the translation key, Toast component will handle translation
            this.toastService.showToast({
                message: translationKey,
                type: type,
            });
        }
    }
}