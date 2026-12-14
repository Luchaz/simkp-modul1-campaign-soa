/**
 * CLIENT-SIDE SCRIPT — SIM-KP Modul 1 Manajemen Kampanye Pemasaran
 * Mengonsumsi layanan REST API 4-Layer SOA menggunakan Fetch API (async/await)
 */

const API_BASE = '/api/v1';
let pendingDeleteId = null;

function getActiveToken() {
  return document.getElementById('roleSwitcher').value;
}

function getAuthHeaders() {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${getActiveToken()}`
  };
}

function updateInspector(method, endpoint, statusCode, payload, ok) {
  const box = document.getElementById('apiInspector');
  document.getElementById('inspectorEndpoint').textContent =
    `Log Komunikasi REST API Terakhir: ${method} ${endpoint}`;
  document.getElementById('inspectorStatus').textContent =
    `HTTP ${statusCode} ${ok ? 'SUCCESS' : 'FAILED'}`;
  document.getElementById('inspectorPayload').textContent =
    JSON.stringify(payload, null, 2);
  box.classList.toggle('is-error', !ok);
}

function showBanner(type, statusCode, message) {
  const banner = document.getElementById('feedbackBanner');
  banner.className = `banner show ${type}`;
  document.getElementById('feedbackCode').textContent = `HTTP ${statusCode}`;
  document.getElementById('feedbackText').textContent = message;
}

function hideBanner() {
  document.getElementById('feedbackBanner').className = 'banner';
}

// 1. Memuat Daftar Kampanye (GET /api/v1/campaigns)
async function loadCampaigns() {
  const keyword = document.getElementById('searchInput').value.trim();
  const status = document.getElementById('statusFilter').value;
  const qs = new URLSearchParams();
  if (keyword) qs.set('keyword', keyword);
  if (status) qs.set('status', status);

  const endpoint = `${API_BASE}/campaigns${qs.toString() ? '?' + qs.toString() : ''}`;
  const response = await fetch(endpoint, { headers: getAuthHeaders() });
  const result = await response.json();

  updateInspector('GET', endpoint, response.status, result, response.ok);

  if (!response.ok) {
    showBanner('error', response.status, result.message || 'Gagal memuat daftar kampanye.');
    return;
  }

  renderCampaignTable(result.data || []);
}

function renderCampaignTable(campaigns) {
  const tbody = document.getElementById('campaignTableBody');
  document.getElementById('tableSummaryLabel').textContent = `Menampilkan ${campaigns.length} kampanye`;

  const aktifCount = campaigns.filter((c) => c.status === 'Aktif').length;
  const nonaktifCount = campaigns.filter((c) => c.status === 'Nonaktif').length;
  const totalTasks = campaigns.reduce((acc, c) => acc + Number(c.total_tasks || 0), 0);

  document.getElementById('metricTotal').textContent = campaigns.length;
  document.getElementById('metricAktif').textContent = aktifCount;
  document.getElementById('metricNonaktif').textContent = nonaktifCount;
  document.getElementById('metricTasks').textContent = totalTasks;

  if (!campaigns.length) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align:center; padding: 28px; color: #64748b;">
          Tidak ada kampanye yang sesuai dengan kriteria pencarian.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = campaigns
    .map((c) => {
      const total = Number(c.total_tasks || 0);
      const done = Number(c.completed_tasks || 0);
      const pct = total > 0 ? Math.round((done / total) * 100) : 0;
      const badgeClass = c.status === 'Aktif' ? 'badge-aktif' : 'badge-nonaktif';
      const nextStatus = c.status === 'Aktif' ? 'Nonaktif' : 'Aktif';

      return `
        <tr>
          <td><strong>#${c.campaign_id}</strong></td>
          <td>
            <div class="camp-title">${escapeHtml(c.nama)}</div>
            <div class="camp-desc">${escapeHtml(c.deskripsi || '-')}</div>
          </td>
          <td style="font-size: 12.5px; color: #334155;">
            ${escapeHtml(c.tgl_mulai)} <br/>s/d ${escapeHtml(c.tgl_selesai)}
          </td>
          <td style="font-size: 12.5px; font-weight: 600; color: #1e293b;">
            ${escapeHtml(c.target_kpi)}
          </td>
          <td>
            <div class="progress-wrap">
              <div class="progress-meta">
                <span>${done}/${total} Selesai</span>
                <span>${pct}%</span>
              </div>
              <div class="progress-bar">
                <div class="progress-fill" style="width: ${pct}%;"></div>
              </div>
            </div>
          </td>
          <td>
            <span class="badge ${badgeClass}">${escapeHtml(c.status)}</span>
          </td>
          <td>
            <div class="action-group">
              <button class="btn btn-sm btn-secondary" onclick="openDetailModal(${c.campaign_id})">Detail</button>
              <button class="btn btn-sm btn-secondary" onclick="openEditModal(${c.campaign_id})">Ubah</button>
              <button class="btn btn-sm btn-secondary" onclick="toggleStatus(${c.campaign_id}, '${nextStatus}')">${nextStatus}</button>
              <button class="btn btn-sm btn-secondary" onclick="exportReport(${c.campaign_id})">CSV</button>
              <button class="btn btn-sm btn-outline-danger" onclick="openDeleteModal(${c.campaign_id}, '${escapeJs(c.nama)}')">Hapus</button>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');
}

// 2. Membuat atau Memperbarui Kampanye (POST /api/v1/campaign-ops/create atau PUT /api/v1/campaigns/:id)
function openCreateModal() {
  document.getElementById('modalTitle').textContent = 'Buat Kampanye Pemasaran Baru';
  document.getElementById('editCampaignId').value = '';
  document.getElementById('campaignForm').reset();
  hideModalError('modalErrorBox');
  document.getElementById('campaignModal').classList.add('open');
}

async function openEditModal(campaignId) {
  const endpoint = `${API_BASE}/campaigns/${campaignId}`;
  const response = await fetch(endpoint, { headers: getAuthHeaders() });
  const result = await response.json();
  if (!response.ok) {
    showBanner('error', response.status, result.message);
    return;
  }
  const c = result.data;
  document.getElementById('modalTitle').textContent = `Ubah Detail Kampanye #${c.campaign_id}`;
  document.getElementById('editCampaignId').value = c.campaign_id;
  document.getElementById('inputNama').value = c.nama;
  document.getElementById('inputTglMulai').value = c.tgl_mulai;
  document.getElementById('inputTglSelesai').value = c.tgl_selesai;
  document.getElementById('inputTargetKpi').value = c.target_kpi;
  document.getElementById('inputDeskripsi').value = c.deskripsi || '';
  hideModalError('modalErrorBox');
  document.getElementById('campaignModal').classList.add('open');
}

function closeCampaignModal() {
  document.getElementById('campaignModal').classList.remove('open');
}

document.getElementById('campaignForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const editId = document.getElementById('editCampaignId').value;
  const payload = {
    nama: document.getElementById('inputNama').value,
    tglMulai: document.getElementById('inputTglMulai').value,
    tglSelesai: document.getElementById('inputTglSelesai').value,
    targetKpi: document.getElementById('inputTargetKpi').value,
    deskripsi: document.getElementById('inputDeskripsi').value
  };

  const isEdit = Boolean(editId);
  const method = isEdit ? 'PUT' : 'POST';
  const endpoint = isEdit
    ? `${API_BASE}/campaigns/${editId}`
    : `${API_BASE}/campaign-ops/create`;

  const response = await fetch(endpoint, {
    method,
    headers: getAuthHeaders(),
    body: JSON.stringify(payload)
  });
  const result = await response.json();

  updateInspector(method, endpoint, response.status, result, response.ok);

  if (!response.ok) {
    const errText = `[HTTP ${response.status}] ${result.message || 'Permintaan ditolak oleh server.'}`;
    showModalError('modalErrorBox', errText);
    showBanner('error', response.status, result.message || 'Validasi kampanye gagal.');
    return;
  }

  closeCampaignModal();
  showBanner('success', response.status, result.message);
  await loadCampaigns();
});

// 3. Melihat Detail Kampanye & Tugas Konten Turunan (GET /api/v1/campaigns/:id)
async function openDetailModal(campaignId) {
  const endpoint = `${API_BASE}/campaigns/${campaignId}`;
  const response = await fetch(endpoint, { headers: getAuthHeaders() });
  const result = await response.json();
  updateInspector('GET', endpoint, response.status, result, response.ok);

  if (!response.ok) {
    showBanner('error', response.status, result.message);
    return;
  }

  const c = result.data;
  document.getElementById('detailTitle').textContent = `Detail Kampanye #${c.campaign_id} — ${c.nama}`;
  const tasksRows = (c.tasks || []).length
    ? c.tasks
        .map(
          (t) => `
          <tr>
            <td>#${t.task_id}</td>
            <td><strong>${escapeHtml(t.judul_tugas)}</strong></td>
            <td>${escapeHtml(t.platform)}</td>
            <td>${escapeHtml(t.assignee)}</td>
            <td>${escapeHtml(t.status_tugas)}</td>
          </tr>`
        )
        .join('')
    : `<tr><td colspan="5" style="text-align:center; color:#64748b;">Belum ada tugas konten pada kampanye ini.</td></tr>`;

  document.getElementById('detailBody').innerHTML = `
    <p style="margin-bottom:8px;"><strong>Periode:</strong> ${escapeHtml(c.tgl_mulai)} s/d ${escapeHtml(c.tgl_selesai)} &nbsp;|&nbsp; <strong>Status:</strong> ${escapeHtml(c.status)}</p>
    <p style="margin-bottom:8px;"><strong>Target KPI:</strong> ${escapeHtml(c.target_kpi)}</p>
    <p style="margin-bottom:14px; color:#475569;"><strong>Deskripsi:</strong> ${escapeHtml(c.deskripsi || '-')}</p>
    <div style="font-weight:700; font-size:13px; margin-bottom:6px;">Daftar Tugas Konten Turunan (${(c.tasks || []).length} Tugas):</div>
    <div class="task-list-mini">
      <table>
        <thead>
          <tr><th>ID</th><th>Judul Tugas</th><th>Kanal</th><th>Assignee</th><th>Status</th></tr>
        </thead>
        <tbody>${tasksRows}</tbody>
      </table>
    </div>
  `;
  document.getElementById('detailModal').classList.add('open');
}

function closeDetailModal() {
  document.getElementById('detailModal').classList.remove('open');
}

// 4. Mengubah Status Siklus Kampanye (PATCH /api/v1/campaigns/:id/status)
async function toggleStatus(campaignId, nextStatus) {
  const endpoint = `${API_BASE}/campaigns/${campaignId}/status`;
  const response = await fetch(endpoint, {
    method: 'PATCH',
    headers: getAuthHeaders(),
    body: JSON.stringify({ status: nextStatus })
  });
  const result = await response.json();
  updateInspector('PATCH', endpoint, response.status, result, response.ok);

  if (!response.ok) {
    showBanner('error', response.status, result.message);
    return;
  }
  showBanner('success', response.status, result.message);
  await loadCampaigns();
}

// 5. Penghapusan Kampanye Aman / Safe Delete (DELETE /api/v1/campaign-ops/:id)
function openDeleteModal(campaignId, nama) {
  pendingDeleteId = campaignId;
  document.getElementById('deleteCampaignName').textContent = `"${nama}" (#${campaignId})`;
  hideModalError('deleteModalError');
  document.getElementById('deleteModal').classList.add('open');
}

function closeDeleteModal() {
  document.getElementById('deleteModal').classList.remove('open');
  pendingDeleteId = null;
}

document.getElementById('btnConfirmDelete').addEventListener('click', async () => {
  if (!pendingDeleteId) return;
  const endpoint = `${API_BASE}/campaign-ops/${pendingDeleteId}`;
  const response = await fetch(endpoint, {
    method: 'DELETE',
    headers: getAuthHeaders()
  });
  const result = await response.json();
  updateInspector('DELETE', endpoint, response.status, result, response.ok);

  if (!response.ok) {
    showModalError('deleteModalError', `[HTTP ${response.status}] ${result.message}`);
    showBanner('error', response.status, result.message);
    return;
  }

  closeDeleteModal();
  showBanner('success', response.status, result.message);
  await loadCampaigns();
});

// 6. Ekspor Laporan Kampanye (POST /api/v1/campaign-ops/:id/export)
async function exportReport(campaignId) {
  const endpoint = `${API_BASE}/campaign-ops/${campaignId}/export`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ format: 'CSV' })
  });
  const result = await response.json();
  updateInspector('POST', endpoint, response.status, result, response.ok);

  if (!response.ok) {
    showBanner('error', response.status, result.message);
    return;
  }

  // Unduh berkas CSV di sisi klien
  const blob = new Blob([result.data.content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = result.data.fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);

  showBanner('success', response.status, `${result.message} (${result.data.fileName})`);
}

function showModalError(id, msg) {
  const el = document.getElementById(id);
  el.textContent = msg;
  el.classList.add('show');
}

function hideModalError(id) {
  const el = document.getElementById(id);
  el.textContent = '';
  el.classList.remove('show');
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeJs(str) {
  return String(str ?? '').replace(/'/g, "\\'");
}

// Event Listeners
document.getElementById('btnOpenCreate').addEventListener('click', openCreateModal);
document.getElementById('btnFilter').addEventListener('click', loadCampaigns);
document.getElementById('searchInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') loadCampaigns();
});
document.getElementById('roleSwitcher').addEventListener('change', (e) => {
  const opt = e.target.options[e.target.selectedIndex];
  const name = opt.getAttribute('data-name');
  const role = opt.getAttribute('data-role');
  document.getElementById('userLabel').textContent = `${name} (${role})`;
  document.getElementById('userAvatar').textContent = name
    .split(' ')
    .map((n) => n[0])
    .join('');
  showBanner('success', 200, `Sesi beralih ke peran ${role} (${name}).`);
  loadCampaigns();
});

// Inisialisasi awal saat halaman dibuka (mendukung pemicu skenario demo otomatis via query param)
(async function initApp() {
  await loadCampaigns();
  const demo = new URLSearchParams(window.location.search).get('demo');
  if (demo === 'success') {
    openCreateModal();
    document.getElementById('inputNama').value = 'Kampanye Ramadhan 2027';
    document.getElementById('inputTglMulai').value = '2027-02-15';
    document.getElementById('inputTglSelesai').value = '2027-03-25';
    document.getElementById('inputTargetKpi').value = '250.000 Reach & 2.000 Konversi';
    document.getElementById('inputDeskripsi').value = 'Kampanye promosi paket spesial Ramadhan lintas kanal digital.';
    document.getElementById('campaignForm').requestSubmit();
  } else if (demo === 'failed_date') {
    openCreateModal();
    document.getElementById('inputNama').value = 'Kampanye Flash Sale Q1';
    document.getElementById('inputTglMulai').value = '2027-04-20';
    document.getElementById('inputTglSelesai').value = '2027-04-05';
    document.getElementById('inputTargetKpi').value = '90.000 Impressions';
    document.getElementById('inputDeskripsi').value = 'Uji skenario gagal tanggal selesai mendahului tanggal mulai.';
    document.getElementById('campaignForm').requestSubmit();
  } else if (demo === 'failed_delete') {
    openDeleteModal(1, 'Promo Akhir Tahun 2026');
    document.getElementById('btnConfirmDelete').click();
  }
})();
