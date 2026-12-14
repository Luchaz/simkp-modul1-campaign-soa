const express = require('express');
const router = express.Router();

const { resetJsonStore, getDbStatus } = require('../config/database');
const authService = require('../services/utility/authService');
const reportDocumentService = require('../services/utility/reportDocumentService');
const notificationAuditService = require('../services/utility/notificationAuditService');
const campaignService = require('../services/entity/campaignService');
const contentTaskService = require('../services/entity/contentTaskService');
const campaignValidationService = require('../services/micro/campaignValidationService');
const campaignManagementService = require('../services/task/campaignManagementService');

const { authenticateMiddleware, authorizeManagerMiddleware } = authService;

// ============================================================================
// UTILITY ENDPOINTS (AuthService, ReportDocumentService, NotificationAuditService)
// ============================================================================

// 1. POST /api/v1/auth/verify — Verify User Token & Role
router.post('/api/v1/auth/verify', (req, res) => {
  const headerToken = req.headers['authorization'];
  const bodyToken = req.body && req.body.token ? `Bearer ${req.body.token}` : null;
  const result = authService.verifyToken(headerToken || bodyToken);

  if (!result.isValid) {
    return res.status(result.statusCode).json({
      success: false,
      statusCode: result.statusCode,
      message: result.message
    });
  }

  return res.status(200).json({
    success: true,
    statusCode: 200,
    message: 'Sesi pengguna valid.',
    data: {
      userId: result.user.userId,
      name: result.user.name,
      role: result.user.role,
      isValid: true
    }
  });
});

// 12. POST /api/v1/documents/report — Generate Report File (Utility Service)
router.post('/api/v1/documents/report', authenticateMiddleware, (req, res) => {
  const { campaignData, tasks = [], format = 'CSV' } = req.body;
  if (!campaignData || !campaignData.campaign_id) {
    return res.status(400).json({
      success: false,
      statusCode: 400,
      message: 'Parameter campaignData wajib disertakan.'
    });
  }
  try {
    const doc = reportDocumentService.generateCampaignReport({ campaignData, tasks, format });
    return res.status(200).json({
      success: true,
      statusCode: 200,
      message: 'Dokumen laporan berhasil digenerate.',
      data: doc
    });
  } catch (err) {
    return res.status(err.statusCode || 400).json({
      success: false,
      statusCode: err.statusCode || 400,
      message: err.message
    });
  }
});

// 13. POST /api/v1/notifications — Send Internal Notification (Utility Service)
router.post('/api/v1/notifications', authenticateMiddleware, async (req, res) => {
  const { recipientRole, campaignId, message } = req.body;
  if (!recipientRole || !message) {
    return res.status(400).json({
      success: false,
      statusCode: 400,
      message: 'Parameter recipientRole dan message wajib diisi.'
    });
  }
  const notice = await notificationAuditService.sendNotification({ recipientRole, campaignId, message });
  return res.status(201).json({
    success: true,
    statusCode: 201,
    message: 'Notifikasi berhasil dikirim.',
    data: notice
  });
});

// 14. POST /api/v1/audit-logs — Record Audit Log (Utility Service)
router.post('/api/v1/audit-logs', authenticateMiddleware, async (req, res) => {
  const { actorId, campaignId, action, detail } = req.body;
  if (!action) {
    return res.status(400).json({
      success: false,
      statusCode: 400,
      message: 'Parameter action wajib diisi untuk pencatatan audit log.'
    });
  }
  const log = await notificationAuditService.recordAuditLog({
    actorId: actorId || req.user.userId,
    actorRole: req.user.role,
    campaignId,
    action,
    detail
  });
  return res.status(201).json({
    success: true,
    statusCode: 201,
    message: 'Audit log berhasil direkam.',
    data: log
  });
});

router.get('/api/v1/audit-logs', authenticateMiddleware, async (_req, res) => {
  const logs = await notificationAuditService.listAuditLogs();
  return res.status(200).json({
    success: true,
    statusCode: 200,
    data: logs
  });
});

// ============================================================================
// ENTITY SERVICE ENDPOINTS (CampaignService & ContentTaskService)
// ============================================================================

// 2. GET /api/v1/campaigns — Search & List Campaigns (FR-CAM-02)
router.get('/api/v1/campaigns', authenticateMiddleware, async (req, res) => {
  try {
    const { keyword = '', status = '', page = 1 } = req.query;
    const rows = await campaignService.searchCampaigns({ keyword, status, page });
    return res.status(200).json({
      success: true,
      statusCode: 200,
      message: 'Daftar kampanye berhasil dimuat.',
      count: rows.length,
      data: rows
    });
  } catch (err) {
    return res.status(500).json({ success: false, statusCode: 500, message: err.message });
  }
});

// 3. GET /api/v1/campaigns/:campaignId — Get Campaign Detail (FR-CAM-03)
router.get('/api/v1/campaigns/:campaignId', authenticateMiddleware, async (req, res) => {
  try {
    const campaign = await campaignService.getCampaignById(req.params.campaignId);
    if (!campaign) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        message: `Kampanye dengan ID ${req.params.campaignId} tidak ditemukan.`
      });
    }
    const tasks = await contentTaskService.getTasksByCampaign(
      req.params.campaignId,
      req.query.statusTugas || ''
    );
    return res.status(200).json({
      success: true,
      statusCode: 200,
      message: 'Detail kampanye beserta daftar tugas turunan berhasil dimuat.',
      data: {
        ...campaign,
        tasks
      }
    });
  } catch (err) {
    return res.status(500).json({ success: false, statusCode: 500, message: err.message });
  }
});

// 4. POST /api/v1/campaigns — Create Campaign Entity (FR-CAM-01)
router.post('/api/v1/campaigns', authenticateMiddleware, authorizeManagerMiddleware, async (req, res) => {
  try {
    const validation = await campaignValidationService.validateCampaignPayload(req.body);
    if (!validation.isValid) {
      return res.status(validation.statusCode).json({
        success: false,
        statusCode: validation.statusCode,
        message: validation.message,
        errors: validation.errors
      });
    }
    const created = await campaignService.createCampaign({
      ...req.body,
      createdBy: req.user.userId
    });
    return res.status(201).json({
      success: true,
      statusCode: 201,
      message: 'Entitas kampanye berhasil disimpan.',
      data: created
    });
  } catch (err) {
    return res.status(500).json({ success: false, statusCode: 500, message: err.message });
  }
});

// 5. PUT /api/v1/campaigns/:campaignId — Update Campaign Detail (FR-CAM-04)
router.put('/api/v1/campaigns/:campaignId', authenticateMiddleware, authorizeManagerMiddleware, async (req, res) => {
  try {
    const existing = await campaignService.getCampaignById(req.params.campaignId);
    if (!existing) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        message: `Kampanye dengan ID ${req.params.campaignId} tidak ditemukan.`
      });
    }
    const validation = await campaignValidationService.validateCampaignPayload(req.body, {
      checkDuplicate: true,
      excludeCampaignId: req.params.campaignId
    });
    if (!validation.isValid) {
      return res.status(validation.statusCode).json({
        success: false,
        statusCode: validation.statusCode,
        message: validation.message,
        errors: validation.errors
      });
    }
    const updated = await campaignService.updateCampaign(req.params.campaignId, req.body);
    await notificationAuditService.recordAuditLog({
      actorId: req.user.userId,
      actorRole: req.user.role,
      campaignId: req.params.campaignId,
      action: 'UPDATE_CAMPAIGN',
      detail: `Memperbarui detail kampanye "${updated.nama}".`
    });
    return res.status(200).json({
      success: true,
      statusCode: 200,
      message: 'Detail kampanye berhasil diperbarui.',
      data: updated
    });
  } catch (err) {
    return res.status(500).json({ success: false, statusCode: 500, message: err.message });
  }
});

// 6. PATCH /api/v1/campaigns/:campaignId/status — Update Campaign Status (FR-CAM-06)
router.patch(
  '/api/v1/campaigns/:campaignId/status',
  authenticateMiddleware,
  authorizeManagerMiddleware,
  async (req, res) => {
    try {
      const { status } = req.body;
      if (!['Aktif', 'Nonaktif'].includes(status)) {
        return res.status(400).json({
          success: false,
          statusCode: 400,
          message: 'Nilai status tidak valid. Pilih Aktif atau Nonaktif.'
        });
      }
      const updated = await campaignService.updateCampaignStatus(req.params.campaignId, status);
      if (!updated) {
        return res.status(404).json({
          success: false,
          statusCode: 404,
          message: `Kampanye dengan ID ${req.params.campaignId} tidak ditemukan.`
        });
      }
      await notificationAuditService.recordAuditLog({
        actorId: req.user.userId,
        actorRole: req.user.role,
        campaignId: req.params.campaignId,
        action: 'UPDATE_STATUS',
        detail: `Mengubah status kampanye "${updated.nama}" menjadi ${status}.`
      });
      return res.status(200).json({
        success: true,
        statusCode: 200,
        message: `Status kampanye berhasil diubah menjadi ${status}.`,
        data: updated
      });
    } catch (err) {
      return res.status(500).json({ success: false, statusCode: 500, message: err.message });
    }
  }
);

// 7. DELETE /api/v1/campaigns/:campaignId — Delete Campaign Entity
router.delete(
  '/api/v1/campaigns/:campaignId',
  authenticateMiddleware,
  authorizeManagerMiddleware,
  async (req, res) => {
    try {
      const deleted = await campaignService.deleteCampaign(req.params.campaignId);
      if (!deleted) {
        return res.status(404).json({
          success: false,
          statusCode: 404,
          message: `Kampanye dengan ID ${req.params.campaignId} tidak ditemukan.`
        });
      }
      return res.status(200).json({
        success: true,
        statusCode: 200,
        message: 'Entitas kampanye berhasil dihapus.'
      });
    } catch (err) {
      return res.status(500).json({ success: false, statusCode: 500, message: err.message });
    }
  }
);

// 8. GET /api/v1/tasks — Get Campaign Tasks (ContentTaskService - FR-CAM-03)
router.get('/api/v1/tasks', authenticateMiddleware, async (req, res) => {
  try {
    const { campaignId, statusTugas = '' } = req.query;
    if (!campaignId) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        message: 'Query parameter campaignId wajib disertakan.'
      });
    }
    const tasks = await contentTaskService.getTasksByCampaign(campaignId, statusTugas);
    return res.status(200).json({
      success: true,
      statusCode: 200,
      count: tasks.length,
      data: tasks
    });
  } catch (err) {
    return res.status(500).json({ success: false, statusCode: 500, message: err.message });
  }
});

// 9. GET /api/v1/tasks/active-count/:campaignId — Count Active Tasks (ContentTaskService)
router.get('/api/v1/tasks/active-count/:campaignId', authenticateMiddleware, async (req, res) => {
  try {
    const campaign = await campaignService.getCampaignById(req.params.campaignId);
    if (!campaign) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        message: `Kampanye dengan ID ${req.params.campaignId} tidak ditemukan.`
      });
    }
    const activeTaskCount = await contentTaskService.countActiveTasksByCampaign(req.params.campaignId);
    return res.status(200).json({
      success: true,
      statusCode: 200,
      data: {
        campaignId: Number(req.params.campaignId),
        activeTaskCount
      }
    });
  } catch (err) {
    return res.status(500).json({ success: false, statusCode: 500, message: err.message });
  }
});

// ============================================================================
// MICRO SERVICE ENDPOINTS (CampaignValidationService)
// ============================================================================

// 10. POST /api/v1/validations/campaign — Validate Campaign Rules
router.post('/api/v1/validations/campaign', authenticateMiddleware, async (req, res) => {
  const result = await campaignValidationService.validateCampaignPayload(req.body);
  return res.status(result.statusCode).json({
    success: result.isValid,
    statusCode: result.statusCode,
    isValid: result.isValid,
    message: result.message,
    errors: result.errors
  });
});

// 11. GET /api/v1/validations/delete/:campaignId — Verify Delete Rules
router.get('/api/v1/validations/delete/:campaignId', authenticateMiddleware, async (req, res) => {
  const result = await campaignValidationService.validateDeleteEligibility(req.params.campaignId);
  return res.status(result.statusCode).json({
    success: result.canDelete,
    statusCode: result.statusCode,
    canDelete: result.canDelete,
    activeTaskCount: result.activeTaskCount,
    message: result.message
  });
});

// ============================================================================
// TASK SERVICE ENDPOINTS / ORCHESTRATOR (CampaignManagementService)
// ============================================================================

// 15. POST /api/v1/campaign-ops/create — Orchestrated Create Validated Campaign (FR-CAM-01)
router.post(
  '/api/v1/campaign-ops/create',
  authenticateMiddleware,
  authorizeManagerMiddleware,
  async (req, res) => {
    try {
      const outcome = await campaignManagementService.createValidatedCampaign(req.body, req.user);
      return res.status(outcome.statusCode).json(outcome);
    } catch (err) {
      return res.status(500).json({ success: false, statusCode: 500, message: err.message });
    }
  }
);

// 16. DELETE /api/v1/campaign-ops/:campaignId — Orchestrated Safe Delete Campaign (FR-CAM-05)
router.delete(
  '/api/v1/campaign-ops/:campaignId',
  authenticateMiddleware,
  authorizeManagerMiddleware,
  async (req, res) => {
    try {
      const outcome = await campaignManagementService.safeDeleteCampaign(req.params.campaignId, req.user);
      return res.status(outcome.statusCode).json(outcome);
    } catch (err) {
      return res.status(500).json({ success: false, statusCode: 500, message: err.message });
    }
  }
);

// 17. POST /api/v1/campaign-ops/:campaignId/export — Orchestrated Export Campaign Report (FR-CAM-07)
router.post(
  '/api/v1/campaign-ops/:campaignId/export',
  authenticateMiddleware,
  authorizeManagerMiddleware,
  async (req, res) => {
    try {
      const { format = 'CSV', download = false } = req.body || {};
      const outcome = await campaignManagementService.exportCampaignReport(
        req.params.campaignId,
        format,
        req.user
      );
      if (!outcome.success) {
        return res.status(outcome.statusCode).json(outcome);
      }
      if (download || req.query.download === 'true') {
        res.setHeader('Content-Type', outcome.data.mimeType);
        res.setHeader('Content-Disposition', `attachment; filename="${outcome.data.fileName}"`);
        return res.status(200).send(outcome.data.content);
      }
      return res.status(200).json(outcome);
    } catch (err) {
      return res.status(500).json({ success: false, statusCode: 500, message: err.message });
    }
  }
);

// Endpoint utilitas pengujian untuk mereset seed data lokal saat demo / test suite
router.post('/api/v1/system/reset-seed', (_req, res) => {
  const data = resetJsonStore();
  return res.status(200).json({
    success: true,
    statusCode: 200,
    message: 'Data simulasi SIM-KP berhasil direset ke kondisi awal.',
    dbStatus: getDbStatus(),
    campaignCount: data.campaigns.length
  });
});

router.get('/api/v1/system/health', (_req, res) => {
  return res.status(200).json({
    success: true,
    service: 'SIM-KP Modul 1 Manajemen Kampanye SOA Server',
    author: 'Muhammad Naufal Fawwaz Ramadhan (6026261022)',
    db: getDbStatus()
  });
});

module.exports = router;
