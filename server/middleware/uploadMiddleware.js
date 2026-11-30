const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Ensure all upload directories exist
const uploadDir = path.join(__dirname, '../uploads');
const vehiclesDir = path.join(uploadDir, 'vehicles');
const driversDir = path.join(uploadDir, 'drivers');
const privateUploadDir = path.join(__dirname, '../private_uploads');
const identityDocsDir = path.join(privateUploadDir, 'identity_documents');
const licenceDocsDir = path.join(privateUploadDir, 'licence_documents');

[uploadDir, vehiclesDir, driversDir, privateUploadDir, identityDocsDir, licenceDocsDir].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// Multer disk storage setup with dynamic destination routing
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    if (file.fieldname === 'image' || file.fieldname === 'gallery_images') {
      cb(null, vehiclesDir);
    } else if (file.fieldname === 'driver_photo') {
      cb(null, driversDir);
    } else if (file.fieldname === 'identity_document' || file.fieldname === 'icard') {
      cb(null, identityDocsDir);
    } else if (file.fieldname === 'licence_document' || file.fieldname === 'license_document') {
      cb(null, licenceDocsDir);
    } else {
      cb(null, uploadDir);
    }
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname).toLowerCase();
    const sanitizedBase = path.basename(file.originalname, ext).replace(/[^a-zA-Z0-9]/g, '-').substring(0, 30);
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e6);
    cb(null, `${sanitizedBase}-${uniqueSuffix}${ext}`);
  }
});

// File filter supporting standard images and documents (PDF for identity/licence)
const fileFilter = (req, file, cb) => {
  const allowedMimeTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf'];
  const allowedExtensions = ['.jpg', '.jpeg', '.png', '.webp', '.pdf'];

  const ext = path.extname(file.originalname).toLowerCase();
  if (allowedMimeTypes.includes(file.mimetype) && allowedExtensions.includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file format. Allowed formats: JPG, JPEG, PNG, WEBP, PDF.'), false);
  }
};

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB maximum file size
  },
  fileFilter: fileFilter
});

module.exports = upload;
