import {IDatabaseManager, ILogger} from "../index";
import IRedisDatabase from "../IRedisDatabase";
import {err, ok, Result} from "neverthrow";
import {ApiError, DatabaseError} from "../../types/Errors";
import IEmailSubscribeService, {EmailSubscription} from "../IEmailSubscribeService";
import {decryptWithStringKey, encryptWithStringKey} from "../../utils/Encryption";
import {Resend} from "resend";
import {v4 as uuidv4} from "uuid";
import {readFileSync} from "fs";
import {join, dirname} from "path";
import {fileURLToPath} from "url";
import RedisKeys from "../../data/RedisKeys";

const SENDER = ['Xeko - Thông Điệp trong Chai', 'Xeko from Message in a Bottle'];
const SUBJECT = ['Cảm ơn bạn đã ghé thăm biển', 'Thank you for visiting the sea'];

export default class EmailSubscribeService implements IEmailSubscribeService {
    private readonly CACHE_TTL = {
        SUBSCRIPTION: 15 * 60, // 15 minutes
    };

    private readonly resend: Resend;

    constructor(
        private readonly databaseManager: IDatabaseManager,
        private readonly logger: ILogger,
        private readonly redisDatabase: IRedisDatabase,
        resendApiToken: string,
        private readonly xorStringKey: string
    ) {
        this.resend = new Resend(resendApiToken);
    }


    private async invalidateCache(uid: number): Promise<void> {
        await this.redisDatabase.hashes.remove(RedisKeys.EMAIL_SUBSCRIPTION, [uid.toString()]);
        this.logger.debug(`Invalidated email subscription cache for uid: ${uid}`);
    }

    async subscribe(uid: number, email: string, language: string): Promise<Result<void, ApiError>> {
        // Encrypt email for storage
        const encryptedEmailR = encryptWithStringKey(email, this.xorStringKey);
        if (encryptedEmailR.isErr()) {
            return err(encryptedEmailR.error);
        }
        const encryptedEmail = encryptedEmailR.value;

        // Use executeInTransaction for atomic operations
        const transactionResult = await this.databaseManager.executeInTransaction(async (client) => {

            // Update user_account with encrypted email
            const updateResult = await client.query(
                'UPDATE user_account SET email = $1 WHERE uid = $2',
                [encryptedEmail, uid]
            );

            if (updateResult.isErr()) {
                return err(updateResult.error);
            }

            // Generate unsubscribe token
            const unsubscribeToken = uuidv4();

            // Insert or update subscription
            const subscribeResult = await client.query(`
                    INSERT INTO user_email_subscribe (uid, unsubscribe_token, active, language, updated_at)
                    VALUES ($1, $2, TRUE, $3, CURRENT_TIMESTAMP)
                    ON CONFLICT (uid) DO UPDATE SET
                        unsubscribe_token = EXCLUDED.unsubscribe_token,
                        active = TRUE,
                        language = EXCLUDED.language,
                        updated_at = CURRENT_TIMESTAMP
                `, [uid, unsubscribeToken, language]);

            if (subscribeResult.isErr()) {
                return err(subscribeResult.error);
            }

            return ok(unsubscribeToken);
        });

        if (transactionResult.isErr()) {
            return err(transactionResult.error);
        }

        const unsubscribeToken = transactionResult.value;

        // Send welcome email
        const emailResult = await this.sendWelcomeEmail(email, language, unsubscribeToken);
        if (emailResult.isErr()) {
            this.logger.error(`Failed to send welcome email to ${email}: ${emailResult.error.message}`);
            // Don't fail the subscription if email sending fails
        }

        // Invalidate cache
        await this.invalidateCache(uid);

        this.logger.info(`User ${uid} successfully subscribed to email notifications`);
        return ok(undefined);
    }

    async unsubscribeByUid(uid: number): Promise<Result<void, ApiError>> {
        const result = await this.databaseManager.query(
            'UPDATE user_email_subscribe SET active = FALSE, updated_at = CURRENT_TIMESTAMP WHERE uid = $1',
            [uid]
        );

        if (result.isErr()) {
            return err(result.error);
        }

        await this.invalidateCache(uid);
        this.logger.info(`User ${uid} unsubscribed from email notifications`);
        return ok(undefined);
    }

    async unsubscribeByToken(token: string): Promise<Result<void, ApiError>> {
        const result = await this.databaseManager.query(
            'UPDATE user_email_subscribe SET active = FALSE, updated_at = CURRENT_TIMESTAMP WHERE unsubscribe_token = $1',
            [token]
        );

        if (result.isErr()) {
            return err(result.error);
        }

        if (result.value.rowCount === 0) {
            return err(new DatabaseError('Invalid unsubscribe token'));
        }

        // Get uid to invalidate cache
        const subscriptionResult = await this.databaseManager.query(
            'SELECT uid FROM user_email_subscribe WHERE unsubscribe_token = $1',
            [token]
        );

        if (subscriptionResult.isOk() && subscriptionResult.value.rows.length > 0) {
            const uid = subscriptionResult.value.rows[0].uid;
            await this.invalidateCache(uid);
        }

        this.logger.info(`User unsubscribed via token: ${token}`);
        return ok(undefined);
    }

    async getSubscription(uid: number): Promise<Result<EmailSubscription | null, ApiError>> {
        // Try cache first
        const cachedR = await this.redisDatabase.hashes.readField(RedisKeys.EMAIL_SUBSCRIPTION, uid.toString());
        if (cachedR.isOk() && cachedR.value) {
            try {
                const subscription = JSON.parse(cachedR.value) as EmailSubscription;
                return ok(subscription);
            } catch (error) {
                this.logger.warn(`Failed to parse cached subscription for uid ${uid}: ${error}`);
            }
        }

        const result = await this.databaseManager.query(`
            SELECT
                ues.uid,
                ua.email as encrypted_email,
                ues.unsubscribe_token,
                ues.active,
                ues.language,
                ues.created_at,
                ues.updated_at
            FROM user_email_subscribe ues
                     JOIN user_account ua ON ues.uid = ua.uid
            WHERE ues.uid = $1
        `, [uid]);

        if (result.isErr()) {
            return err(result.error);
        }

        if (result.value.rows.length === 0) {
            return ok(null);
        }

        const row = result.value.rows[0];

        // Decrypt email
        let decryptedEmail = '';
        if (row.encrypted_email) {
            const decryptedEmailR = decryptWithStringKey(row.encrypted_email, this.xorStringKey);
            if (decryptedEmailR.isErr()) {
                return err(decryptedEmailR.error);
            }
            decryptedEmail = decryptedEmailR.value;
        }

        const subscription: EmailSubscription = {
            uid: row.uid,
            email: decryptedEmail,
            unsubscribe_token: row.unsubscribe_token,
            active: row.active,
            language: row.language,
            created_at: row.created_at.toISOString(),
            updated_at: row.updated_at.toISOString()
        };

        // Cache the result
        await this.redisDatabase.hashes.addWithTTL(RedisKeys.EMAIL_SUBSCRIPTION, [uid.toString(), JSON.stringify(subscription)], this.CACHE_TTL.SUBSCRIPTION);

        return ok(subscription);
    }

    async sendWelcomeEmail(email: string, language: string, unsubscribeToken: string): Promise<Result<void, ApiError>> {
        try {
            // Load email templates
            const __filename = fileURLToPath(import.meta.url);
            const __dirname = dirname(__filename);
            const assetsPath = join(__dirname, '../../../assets');
            const templatePath = language === 'vi' ?
                join(assetsPath, 'mail_welcome_vi.html') :
                join(assetsPath, 'mail_welcome_en.html');

            const configPath = join(assetsPath, 'mail_welcome_how_to.txt');

            let htmlTemplate: string;
            let config: string;

            try {
                htmlTemplate = readFileSync(templatePath, 'utf-8');
                config = readFileSync(configPath, 'utf-8');
            } catch (error) {
                this.logger.error(`Failed to read email templates: ${error}`);
                return err(new DatabaseError('Failed to load email template'));
            }

            // Parse config
            const configLines = config.split('\n');
            const configData: { [key: string]: string } = {};

            configLines.forEach(line => {
                const colonIndex = line.indexOf(':');
                if (colonIndex > 0) {
                    const key = line.substring(0, colonIndex).trim();
                    configData[key] = line.substring(colonIndex + 1).trim();
                }
            });

            // Build unsubscribe URL
            const baseUrl = configData['unsubscribe_url'] || 'https://sealetters.me/api/subscribe/unsubscribe?token=';
            const unsubscribeUrl = baseUrl + unsubscribeToken;

            // Replace template variables
            const currentYear = new Date().getFullYear().toString();
            const siteName = configData['site_name'] || 'Message In a Bottle';
            const replyEmail = configData['reply_email'] || 'xeko@sealetters.me';

            const subjectKey = language === 'vi' ? 'SUBJECT_ENCODED_VI' : 'SUBJECT_ENCODED_EN';
            const bodyKey = language === 'vi' ? 'BODY_ENCODED_VI' : 'BODY_ENCODED_EN';

            let htmlContent = htmlTemplate
                .replace(/\{\{user_name\}\}/g, '') // Empty for now
                .replace(/\{\{site_name\}\}/g, siteName)
                .replace(/\{\{year\}\}/g, currentYear)
                .replace(/\{\{reply_email\}\}/g, replyEmail)
                .replace(/\{\{unsubscribe_url\}\}/g, unsubscribeUrl)
                .replace(new RegExp(`\\{\\{${subjectKey}\\}\\}`, 'g'), encodeURIComponent(configData[subjectKey] || ''))
                .replace(new RegExp(`\\{\\{${bodyKey}\\}\\}`, 'g'), encodeURIComponent(configData[bodyKey] || ''));

            const idx = language === 'vi' ? 0 : 1;

            // Send email via Resend
            const emailResult = await this.resend.emails.send({
                from: `${SENDER[idx]} <${replyEmail}>`,
                to: [email],
                subject: SUBJECT[idx],
                html: htmlContent,
            });

            if (emailResult.error) {
                this.logger.error(`Failed to send email via Resend: ${emailResult.error}`);
                return err(new DatabaseError('Failed to send welcome email'));
            }

            this.logger.info(`Welcome email sent successfully to ${email} (${emailResult.data?.id})`);
            return ok(undefined);

        } catch (error) {
            this.logger.error(`Failed to send welcome email to ${email}: ${error}`);
            return err(new DatabaseError(`Failed to send welcome email: ${error}`));
        }
    }
}