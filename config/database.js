const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

const STORE_PATH = path.join(__dirname, '..', 'database', 'simkp_store.json');

const INITIAL_SEED = {
  campaigns: [
    {
      campaign_id: 1,
      nama: 'Promo Akhir Tahun 2026',
      deskripsi: 'Kampanye diskon penutupan tahun untuk seluruh kanal media sosial resmi.',
      tgl_mulai: '2026-11-15',
      tgl_selesai: '2026-12-31',
      target_kpi: '150.000 Impressions & 1.200 Klik Katalog',
      status: 'Aktif',
      created_by: 'mgr01',
      created_at: '2026-11-10T08:00:00.000Z',
      updated_at: '2026-11-10T08:00:00.000Z'
    },
    {
      campaign_id: 2,
      nama: 'Edukasi Produk Baru Q4',
      deskripsi: 'Serial konten edukasi fitur unggulan produk generasi terbaru untuk segmen B2B.',
      tgl_mulai: '2026-10-01',
      tgl_selesai: '2026-11-30',
      target_kpi: '80.000 Reach & 500 Leads Form',
      status: 'Aktif',
      created_by: 'mgr01',
      created_at: '2026-09-25T09:30:00.000Z',
      updated_at: '2026-09-25T09:30:00.000Z'
    },
    {
      campaign_id: 3,
      nama: 'Branding Kemerdekaan RI',
      deskripsi: 'Kampanye tematik bulan Agustus yang seluruh tugas kontennya telah rampung.',
      tgl_mulai: '2026-08-01',
      tgl_selesai: '2026-08-31',
      target_kpi: '100.000 Impressions & 3.000 Engagement',
      status: 'Nonaktif',
      created_by: 'mgr01',
      created_at: '2026-07-25T08:15:00.000Z',
      updated_at: '2026-09-01T17:00:00.000Z'
    }
  ],
  content_tasks: [
    {
      task_id: 101,
      campaign_id: 1,
      judul_tugas: 'Desain Carousel Teaser Diskon 12.12',
      platform: 'Instagram',
      assignee: 'Rina Putri',
      tenggat_waktu: '2026-12-05',
      status_tugas: 'Selesai'
    },
    {
      task_id: 102,
      campaign_id: 1,
      judul_tugas: 'Video Reels Unboxing Paket Bundling',
      platform: 'Instagram Reels',
      assignee: 'Dimas Pratama',
      tenggat_waktu: '2026-12-12',
      status_tugas: 'Dikerjakan'
    },
    {
      task_id: 103,
      campaign_id: 1,
      judul_tugas: 'Infografis Panduan Klaim Voucher',
      platform: 'LinkedIn',
      assignee: 'Rina Putri',
      tenggat_waktu: '2026-12-18',
      status_tugas: 'Menunggu Disetujui'
    },
    {
      task_id: 104,
      campaign_id: 2,
      judul_tugas: 'Artikel Carousel Studi Kasus Klien',
      platform: 'LinkedIn',
      assignee: 'Dimas Pratama',
      tenggat_waktu: '2026-10-25',
      status_tugas: 'Selesai'
    },
    {
      task_id: 105,
      campaign_id: 2,
      judul_tugas: 'Short Video Demo Fitur Otomasi',
      platform: 'TikTok',
      assignee: 'Rina Putri',
      tenggat_waktu: '2026-11-20',
      status_tugas: 'Revisi'
    },
    {
      task_id: 106,
      campaign_id: 3,
      judul_tugas: 'Poster Ucapan HUT RI ke-81',
      platform: 'Instagram',
      assignee: 'Rina Putri',
      tenggat_waktu: '2026-08-16',
      status_tugas: 'Selesai'
    }
  ],
  audit_logs: [
    {
      log_id: 1,
      actor_id: 'mgr01',
      actor_role: 'Manager',
      campaign_id: 1,
      action: 'SEED_INIT',
      detail: 'Inisialisasi data awal Modul 1 Manajemen Kampanye SIM-KP',
      created_at: '2026-11-10T08:00:00.000Z'
    }
  ],
  notifications: []
};

let mysqlPool = null;
let dbMode = 'JSON_STORE'; // Otomatis beralih ke 'MYSQL' apabila server MySQL aktif

async function initDatabase() {
  if (process.env.FORCE_JSON_DB !== 'true') {
    try {
      const pool = mysql.createPool({
        host: process.env.DB_HOST || '127.0.0.1',
        port: Number(process.env.DB_PORT || 3306),
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'simkp_db',
        waitForConnections: true,
        connectionLimit: 5,
        connectTimeout: 1500
      });
      await pool.query('SELECT 1');
      mysqlPool = pool;
      dbMode = 'MYSQL';
      console.log('[DB] Terhubung ke basis data MySQL (simkp_db)');
      return;
    } catch (_err) {
      dbMode = 'JSON_STORE';
    }
  }

  if (!fs.existsSync(STORE_PATH)) {
    resetJsonStore();
  }
  console.log(`[DB] Menggunakan penyimpanan persisten lokal (${STORE_PATH})`);
}

function readStore() {
  if (!fs.existsSync(STORE_PATH)) {
    resetJsonStore();
  }
  return JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
}

function writeStore(data) {
  fs.mkdirSync(path.dirname(STORE_PATH), { recursive: true });
  fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), 'utf8');
}

function resetJsonStore() {
  const clone = JSON.parse(JSON.stringify(INITIAL_SEED));
  writeStore(clone);
  return clone;
}

function getDbStatus() {
  return { mode: dbMode, mysqlConnected: Boolean(mysqlPool), storePath: STORE_PATH };
}

function getPool() {
  return mysqlPool;
}

module.exports = {
  initDatabase,
  readStore,
  writeStore,
  resetJsonStore,
  getDbStatus,
  getPool
};
