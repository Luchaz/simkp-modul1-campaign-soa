/**
 * LAYER 1 (UTILITY SERVICE LAYER): ReportDocumentService
 * Fungsi: Menyusun dokumen laporan ringkasan kampanye beserta rekapitulasi
 *         tugas konten turunan ke dalam format CSV atau ringkasan teks PDF.
 */

function generateCampaignReport({ campaignData, tasks = [], format = 'CSV' }) {
  const normalizedFormat = String(format || 'CSV').toUpperCase();
  if (!['CSV', 'PDF'].includes(normalizedFormat)) {
    const err = new Error('Format dokumen tidak didukung. Gunakan CSV atau PDF.');
    err.statusCode = 400;
    throw err;
  }

  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status_tugas === 'Selesai').length;
  const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const safeSlug = String(campaignData.nama || `Kampanye_${campaignData.campaign_id}`)
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '');

  const fileName = `Laporan_Kampanye_${campaignData.campaign_id}_${safeSlug}.${normalizedFormat.toLowerCase()}`;

  const csvHeader = [
    `"LAPORAN KAMPANYE PEMASARAN - SIM-KP"`,
    `"ID Kampanye","${campaignData.campaign_id}"`,
    `"Nama Kampanye","${campaignData.nama}"`,
    `"Periode","${campaignData.tgl_mulai} s/d ${campaignData.tgl_selesai}"`,
    `"Status Siklus","${campaignData.status}"`,
    `"Target KPI","${campaignData.target_kpi}"`,
    `"Progres Tugas","${completedTasks}/${totalTasks} Selesai (${completionRate}%)"`,
    `""`,
    `"ID Tugas","Judul Tugas Konten","Platform","Assignee","Tenggat Waktu","Status Tugas"`
  ];

  const csvRows = tasks.map(
    (t) =>
      `"${t.task_id}","${String(t.judul_tugas).replace(/"/g, '""')}","${t.platform || '-'}","${
        t.assignee || '-'
      }","${t.tenggat_waktu || '-'}","${t.status_tugas}"`
  );

  const content = csvHeader.concat(csvRows).join('\n');

  return {
    fileName,
    format: normalizedFormat,
    mimeType: normalizedFormat === 'CSV' ? 'text/csv; charset=utf-8' : 'application/pdf',
    summary: {
      campaignId: campaignData.campaign_id,
      campaignName: campaignData.nama,
      totalTasks,
      completedTasks,
      completionRate: `${completionRate}%`
    },
    content
  };
}

module.exports = {
  generateCampaignReport
};
