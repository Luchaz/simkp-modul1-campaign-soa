-- =========================================================================
-- SKEMA BASIS DATA SIM-KP (MODUL 1: MANAJEMEN KAMPANYE PEMASARAN)
-- Disusun oleh: Muhammad Naufal Fawwaz Ramadhan (NRP: 6026261022)
-- =========================================================================

CREATE DATABASE IF NOT EXISTS simkp_db;
USE simkp_db;

-- 1. Tabel Induk: campaigns (FR-CAM-01 s.d. FR-CAM-07)
CREATE TABLE IF NOT EXISTS campaigns (
    campaign_id INT AUTO_INCREMENT PRIMARY KEY,
    nama VARCHAR(150) NOT NULL,
    deskripsi TEXT,
    tgl_mulai DATE NOT NULL,
    tgl_selesai DATE NOT NULL,
    target_kpi VARCHAR(255) NOT NULL,
    status ENUM('Aktif', 'Nonaktif') NOT NULL DEFAULT 'Aktif',
    created_by VARCHAR(50) NOT NULL DEFAULT 'mgr01',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 2. Tabel Turunan: content_tasks (Relasi One-to-Many untuk FR-CAM-02, FR-CAM-03, FR-CAM-05, FR-CAM-07)
CREATE TABLE IF NOT EXISTS content_tasks (
    task_id INT AUTO_INCREMENT PRIMARY KEY,
    campaign_id INT NOT NULL,
    judul_tugas VARCHAR(150) NOT NULL,
    platform VARCHAR(50) NOT NULL DEFAULT 'Instagram',
    assignee VARCHAR(100) NOT NULL,
    tenggat_waktu DATE NOT NULL,
    status_tugas ENUM('To do', 'Dikerjakan', 'Menunggu Disetujui', 'Revisi', 'Disetujui', 'Selesai', 'Diarsipkan') NOT NULL DEFAULT 'To do',
    FOREIGN KEY (campaign_id) REFERENCES campaigns(campaign_id) ON DELETE CASCADE
);

-- 3. Tabel Utilitas: audit_logs & notifications
CREATE TABLE IF NOT EXISTS audit_logs (
    log_id INT AUTO_INCREMENT PRIMARY KEY,
    actor_id VARCHAR(50) NOT NULL,
    actor_role VARCHAR(30) NOT NULL,
    campaign_id INT NULL,
    action VARCHAR(100) NOT NULL,
    detail VARCHAR(255) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =========================================================================
-- DATA AWAL (SEED DATA) UNTUK DEMONSTRASI & PENGUJIAN
-- =========================================================================
INSERT INTO campaigns (campaign_id, nama, deskripsi, tgl_mulai, tgl_selesai, target_kpi, status, created_by) VALUES
(1, 'Promo Akhir Tahun 2026', 'Kampanye diskon penutupan tahun untuk seluruh kanal media sosial resmi.', '2026-11-15', '2026-12-31', '150.000 Impressions & 1.200 Klik Katalog', 'Aktif', 'mgr01'),
(2, 'Edukasi Produk Baru Q4', 'Serial konten edukasi fitur unggulan produk generasi terbaru untuk segmen B2B.', '2026-10-01', '2026-11-30', '80.000 Reach & 500 Leads Form', 'Aktif', 'mgr01'),
(3, 'Branding Kemerdekaan RI', 'Kampanye tematik bulan Agustus yang seluruh tugas kontennya telah rampung.', '2026-08-01', '2026-08-31', '100.000 Impressions & 3.000 Engagement', 'Nonaktif', 'mgr01');

INSERT INTO content_tasks (task_id, campaign_id, judul_tugas, platform, assignee, tenggat_waktu, status_tugas) VALUES
(101, 1, 'Desain Carousel Teaser Diskon 12.12', 'Instagram', 'Rina Putri', '2026-12-05', 'Selesai'),
(102, 1, 'Video Reels Unboxing Paket Bundling', 'Instagram Reels', 'Dimas Pratama', '2026-12-12', 'Dikerjakan'),
(103, 1, 'Infografis Panduan Klaim Voucher', 'LinkedIn', 'Rina Putri', '2026-12-18', 'Menunggu Disetujui'),
(104, 2, 'Artikel Carousel Studi Kasus Klien', 'LinkedIn', 'Dimas Pratama', '2026-10-25', 'Selesai'),
(105, 2, 'Short Video Demo Fitur Otomasi', 'TikTok', 'Rina Putri', '2026-11-20', 'Revisi'),
(106, 3, 'Poster Ucapan HUT RI ke-81', 'Instagram', 'Rina Putri', '2026-08-16', 'Selesai');
