# SIM-KP — Modul 1: Manajemen Kampanye Pemasaran (4-Layer SOA Implementation)

Repositori ini merupakan implementasi *Server-Side* (**Node.js + Express.js**) dan *Client-Side Web Application* berbasis **Service-Oriented Architecture (SOA)** untuk memenuhi **Tugas UAS Pengembangan dan Penerapan Sistem (PPS)**.

- **Nama Mahasiswa:** Muhammad Naufal Fawwaz Ramadhan
- **NRP:** `6026261022`
- **Departemen:** Sistem Informasi — Institut Teknologi Sepuluh Nopember (ITS)
- **Modul Tanggung Jawab:** Modul 1 — Manajemen Kampanye Pemasaran (`FR-CAM-01` s.d. `FR-CAM-07`)

---

## Arsitektur 4 Lapisan SOA (4-Layer SOA Architecture)

1. **Task Service Layer (`services/task/campaignManagementService.js`)**  
   Pengendali orkestrasi komposit (*composition controller*) untuk proses bisnis lintas layanan: pembuatan kampanye tervalidasi (`POST /api/v1/campaign-ops/create`), penghapusan kampanye aman dengan pemeriksaan tugas aktif (`DELETE /api/v1/campaign-ops/:campaignId`), dan ekspor laporan kampanye (`POST /api/v1/campaign-ops/:campaignId/export`).
2. **Micro Service Layer (`services/micro/campaignValidationService.js`)**  
   Layanan aturan bisnis spesifik domain (*non-agnostic*) untuk validasi kelengkapan kolom wajib, konsistensi rentang tanggal (`tglSelesai >= tglMulai`), pencegahan duplikasi kampanye aktif, serta pemeriksaan kelayakan hapus (`activeTaskCount === 0`).
3. **Entity Service Layer (`services/entity/campaignService.js`, `contentTaskService.js`)**  
   Layanan CRUD entitas inti yang bersifat *stateless* dan *reusable* (*agnostic*) atas tabel `campaigns` dan `content_tasks`.
4. **Utility Service Layer (`services/utility/authService.js`, `reportDocumentService.js`, `notificationAuditService.js`)**  
   Layanan teknis pendukung lintas modul untuk verifikasi sesi RBAC (*Manager* vs *Creator*), penyusunan berkas laporan `CSV`/`PDF`, pengiriman notifikasi, dan pencatatan *Audit Log*.

---

## Cara Menjalankan Proyek

1. **Instalasi Dependensi:**
   ```bash
   npm install
   ```
2. **Opsional — Konfigurasi Basis Data MySQL:**
   - Impor berkas `database/schema_simkp.sql` ke MySQL (`simkp_db`).
   - Apabila layanan MySQL lokal tidak aktif, aplikasi secara otomatis beralih menggunakan penyimpanan persisten lokal (`database/simkp_store.json`) dengan data awal (*seed*) yang identik sehingga dapat langsung dijalankan tanpa kendala.
3. **Menjalankan Server SOA & Web Client:**
   ```bash
   npm start
   ```
   - **Client-Side Web App:** `http://localhost:3000/index.html`
   - **REST API Testing Console:** `http://localhost:3000/api-tester.html`
4. **Menjalankan Pengujian Otomatis (8 Skenario SUCCESS & FAILED):**
   ```bash
   npm test
   ```
5. **Koleksi Postman:**
   Impor berkas `postman/SIMKP_Modul1_Kampanye_SOA.postman_collection.json` ke aplikasi Postman Desktop.
