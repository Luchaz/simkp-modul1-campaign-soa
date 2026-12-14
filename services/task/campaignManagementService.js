/**
 * LAYER 4 (TASK SERVICE LAYER / COMPOSITION CONTROLLER): CampaignManagementService
 * Fungsi: Mengorkestrasi proses bisnis komposit lintas layanan bawahan (underlying services)
 *         dengan tingkat kohesi fungsional tinggi dan kopling data rendah:
 *         1. createValidatedCampaign (FR-CAM-01):
 *            AuthService -> CampaignValidationService -> CampaignService -> NotificationAuditService
 *         2. safeDeleteCampaign (FR-CAM-05):
 *            AuthService -> CampaignValidationService (via ContentTaskService) -> CampaignService -> NotificationAuditService
 *         3. exportCampaignReport (FR-CAM-07):
 *            AuthService -> CampaignService -> ContentTaskService -> ReportDocumentService -> NotificationAuditService
 */

const campaignValidationService = require('../micro/campaignValidationService');
const campaignService = require('../entity/campaignService');
const contentTaskService = require('../entity/contentTaskService');
const reportDocumentService = require('../utility/reportDocumentService');
const notificationAuditService = require('../utility/notificationAuditService');

async function createValidatedCampaign(payload, actorUser) {
  // Step 1: Panggil Micro Service (CampaignValidationService) untuk validasi atribut, tanggal, & duplikasi
  const validation = await campaignValidationService.validateCampaignPayload(payload, {
    checkDuplicate: true
  });

  if (!validation.isValid) {
    return {
      success: false,
      statusCode: validation.statusCode,
      message: validation.message,
      errors: validation.errors
    };
  }

  // Step 2: Panggil Entity Service (CampaignService) untuk menyimpan entitas kampanye baru (status default: Aktif)
  const createdCampaign = await campaignService.createCampaign({
    nama: payload.nama,
    deskripsi: payload.deskripsi,
    tglMulai: payload.tglMulai,
    tglSelesai: payload.tglSelesai,
    targetKpi: payload.targetKpi,
    createdBy: actorUser.userId
  });

  // Step 3: Panggil Utility Service (NotificationAuditService) untuk rekam audit log & kirim notifikasi tim Creator
  const auditLog = await notificationAuditService.recordAuditLog({
    actorId: actorUser.userId,
    actorRole: actorUser.role,
    campaignId: createdCampaign.campaign_id,
    action: 'CREATE_VALIDATED_CAMPAIGN',
    detail: `Membuat kampanye baru "${createdCampaign.nama}" (${createdCampaign.tgl_mulai} s/d ${createdCampaign.tgl_selesai})`
  });

  const notification = await notificationAuditService.sendNotification({
    recipientRole: 'Creator',
    campaignId: createdCampaign.campaign_id,
    message: `Kampanye baru "${createdCampaign.nama}" telah aktif. Silakan mulai inisiasi tugas konten.`
  });

  return {
    success: true,
    statusCode: 201,
    message: 'Kampanye pemasaran berhasil dibuat, divalidasi, dan dinotifikasikan ke tim Creator.',
    data: {
      campaign: createdCampaign,
      orchestrationMeta: {
        validatedBy: 'CampaignValidationService',
        persistedBy: 'CampaignService',
        auditLogId: auditLog.log_id || auditLog.logId,
        notificationStatus: notification.status
      }
    }
  };
}

async function safeDeleteCampaign(campaignId, actorUser) {
  // Step 1: Panggil Micro Service (CampaignValidationService -> ContentTaskService) untuk cek tugas aktif
  const check = await campaignValidationService.validateDeleteEligibility(campaignId);
  if (!check.canDelete) {
    return {
      success: false,
      statusCode: check.statusCode,
      message: check.message,
      data: { campaignId: Number(campaignId), activeTaskCount: check.activeTaskCount }
    };
  }

  // Step 2: Panggil Entity Service (CampaignService) untuk menghapus kampanye yang aman (0 tugas aktif)
  await campaignService.deleteCampaign(campaignId);

  // Step 3: Panggil Utility Service (NotificationAuditService) untuk rekam jejak penghapusan aman
  const auditLog = await notificationAuditService.recordAuditLog({
    actorId: actorUser.userId,
    actorRole: actorUser.role,
    campaignId: Number(campaignId),
    action: 'SAFE_DELETE_CAMPAIGN',
    detail: `Menghapus kampanye "${check.campaign.nama}" setelah diverifikasi 0 tugas aktif.`
  });

  return {
    success: true,
    statusCode: 200,
    message: `Kampanye "${check.campaign.nama}" berhasil dihapus dengan aman.`,
    data: {
      deletedCampaignId: Number(campaignId),
      deletedCampaignName: check.campaign.nama,
      auditLogId: auditLog.log_id || auditLog.logId
    }
  };
}

async function exportCampaignReport(campaignId, format = 'CSV', actorUser) {
  // Step 1: Panggil Entity Service (CampaignService) untuk mengambil data induk kampanye
  const campaign = await campaignService.getCampaignById(campaignId);
  if (!campaign) {
    return {
      success: false,
      statusCode: 404,
      message: `Kampanye dengan ID ${campaignId} tidak ditemukan.`
    };
  }

  // Step 2: Panggil Entity Service (ContentTaskService) untuk mengambil seluruh tugas konten turunan
  const tasks = await contentTaskService.getTasksByCampaign(campaignId);
  if (!tasks.length) {
    return {
      success: false,
      statusCode: 400,
      message: `Ekspor dibatalkan: Kampanye "${campaign.nama}" belum memiliki data tugas konten untuk diekspor.`
    };
  }

  // Step 3: Panggil Utility Service (ReportDocumentService) untuk men-generate dokumen laporan CSV / PDF
  let reportDoc;
  try {
    reportDoc = reportDocumentService.generateCampaignReport({
      campaignData: campaign,
      tasks,
      format
    });
  } catch (err) {
    return {
      success: false,
      statusCode: err.statusCode || 400,
      message: err.message
    };
  }

  // Step 4: Panggil Utility Service (NotificationAuditService) untuk rekam audit ekspor laporan
  await notificationAuditService.recordAuditLog({
    actorId: actorUser.userId,
    actorRole: actorUser.role,
    campaignId: Number(campaignId),
    action: `EXPORT_REPORT_${reportDoc.format}`,
    detail: `Mengekspor laporan kampanye "${campaign.nama}" (${tasks.length} tugas).`
  });

  return {
    success: true,
    statusCode: 200,
    message: `Laporan kampanye "${campaign.nama}" berhasil disusun dalam format ${reportDoc.format}.`,
    data: reportDoc
  };
}

module.exports = {
  createValidatedCampaign,
  safeDeleteCampaign,
  exportCampaignReport
};
