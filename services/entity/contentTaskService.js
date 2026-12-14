/**
 * LAYER 2 (ENTITY SERVICE LAYER): ContentTaskService
 * Fungsi: Mengelola pembacaan entitas turunan `content_tasks` yang berelasi
 *         Many-to-One dengan `campaigns` (FR-CAM-03, FR-CAM-05, FR-CAM-07).
 */

const { getPool, readStore } = require('../../config/database');

async function getTasksByCampaign(campaignId, statusTugas = '') {
  const id = Number(campaignId);
  const pool = getPool();
  if (pool) {
    let sql = 'SELECT * FROM content_tasks WHERE campaign_id = ?';
    const params = [id];
    if (statusTugas && statusTugas !== 'Semua') {
      sql += ' AND status_tugas = ?';
      params.push(statusTugas);
    }
    sql += ' ORDER BY task_id ASC';
    const [rows] = await pool.query(sql, params);
    return rows;
  }

  const store = readStore();
  return store.content_tasks.filter((t) => {
    const matchCampaign = t.campaign_id === id;
    const matchStatus = !statusTugas || statusTugas === 'Semua' || t.status_tugas === statusTugas;
    return matchCampaign && matchStatus;
  });
}

async function countActiveTasksByCampaign(campaignId) {
  const id = Number(campaignId);
  const pool = getPool();
  if (pool) {
    const [rows] = await pool.query(
      "SELECT COUNT(*) AS activeTaskCount FROM content_tasks WHERE campaign_id = ? AND status_tugas NOT IN ('Selesai', 'Diarsipkan')",
      [id]
    );
    return Number(rows[0].activeTaskCount || 0);
  }

  const store = readStore();
  return store.content_tasks.filter(
    (t) => t.campaign_id === id && !['Selesai', 'Diarsipkan'].includes(t.status_tugas)
  ).length;
}

module.exports = {
  getTasksByCampaign,
  countActiveTasksByCampaign
};
