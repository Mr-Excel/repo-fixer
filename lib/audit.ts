import { getDb } from "./db";
import { COLLECTIONS } from "./db";

export type AuditAction =
  | "login"
  | "login_otp"
  | "logout"
  | "signup"
  | "password_change"
  | "password_reset"
  | "vault_reveal"
  | "vault_create"
  | "vault_update"
  | "vault_delete"
  | "integration_connect"
  | "integration_disconnect"
  | "repo_link"
  | "repo_unlink"
  | "env_save"
  | "ticket_create"
  | "ticket_update"
  | "account_delete_request"
  | "account_delete_cancel";

export async function auditLog(
  userId: string,
  action: AuditAction,
  details?: Record<string, unknown>
): Promise<void> {
  const db = await getDb();
  await db.collection(COLLECTIONS.auditLogs).insertOne({
    userId,
    action,
    details: details ?? {},
    createdAt: new Date(),
  });
}
