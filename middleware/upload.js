const multer = require('multer');
const path = require('path');

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const folder = req.url.includes('/users') ? 'uploads/avatars' : 'uploads/team-logos';
    cb(null, folder); // Save avatars in /uploads/avatars and team logos in /uploads/team-logos
  },
  filename: (req, file, cb) => {
    // Generate a unique filename (e.g., using Date.now() and original extension)
    const uniqueName = Date.now() + '-' + Math.round(Math.random() * 1E9) + path.extname(file.originalname);
    req.savedFilename = uniqueName; // Store filename in the request object
    cb(null, uniqueName);
  }
});

const upload = multer({ storage });

module.exports = upload;
