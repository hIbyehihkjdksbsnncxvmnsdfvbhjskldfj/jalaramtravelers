const path = require('path');
const fs = require('fs');

const privateUploadDir = path.join(__dirname, '../private_uploads');
const allowedCategories = {
  identity_documents: path.join(privateUploadDir, 'identity_documents'),
  licence_documents: path.join(privateUploadDir, 'licence_documents')
};

// Ensure private directories exist
Object.values(allowedCategories).forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

/**
 * Securely serve a private document (Admin authenticated only)
 * Never served through public static middleware
 */
async function getDocument(req, res, next) {
  try {
    const { category, filename } = req.params;
    const targetDir = allowedCategories[category];

    if (!targetDir) {
      return res.status(400).json({
        success: false,
        message: 'Invalid document category. Allowed categories: identity_documents, licence_documents'
      });
    }

    // Sanitize filename to prevent directory traversal
    const safeFilename = path.basename(filename);
    const filePath = path.join(targetDir, safeFilename);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        success: false,
        message: 'Document not found'
      });
    }

    return res.sendFile(filePath);
  } catch (error) {
    next(error);
  }
}

/**
 * List all registered private documents for admin inspection
 */
async function listDocuments(req, res, next) {
  try {
    const identityDocs = fs.readdirSync(allowedCategories.identity_documents)
      .filter(f => f !== '.gitkeep')
      .map(f => ({
        filename: f,
        category: 'identity_documents',
        url: `/api/documents/identity_documents/${f}`
      }));

    const licenceDocs = fs.readdirSync(allowedCategories.licence_documents)
      .filter(f => f !== '.gitkeep')
      .map(f => ({
        filename: f,
        category: 'licence_documents',
        url: `/api/documents/licence_documents/${f}`
      }));

    return res.status(200).json({
      success: true,
      message: 'Private documents listed successfully',
      data: {
        identity_documents: identityDocs,
        licence_documents: licenceDocs,
        total: identityDocs.length + licenceDocs.length
      }
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getDocument,
  listDocuments
};
