/**
 * LAYER 2 (ENTITY SERVICE LAYER): CampaignService
 * Fungsi: Menyediakan operasi CRUD yang bersifat stateless dan reusable (agnostic)
 *         terhadap entitas utama `campaigns` tanpa mencampurkan orkestrasi bisnis.
 */

const { getPool, readStore, writeStore } = require('../../config/database');

async function searchCampaigns({ keyword = '', status = '', page = 1, limit = 20 } = {}) {
  const pool = getPool();
  if (pool) {
    let sql = `
      SELECT c.*,
             COUNT(t.task_id) AS total_tasks,
             COALESCE(SUM(CASE WHEN t.status_tugas = 'Selesai' THEN 1 ELSE 0 END), 0) AS completed_tasks,
             COALESCE(SUM(CASE WHEN t.status_tugas NOT IN ('Selesai', 'Diarsipkan') THEN 1 ELSE 0 END), 0) AS active_tasks
      FROM campaigns c
      LEFT JOIN content_tasks t ON c.campaign_id = t.campaign_id
      WHERE c.nama LIKE ?
    `;
    const params = [`%${keyword}%`];
    if (status === 'Aktif' || status === 'Nonaktif') {
      sql += ' AND c.status = ?';
      params.push(status);
    }
    sql += ' GROUP BY c.campaign_id ORDER BY c.campaign_id DESC';
    const [rows] = await pool.query(sql, params);
    return rows;
  }

  const store = readStore();
  const kw = String(keyword || '').toLowerCase().trim();
  let filtered = store.campaigns.filter((c) => {
    const matchKw =
      !kw ||
      c.nama.toLowerCase().includes(kw) ||
      String(c.deskripsi || '').toLowerCase().includes(kw) ||
      String(c.target_kpi || '').toLowerCase().includes(kw);
    const matchStatus =
      !status || status === 'Semua' || c.status === status;
    return matchKw && matchStatus;
  });

  filtered = filtered
    .map((c) => {
      const childTasks = store.content_tasks.filter((t) => t.campaign_id === c.campaign_id);
      const totalTasks = childTasks.length;
      const completedTasks = childTasks.filter((t) => t.status_tugas === 'Selesai').length;
      const activeTasks = childTasks.filter(
        (t) => !['Selesai', 'Diarsipkan'].includes(t.status_tugas)
      ).length;
      return {
        ...c,
        total_tasks: totalTasks,
        completed_tasks: completedTasks,
        active_tasks: activeTasks
      };
    })
    .sort((a, b) => b.campaign_id - a.campaign_id);

  const pageNum = Math.max(1, Number(page) || 1);
  const pageSize = Math.max(1, Number(limit) || 20);
  const startIdx = (pageNum - 1) * pageSize;
  return filtered.slice(startIdx, startIdx + pageSize);
}

async function getCampaignById(campaignId) {
  const id = Number(campaignId);
  const pool = getPool();
  if (pool) {
    const [rows] = await pool.query('SELECT * FROM campaigns WHERE campaign_id = ?', [id]);
    return rows[0] || null;
  }

  const store = readStore();
  const found = store.campaigns.find((c) => c.campaign_id === id);
  if (!found) return null;

  const childTasks = store.content_tasks.filter((t) => t.campaign_id === id);
  return {
    ...found,
    total_tasks: childTasks.length,
    completed_tasks: childTasks.filter((t) => t.status_tugas === 'Selesai').length,
    active_tasks: childTasks.filter((t) => !['Selesai', 'Diarsipkan'].includes(t.status_tugas)).length
  };
}

async function findActiveCampaignByName(nama, excludeCampaignId = null) {
  const normalized = String(nama || '').trim().toLowerCase();
  if (!normalized) return null;

  const pool = getPool();
  if (pool) {
    let sql = "SELECT * FROM campaigns WHERE LOWER(nama) = ? AND status = 'Aktif'";
    const params = [normalized];
    if (excludeCampaignId) {
      sql += ' AND campaign_id != ?';
      params.push(Number(excludeCampaignId));
    }
    const [rows] = await pool.query(sql, params);
    return rows[0] || null;
  }

  const store = readStore();
  return (
    store.campaigns.find(
      (c) =>
        c.status === 'Aktif' &&
        c.nama.trim().toLowerCase() === normalized &&
        (!excludeCampaignId || c.campaign_id !== Number(excludeCampaignId))
    ) || null
  );
}

async function createCampaign({ nama, deskripsi = '', tglMulai, tglSelesai, targetKpi, createdBy = 'mgr01' }) {
  const pool = getPool();
  if (pool) {
    const [result] = await pool.query(
      'INSERT INTO campaigns (nama, deskripsi, tgl_mulai, tgl_selesai, target_kpi, status, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [nama.trim(), deskripsi.trim(), tglMulai, tglSelesai, targetKpi.trim(), 'Aktif', createdBy]
    );
    return getCampaignById(result.insertId);
  }

  const store = readStore();
  const nextId = store.campaigns.length
    ? Math.max(...store.campaigns.map((c) => c.campaign_id)) + 1
    : 1;
  const now = new Date().toISOString();
  const newCampaign = {
    campaign_id: nextId,
    nama: nama.trim(),
    deskripsi: String(deskripsi || '').trim(),
    tgl_mulai: tglMulai,
    tgl_selesai: tglSelesai,
    target_kpi: targetKpi.trim(),
    status: 'Aktif',
    created_by: createdBy,
    created_at: now,
    updated_at: now
  };
  store.campaigns.push(newCampaign);
  writeStore(store);
  return {
    ...newCampaign,
    total_tasks: 0,
    completed_tasks: 0,
    active_tasks: 0
  };
}

async function updateCampaign(campaignId, { nama, deskripsi = '', tglMulai, tglSelesai, targetKpi }) {
  const id = Number(campaignId);
  const pool = getPool();
  if (pool) {
    const [result] = await pool.query(
      'UPDATE campaigns SET nama = ?, deskripsi = ?, tgl_mulai = ?, tgl_selesai = ?, target_kpi = ? WHERE campaign_id = ?',
      [nama.trim(), String(deskripsi || '').trim(), tglMulai, tglSelesai, targetKpi.trim(), id]
    );
    if (!result.affectedRows) return null;
    return getCampaignById(id);
  }

  const store = readStore();
  const idx = store.campaigns.findIndex((c) => c.campaign_id === id);
  if (idx === -1) return null;

  store.campaigns[idx] = {
    ...store.campaigns[idx],
    nama: nama.trim(),
    deskripsi: String(deskripsi || '').trim(),
    tgl_mulai: tglMulai,
    tgl_selesai: tglSelesai,
    target_kpi: targetKpi.trim(),
    updated_at: new Date().toISOString()
  };
  writeStore(store);
  return getCampaignById(id);
}

async function updateCampaignStatus(campaignId, status) {
  const id = Number(campaignId);
  const pool = getPool();
  if (pool) {
    const [result] = await pool.query('UPDATE campaigns SET status = ? WHERE campaign_id = ?', [status, id]);
    if (!result.affectedRows) return null;
    return getCampaignById(id);
  }

  const store = readStore();
  const idx = store.campaigns.findIndex((c) => c.campaign_id === id);
  if (idx === -1) return null;

  store.campaigns[idx].status = status;
  store.campaigns[idx].updated_at = new Date().toISOString();
  writeStore(store);
  return getCampaignById(id);
}

async function deleteCampaign(campaignId) {
  const id = Number(campaignId);
  const pool = getPool();
  if (pool) {
    const [result] = await pool.query('DELETE FROM campaigns WHERE campaign_id = ?', [id]);
    return result.affectedRows > 0;
  }

  const store = readStore();
  const prevLen = store.campaigns.length;
  store.campaigns = store.campaigns.filter((c) => c.campaign_id !== id);
  if (store.campaigns.length === prevLen) return false;

  // Bersihkan riwayat tugas selesai yang terikat setelah lolos validasi 0 tugas aktif
  store.content_tasks = store.content_tasks.filter((t) => t.campaign_id !== id);
  writeStore(store);
  return true;
}

module.exports = {
  searchCampaigns,
  getCampaignById,
  findActiveCampaignByName,
  createCampaign,
  updateCampaign,
  updateCampaignStatus,
  deleteCampaign
};
