import { MongoClient, type Db } from "mongodb";

const uri = process.env.MONGODB_URI!;
let client: MongoClient | null = null;
let db: Db | null = null;

export async function getClient(): Promise<MongoClient> {
  if (!uri) throw new Error("MONGODB_URI is not set");
  if (client) return client;
  client = new MongoClient(uri);
  await client.connect();
  return client;
}

export async function getDb(): Promise<Db> {
  const c = await getClient();
  if (db) return db;
  db = c.db(process.env.MONGODB_DB_NAME ?? "repofixer");
  return db;
}

export async function closeDb(): Promise<void> {
  if (client) {
    await client.close();
    client = null;
    db = null;
  }
}

export const COLLECTIONS = {
  users: "users",
  sessions: "sessions",
  accounts: "accounts",
  otps: "otps",
  onboarding: "onboarding",
  integrations: "integrations",
  repositories: "repositories",
  vaultSecrets: "vault_secrets",
  envFiles: "env_files",
  tickets: "tickets",
  ticketComments: "ticket_comments",
  auditLogs: "audit_logs",
  deletionRequests: "deletion_requests",
} as const;
