const dotenv = require('dotenv');
dotenv.config();

const app = require('./app');
const { initDatabase } = require('./config/db');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 5000;

// Ensure public and private upload directories exist
const uploadDir = path.join(__dirname, 'uploads');
const vehiclesUploadDir = path.join(uploadDir, 'vehicles');
const driversUploadDir = path.join(uploadDir, 'drivers');
const privateUploadDir = path.join(__dirname, 'private_uploads');
const identityDocsDir = path.join(privateUploadDir, 'identity_documents');
const licenceDocsDir = path.join(privateUploadDir, 'licence_documents');

[uploadDir, vehiclesUploadDir, driversUploadDir, privateUploadDir, identityDocsDir, licenceDocsDir].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// Function to generate high quality SVG placeholder image if file doesn't exist
function ensurePlaceholderImages() {
  const placeholders = [
    { name: 'dzire.jpg', text: 'Maruti Suzuki Dzire', color: '#1E3A8A', subtext: 'Sedan • 4 Seats', type: 'vehicle' },
    { name: 'innova.jpg', text: 'Toyota Innova Crysta', color: '#0F766E', subtext: 'Premium MPV • 7 Seats', type: 'vehicle' },
    { name: 'ertiga.jpg', text: 'Maruti Suzuki Ertiga', color: '#0369A1', subtext: 'Smart Hybrid • 6 Seats', type: 'vehicle' },
    { name: 'aura.jpg', text: 'Hyundai Aura', color: '#374151', subtext: 'Compact Sedan • 4 Seats', type: 'vehicle' },
    { name: 'xuv700.jpg', text: 'Mahindra XUV700', color: '#7C2D12', subtext: 'Luxury SUV • 7 Seats', type: 'vehicle' },
    { name: 'bmw_x7.jpg', text: 'BMW X7 xDrive', color: '#0F172A', subtext: 'Luxury SUV • 7 Seats', type: 'vehicle' },
    { name: 'rajesh.jpg', text: 'Rajesh Patel', color: '#D97706', subtext: 'Senior Professional Driver', type: 'driver' },
    { name: 'mukesh.jpg', text: 'Mukesh Prajapati', color: '#4338CA', subtext: 'Executive Chauffeur', type: 'driver' },
    { name: 'dharmesh.jpg', text: 'Dharmesh Solanki', color: '#059669', subtext: 'Highway Route Specialist', type: 'driver' },
    { name: 'vikram.jpg', text: 'Vikram Gohil', color: '#B45309', subtext: 'Verified Driver', type: 'driver' }
  ];

  placeholders.forEach(item => {
    const targetSubDir = item.type === 'vehicle' ? vehiclesUploadDir : driversUploadDir;
    const subDirPath = path.join(targetSubDir, item.name);

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400">
      <rect width="600" height="400" fill="${item.color}"/>
      <circle cx="300" cy="160" r="60" fill="white" fill-opacity="0.15"/>
      <text x="300" y="240" font-family="system-ui, sans-serif" font-size="26" font-weight="bold" fill="#ffffff" text-anchor="middle">${item.text}</text>
      <text x="300" y="280" font-family="system-ui, sans-serif" font-size="18" fill="#E2E8F0" text-anchor="middle">${item.subtext}</text>
      <rect x="220" y="310" width="160" height="30" rx="15" fill="#F59E0B"/>
      <text x="300" y="330" font-family="system-ui, sans-serif" font-size="13" font-weight="bold" fill="#111827" text-anchor="middle">JALARAM TRAVELERS</text>
    </svg>`;

    if (!fs.existsSync(subDirPath)) {
      fs.writeFileSync(subDirPath, svg, 'utf8');
    }
  });
}

// Start server
async function startServer() {
  ensurePlaceholderImages();

  // Try initializing database
  await initDatabase();

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`==================================================`);
    console.log(`🚖 JALARAM TRAVELERS BACKEND SERVER STARTED`);
    console.log(`🚀 Port: ${PORT} (0.0.0.0)`);
    console.log(`🔗 API Base: http://localhost:${PORT}/api`);
    console.log(`📁 Uploads: http://localhost:${PORT}/uploads`);
    console.log(`==================================================`);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`❌ Port ${PORT} is already in use by another process. Please stop existing instances.`);
    } else {
      console.error(`❌ Server HTTP Error:`, err.message);
    }
  });

  return server;
}

startServer().catch(err => {
  console.error('Fatal Server Boot Error:', err);
});

process.on('uncaughtException', (err) => {
  console.error('[Process Uncaught Exception]:', err.message);
});

process.on('unhandledRejection', (reason) => {
  console.error('[Process Unhandled Rejection]:', reason);
});
