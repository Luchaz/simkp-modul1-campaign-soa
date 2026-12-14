/**
 * LAYER 3 (MICRO SERVICE LAYER): CampaignValidationService
 * Fungsi: Mengenkapsulasi aturan bisnis spesifik domain kampanye (Non-Agnostic):
 *         1. Validasi kelengkapan atribut wajib (nama, tglMulai, tglSelesai, targetKpi).
 *         2. Validasi konsistensi periode tanggal (tglSelesai >= tglMulai).
 *         3. Validasi keunikan nama kampanye aktif (mencegah duplikasi kampanye aktif -> 409).
 *         4. Validasi syarat penghapusan kampanye aman (activeTaskCount === 0 -> jika > 0 tolak 409).
 */

const campaignService = require('../entity/campaignService');
const contentTaskService = require('../entity/contentTaskService');

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

async function validateCampaignPayload(
  { nama, tglMulai, tglSelesai, targetKpi },
  { checkDuplicate = true, excludeCampaignId = null } = {}
) {
  const errors = [];

  if (!nama || !String(nama).trim()) {
    errors.push('Nama kampanye wajib diisi.');
  }
  if (!tglMulai || !ISO_DATE_REGEX.test(String(tglMulai))) {
    errors.push('Tanggal mulai wajib diisi dengan format YYYY-MM-DD.');
  }
  if (!tglSelesai || !ISO_DATE_REGEX.test(String(tglSelesai))) {
    errors.push('Tanggal selesai wajib diisi dengan format YYYY-MM-DD.');
  }
  if (!targetKpi || !String(targetKpi).trim()) {
    errors.push('Target KPI kampanye wajib diisi.');
  }

  // Validasi aturan batas tanggal (Boundary & Negative Rule): tglSelesai >= tglMulai
  if (
    tglMulai &&
    tglSelesai &&
    ISO_DATE_REGEX.test(String(tglMulai)) &&
    ISO_DATE_REGEX.test(String(tglSelesai))
  ) {
    const start = new Date(`${tglMulai}T00:00:00Z`);
    const end = new Date(`${tglSelesai}T00:00:00Z`);
    if (end < start) {
      errors.push('Periode tidak valid: Tanggal selesai tidak boleh mendahului tanggal mulai.');
    }
  }

  if (errors.length > 0) {
    return {
      isValid: false,
      statusCode: 400,
      message: errors[0],
      errors
    };
  }

  // Validasi duplikasi nama kampanye aktif (409 Conflict)
  if (checkDuplicate) {
    const duplicate = await campaignService.findActiveCampaignByName(nama, excludeCampaignId);
    if (duplicate) {
      return {
        isValid: false,
        statusCode: 409,
        message: `Nama kampanye "${nama.trim()}" sudah digunakan oleh kampanye aktif (ID: ${duplicate.campaign_id}).`,
        errors: [`Duplikasi nama kampanye aktif: ${nama.trim()}`]
      };
    }
  }

  return {
    isValid: true,
    statusCode: 200,
    message: 'Payload kampanye valid.',
    errors: []
  };
}

async function validateDeleteEligibility(campaignId) {
  const campaign = await campaignService.getCampaignById(campaignId);
  if (!campaign) {
    return {
      canDelete: false,
      statusCode: 404,
      activeTaskCount: 0,
      message: `Kampanye dengan ID ${campaignId} tidak ditemukan.`
    };
  }

  const activeTaskCount = await contentTaskService.countActiveTasksByCampaign(campaignId);
  if (activeTaskCount > 0) {
    return {
      canDelete: false,
      statusCode: 409,
      activeTaskCount,
      message: `Penghapusan ditolak: Kampanye "${campaign.nama}" masih memiliki ${activeTaskCount} tugas konten aktif.`
    };
  }

  return {
    canDelete: true,
    statusCode: 200,
    activeTaskCount: 0,
    campaign,
    message: 'Kampanye memenuhi syarat untuk dihapus dengan aman.'
  };
}

module.exports = {
  validateCampaignPayload,
  validateDeleteEligibility
};
