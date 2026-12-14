const path = require('path');
const express = require('express');
const cors = require('cors');
const { initDatabase } = require('./config/database');
const apiRoutes = require('./routes/apiRoutes');

const app = express();
const PORT = Number(process.env.PORT || 3000);

// Middleware Global: CORS, JSON Body Parser, URL-Encoded Parser, & Request Logger
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use((req, _res, next) => {
  if (req.path.startsWith('/api/')) {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`);
  }
  next();
});

// Menyajikan Client-Side Web Application & Postman-Style API Console dari folder /public
app.use(express.static(path.join(__dirname, 'public')));

// Mendaftarkan seluruh endpoint REST API 4-Layer SOA (/api/v1/...)
app.use('/', apiRoutes);

// Global 404 Handler untuk endpoint API yang tidak terdaftar
app.use('/api/*', (req, res) => {
  res.status(404).json({
    success: false,
    statusCode: 404,
    message: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan pada server SOA SIM-KP.`
  });
});

async function startServer() {
  await initDatabase();
  app.listen(PORT, () => {
    console.log('===================================================================');
    console.log(` SIM-KP Modul 1 SOA Server berjalan di http://localhost:${PORT}`);
    console.log(` Client Web App   : http://localhost:${PORT}/index.html`);
    console.log(` API Test Console : http://localhost:${PORT}/api-tester.html`);
    console.log('===================================================================');
  });
}

startServer();
