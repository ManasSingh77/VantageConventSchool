import AuditLog from '../models/AuditLog.js';
export const writeAudit = (actor, action, entityType, entityId, details = {}) =>
  AuditLog.create({ actor, action, entityType, entityId, details });

