/**
 * AUTOMATED API TEST RUNNER — SIM-KP Modul 1 Manajemen Kampanye SOA
 * Menguji skenario Positive (SUCCESS), Negative, Duplikasi, dan RBAC (FAILED)
 */

const BASE_URL = process.env.API_URL || 'http://localhost:3000';

const TEST_CASES = [
  {
    no: 1,
    scenario: 'Menambahkan kampanye baru yang valid (SUCCESS)',
    method: 'POST',
    path: '/api/v1/campaign-ops/create',
    token: 'token-manager-simkp',
    body: {
      nama: 'Kampanye Ramadhan 2027',
      deskripsi: 'Kampanye promosi paket spesial Ramadhan lintas kanal digital.',
      tglMulai: '2027-02-15',
      tglSelesai: '2027-03-25',
      targetKpi: '250.000 Reach & 2.000 Konversi'
    },
    expectedStatus: 201
  },
  {
    no: 2,
    scenario: 'Menambahkan nama kampanye aktif yang duplikat (FAILED - Conflict)',
    method: 'POST',
    path: '/api/v1/campaign-ops/create',
    token: 'token-manager-simkp',
    body: {
      nama: 'Promo Akhir Tahun 2026',
      deskripsi: 'Percobaan duplikasi kampanye aktif.',
      tglMulai: '2026-11-20',
      tglSelesai: '2026-12-31',
      targetKpi: '100.000 Reach'
    },
    expectedStatus: 409
  },
  {
    no: 3,
    scenario: 'Tanggal selesai mendahului tanggal mulai / tglSelesai < tglMulai (FAILED - Boundary)',
    method: 'POST',
    path: '/api/v1/campaign-ops/create',
    token: 'token-manager-simkp',
    body: {
      nama: 'Kampanye Flash Sale Q1',
      deskripsi: 'Pengujian tanggal tidak valid.',
      tglMulai: '2027-04-20',
      tglSelesai: '2027-04-05',
      targetKpi: '90.000 Impressions'
    },
    expectedStatus: 400
  },
  {
    no: 4,
    scenario: 'Atribut wajib targetKpi dikosongkan (FAILED - Validation)',
    method: 'POST',
    path: '/api/v1/campaign-ops/create',
    token: 'token-manager-simkp',
    body: {
      nama: 'Kampanye Tanpa KPI',
      deskripsi: 'Kolom targetKpi kosong.',
      tglMulai: '2027-06-01',
      tglSelesai: '2027-06-30',
      targetKpi: ''
    },
    expectedStatus: 400
  },
  {
    no: 5,
    scenario: 'Aktor Creator mencoba membuat kampanye baru (FAILED - RBAC Forbidden)',
    method: 'POST',
    path: '/api/v1/campaign-ops/create',
    token: 'token-creator-simkp',
    body: {
      nama: 'Kampanye Inisiatif Creator',
      deskripsi: 'Pengujian otorisasi peran Creator.',
      tglMulai: '2027-05-01',
      tglSelesai: '2027-05-31',
      targetKpi: '50.000 Reach'
    },
    expectedStatus: 403
  },
  {
    no: 6,
    scenario: 'Menghapus kampanye yang masih memiliki tugas konten aktif (FAILED - Safe Delete)',
    method: 'DELETE',
    path: '/api/v1/campaign-ops/1',
    token: 'token-manager-simkp',
    body: null,
    expectedStatus: 409
  },
  {
    no: 7,
    scenario: 'Menghapus kampanye tanpa tugas aktif / seluruh tugas selesai (SUCCESS - Safe Delete)',
    method: 'DELETE',
    path: '/api/v1/campaign-ops/3',
    token: 'token-manager-simkp',
    body: null,
    expectedStatus: 200
  },
  {
    no: 8,
    scenario: 'Mengekspor laporan kampanye beserta rekap tugas ke format CSV (SUCCESS)',
    method: 'POST',
    path: '/api/v1/campaign-ops/1/export',
    token: 'token-manager-simkp',
    body: { format: 'CSV' },
    expectedStatus: 200
  }
];

async function runTests() {
  console.log('Mereset data seed awal sebelum pengujian...');
  await fetch(`${BASE_URL}/api/v1/system/reset-seed`, { method: 'POST' });

  let passed = 0;
  const results = [];

  for (const tc of TEST_CASES) {
    const opts = {
      method: tc.method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tc.token}`
      }
    };
    if (tc.body) {
      opts.body = JSON.stringify(tc.body);
    }

    const res = await fetch(`${BASE_URL}${tc.path}`, opts);
    const json = await res.json();
    const isPass = res.status === tc.expectedStatus;
    if (isPass) passed++;

    results.push({
      no: tc.no,
      scenario: tc.scenario,
      request: `${tc.method} ${tc.path}`,
      expectedStatus: tc.expectedStatus,
      actualStatus: res.status,
      actualMessage: json.message,
      status: isPass ? 'PASS' : 'FAIL'
    });

    console.log(
      `[TC-${tc.no}] ${isPass ? 'PASS' : 'FAIL'} | ${tc.method} ${tc.path} | Expected: ${
        tc.expectedStatus
      }, Actual: ${res.status} | "${json.message}"`
    );
  }

  // Reset ulang ke kondisi seed bersih setelah rangkaian tes selesai
  await fetch(`${BASE_URL}/api/v1/system/reset-seed`, { method: 'POST' });

  console.log('-------------------------------------------------------------------');
  console.log(`Ringkasan Pengujian: ${passed}/${TEST_CASES.length} Test Cases PASSED`);
  if (passed !== TEST_CASES.length) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Gagal menjalankan test suite:', err.message);
  process.exit(1);
});
