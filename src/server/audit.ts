import "server-only";
import { db, type Tx } from "./db";

export type AuditAction =
  | "auth.login"
  | "auth.login_failed"
  | "auth.logout"
  | "auth.register"
  | "user.profile_updated"
  | "user.suspended"
  | "user.activated"
  | "STORE_SUBMITTED"
  | "STORE_APPROVED"
  | "STORE_REJECTED"
  | "STORE_SUSPENDED"
  | "STORE_REACTIVATED"
  | "STORE_PAYMENT_INFO_CHANGED"
  | "STORE_DOCUMENT_UPLOADED"
  | "STORE_DOCUMENT_DELETED"
  | "APPROVE_DEPOSIT"
  | "REJECT_DEPOSIT"
  | "deposit.requested"
  | "BOOKING_CREATED"
  | "BOOKING_EXPIRED"
  | "PAYMENT_PROOF_SUBMITTED"
  | "PAYMENT_CONFIRMED"
  | "PAYMENT_REJECTED"
  | "BOOKING_STATUS_CHANGED"
  | "product.created"
  | "product.updated"
  | "product.deleted"
  | "product.availability_updated"
  | "review.created"
  | "review.hidden"
  | "review.restored"
  | "settings.updated";

export interface AuditInput {
  actorId?: string | null;
  action: AuditAction;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}

/** Append an audit log entry. Pass `tx` to make it part of the same transaction. */
export async function audit(input: AuditInput, client: Tx = db) {
  await client.auditLog.create({
    data: {
      actorId: input.actorId ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      metadata: input.metadata ? JSON.stringify(input.metadata) : null,
      ipAddress: input.ipAddress ?? null,
    },
  });
}
