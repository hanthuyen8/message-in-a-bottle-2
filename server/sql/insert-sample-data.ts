import { Client } from 'pg';
import * as fs from 'fs';
import * as path from 'path';
import * as dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { encryptContent } from '../src/utils/Encryption';

// Get __dirname equivalent for ES modules
// @ts-ignore
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables
dotenv.config();

/* npx tsx sql/insert-sample-data.ts */
async function insertSampleData() {
  const connectionString = process.env.POSTGRES_CONNECTION_STRING;
  if (!connectionString) {
    throw new Error('POSTGRES_CONNECTION_STRING not found in .env file');
  }

  const xorKey = process.env.XOR_KEY;
  if (!xorKey) {
    throw new Error('XOR_KEY not found in .env file');
  }
  const xorKeyNum = parseInt(xorKey, 10);
  if (isNaN(xorKeyNum) || xorKeyNum < 0 || xorKeyNum > 255) {
    throw new Error('XOR_KEY must be a number between 0 and 255');
  }

  const client = new Client({
    connectionString: connectionString
  });

  try {
    console.log('Connecting to PostgreSQL...');
    await client.connect();

    // Start transaction
    await client.query('BEGIN');

    // First, delete existing data with uid=1 (if any)
    console.log('Deleting existing data with uid=1...');
    const deleteRepliesResult = await client.query('DELETE FROM user_message_reply WHERE uid = $1', [1]);
    console.log(`Deleted ${deleteRepliesResult.rowCount} existing replies`);

    const deleteMessagesResult = await client.query('DELETE FROM user_message WHERE uid = $1', [1]);
    console.log(`Deleted ${deleteMessagesResult.rowCount} existing messages`);

    // Read sample messages from sample-messages.txt
    const sampleFilePath = path.join(__dirname, 'sample', 'sample-messages.txt');
    const content = fs.readFileSync(sampleFilePath, 'utf8');

    // Split by delimiter and clean up
    const messages = content
      .split('---')
      .map(msg => msg.trim())
      .filter(msg => msg.length > 0);

    console.log(`Processing ${messages.length} messages from sample-messages.txt`);

    let totalMessages = 0;
    let totalReplies = 0;

    for (let index = 0; index < messages.length; index++) {
      const message = messages[index];

      // Encrypt the message content
      const encryptedMessage = encryptContent(message, xorKeyNum);

      // Insert the message with likes based on pattern
      const messageIndex = index % 6; // Pattern repeats every 6 messages
      const messageLikes = messageIndex;

      const messageResult = await client.query(
        'INSERT INTO user_message (uid, content, tags, likes) VALUES ($1, $2, $3, $4) RETURNING id',
        [1, encryptedMessage, ['family'], messageLikes]
      );
      const messageId = messageResult.rows[0].id;
      totalMessages++;

      console.log(`Inserted message ${index + 1} (pattern index: ${messageIndex}) with ${messageLikes} likes`);

      // Insert replies based on pattern
      const numReplies = messageIndex; // 0 replies for index 0, 1 for index 1, etc.

      for (let replyIndex = 0; replyIndex < numReplies; replyIndex++) {
        const replyContent = `Reply number: ${replyIndex}`;
        const encryptedReply = encryptContent(replyContent, xorKeyNum);
        const replyLikes = replyIndex; // Each reply gets likes equal to its index

        await client.query(
          'INSERT INTO user_message_reply (uid, message_id, content, likes) VALUES ($1, $2, $3, $4)',
          [1, messageId, encryptedReply, replyLikes]
        );
        totalReplies++;

        console.log(`  - Added reply ${replyIndex} with ${replyLikes} likes`);
      }
    }

    // Commit transaction
    await client.query('COMMIT');

    console.log(`\nSample data insertion completed successfully!`);
    console.log(`- Total messages inserted: ${totalMessages}`);
    console.log(`- Total replies inserted: ${totalReplies}`);
    console.log(`- All data inserted with uid=1`);

  } catch (error) {
    // Rollback on error
    await client.query('ROLLBACK');
    console.error('Error inserting sample data:', error);
    throw error;
  } finally {
    await client.end();
  }
}

// Run the script
insertSampleData()
  .then(() => {
    console.log('Sample data insertion script completed successfully!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Sample data insertion script failed:', error);
    process.exit(1);
  });