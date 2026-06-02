const fs = require('fs');
const path = require('path');
const multer = require('multer');

const uploadDir = path.join(__dirname, '..', 'uploads', 'resumes');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const allowedMimes = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain'
]);

const storage = multer.memoryStorage();

const resumeUpload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024
  },
  fileFilter: (req, file, cb) => {
    const byMime = allowedMimes.has(file.mimetype);
    const byExt = /\.(pdf|docx|txt)$/i.test(file.originalname || '');
    if (byMime || byExt) {
      cb(null, true);
      return;
    }
    cb(new Error('Only PDF, DOCX, and TXT files are allowed.'));
  }
});

module.exports = {
  resumeUpload,
  uploadDir
};
