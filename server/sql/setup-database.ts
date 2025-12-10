import { Client } from 'pg';
import * as fs from 'fs';
import * as path from 'path';
import * as dotenv from 'dotenv';
import { fileURLToPath } from 'url';

// Get __dirname equivalent for ES modules
// @ts-ignore
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables
dotenv.config();

/* npx tsx sql/setup-database.ts */
async function setupDatabase() {
  const connectionString = process.env.POSTGRES_CONNECTION_STRING;
  if (!connectionString) {
    throw new Error('POSTGRES_CONNECTION_STRING not found in .env file');
  }

  // Parse connection string to extract database name
  const urlParts = new URL(connectionString);
  const targetDbName = urlParts.pathname.substring(1); // Remove leading '/'
  
  // Create connection to default 'postgres' database
  const defaultConnectionString = connectionString.replace(`/${targetDbName}`, '/postgres');
  const client = new Client({
    connectionString: defaultConnectionString
  });

  try {
    console.log('Connecting to PostgreSQL...');
    await client.connect();

    // Terminate all connections to the target database
    console.log(`Terminating active connections to '${targetDbName}'...`);
    await client.query(`
      SELECT pg_terminate_backend(pg_stat_activity.pid)
      FROM pg_stat_activity
      WHERE pg_stat_activity.datname = '${targetDbName}'
        AND pid <> pg_backend_pid()
    `);

    // Drop existing database if it exists
    console.log(`Dropping database '${targetDbName}' if it exists...`);
    await client.query(`DROP DATABASE IF EXISTS ${targetDbName}`);

    // Create new database
    console.log(`Creating database '${targetDbName}'...`);
    await client.query(`CREATE DATABASE ${targetDbName}`);

    console.log('Database created successfully.');
  } catch (error) {
    console.error('Error setting up database:', error);
    throw error;
  } finally {
    await client.end();
  }

  // Now connect to the new database and create schema
  const targetClient = new Client({
    connectionString: connectionString
  });

  try {
    console.log(`Connecting to '${targetDbName}' database...`);
    await targetClient.connect();

    // Read schema file
    const schemaPath = path.join(__dirname, 'schema.sql');
    const schemaSQL = fs.readFileSync(schemaPath, 'utf8');

    console.log('Creating tables and schema...');
    
    // Split the SQL into individual statements and execute them
    const statements = schemaSQL
      .split(';')
      .map(stmt => stmt.trim())
      .filter(stmt => stmt.length > 0);
    
    for (const statement of statements) {
      console.log(`Executing: ${statement.substring(0, 50)}...`);
      await targetClient.query(statement);
    }

    console.log('Schema created successfully!');
  } catch (error) {
    console.error('Error creating schema:', error);
    throw error;
  } finally {
    await targetClient.end();
  }
}

// Run the setup
setupDatabase()
  .then(() => {
    console.log('Database setup completed successfully!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Database setup failed:', error);
    process.exit(1);
  });