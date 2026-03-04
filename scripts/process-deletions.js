/**
 * Process scheduled account deletions (deleteAt <= now).
 * Run periodically via cron, e.g. every hour.
 * Requires MONGODB_URI and same env as the app for encryption if you wipe vault/repos.
 */
const { MongoClient } = require("mongodb");

const COLLECTIONS = {
  deletionRequests: "deletion_requests",
  users: "users",
  sessions: "sessions",
  accounts: "accounts",
  onboarding: "onboarding",
  integrations: "integrations",
  repositories: "repositories",
  vaultSecrets: "vault_secrets",
  envFiles: "env_files",
  tickets: "tickets",
  ticketComments: "ticket_comments",
  auditLogs: "audit_logs",
};

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error("MONGODB_URI not set");
    process.exit(1);
  }
  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db(process.env.MONGODB_DB_NAME || "repofixer");
  const now = new Date();
  const cursor = db.collection(COLLECTIONS.deletionRequests).find({
    deleteAt: { $lte: now },
  });
  let count = 0;
  for await (const doc of cursor) {
    const userId = doc.userId;
    const tickets = await db.collection(COLLECTIONS.tickets).find({ userId }).project({ _id: 1 }).toArray();
    const ticketIds = tickets.map((t) => t._id);
    await db.collection(COLLECTIONS.ticketComments).deleteMany({ ticketId: { $in: ticketIds } });
    await db.collection(COLLECTIONS.tickets).deleteMany({ userId });
    await db.collection(COLLECTIONS.sessions).deleteMany({ userId });
    await db.collection(COLLECTIONS.accounts).deleteMany({ userId });
    await db.collection(COLLECTIONS.onboarding).deleteMany({ userId });
    await db.collection(COLLECTIONS.integrations).deleteMany({ userId });
    await db.collection(COLLECTIONS.repositories).deleteMany({ userId });
    await db.collection(COLLECTIONS.vaultSecrets).deleteMany({ userId });
    await db.collection(COLLECTIONS.deletionRequests).deleteOne({ _id: doc._id });
    await db.collection(COLLECTIONS.users).deleteOne({ _id: userId });
    count++;
  }
  if (count > 0) {
    console.log(`Processed ${count} account deletion(s).`);
  }
  await client.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
