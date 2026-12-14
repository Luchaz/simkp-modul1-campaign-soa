/**
 * LAYER 1 (UTILITY SERVICE LAYER): NotificationAuditService
 * Fungsi: Mencatat jejak aktivitas (Activity/Audit Log) dan mengirim notifikasi
 *         internal kepada tim pemasaran tanpa terikat pada satu domain entitas.
 */

const { getPool, readStore, writeStore } = require('../../config/database');

async function recordAuditLog({ actorId, actorRole = 'Manager', campaignId = null, action, detail = '' }) {
  const pool = getPool();
  if (pool) {
    const [result] = await pool.query(
      'INSERT INTO audit_logs (actor_id, actor_role, campaign_id, action, detail) VALUES (?, ?, ?, ?, ?)',
      [actorId, actorRole, campaignId, action, detail]
    );
    return { logId: result.insertId, actorId, actorRole, campaignId, action, detail };
  }

  const store = readStore();
  const nextId = store.audit_logs.length
    ? Math.max(...store.audit_logs.map((l) => l.log_id)) + 1
    : 1;
  const entry = {
    log_id: nextId,
    actor_id: actorId,
    actor_role: actorRole,
    campaign_id: campaignId ? Number(campaignId) : null,
    action,
    detail,
    created_at: new Date().toISOString()
  };
  store.audit_logs.push(entry);
  writeStore(store);
  return entry;
}

async function sendNotification({ recipientRole = 'Creator', campaignId = null, message }) {
  const store = readStore();
  const nextId = (store.notifications || []).length + 1;
  const notice = {
    notification_id: nextId,
    recipient_role: recipientRole,
    campaign_id: campaignId ? Number(campaignId) : null,
    message,
    status: 'SENT',
    sent_at: new Date().toISOString()
  };
  store.notifications = store.notifications || [];
  store.notifications.push(notice);
  writeStore(store);
  return notice;
}

async function listAuditLogs() {
  const pool = getPool();
  if (pool) {
    const [rows] = await pool.query('SELECT * FROM audit_logs ORDER BY log_id DESC LIMIT 25');
    return rows;
  }
  const store = readStore();
  return [...store.audit_logs].sort((a, b) => b.log_id - a.log_id).slice(0, 25);
}

module.exports = {
  recordAuditLog,
  sendNotification,
  listAuditLogs
};
