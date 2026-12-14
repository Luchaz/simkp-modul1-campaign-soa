/**
 * LAYER 1 (UTILITY SERVICE LAYER): AuthService
 * Fungsi: Memverifikasi token sesi pengguna (Bearer Token) dan hak akses RBAC
 *         (Marketing Manager vs Content Creator) secara reusable lintas modul.
 */

const USERS = [
  {
    userId: 'mgr01',
    name: 'Budi Santoso',
    role: 'Manager',
    token: 'token-manager-simkp'
  },
  {
    userId: 'crt01',
    name: 'Rina Putri',
    role: 'Creator',
    token: 'token-creator-simkp'
  }
];

function verifyToken(rawAuthHeader) {
  if (!rawAuthHeader || !rawAuthHeader.startsWith('Bearer ')) {
    return {
      isValid: false,
      statusCode: 401,
      message: 'Autentikasi gagal: Header Authorization Bearer token tidak ditemukan.'
    };
  }

  const token = rawAuthHeader.replace('Bearer ', '').trim();
  const matchedUser = USERS.find((u) => u.token === token);

  if (!matchedUser) {
    return {
      isValid: false,
      statusCode: 401,
      message: 'Autentikasi gagal: Token sesi tidak valid atau telah kedaluwarsa.'
    };
  }

  return {
    isValid: true,
    statusCode: 200,
    user: {
      userId: matchedUser.userId,
      name: matchedUser.name,
      role: matchedUser.role
    }
  };
}

// Middleware Express untuk autentikasi semua pengguna terdaftar (Manager & Creator)
function authenticateMiddleware(req, res, next) {
  const authHeader = req.headers['authorization'];
  const result = verifyToken(authHeader);

  if (!result.isValid) {
    return res.status(result.statusCode).json({
      success: false,
      statusCode: result.statusCode,
      message: result.message
    });
  }

  req.user = result.user;
  return next();
}

// Middleware Express untuk otorisasi khusus peran Marketing Manager
function authorizeManagerMiddleware(req, res, next) {
  if (!req.user || req.user.role !== 'Manager') {
    return res.status(403).json({
      success: false,
      statusCode: 403,
      message: 'Akses ditolak (403 Forbidden): Operasi ini hanya diizinkan untuk peran Marketing Manager.'
    });
  }
  return next();
}

module.exports = {
  USERS,
  verifyToken,
  authenticateMiddleware,
  authorizeManagerMiddleware
};
