// -------------------- Imports --------------------
const { transcribeAudio } = require('./assemblyaiService');
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
require('dotenv').config();
const supabase = require('./supabaseClient');

// -------------------- App Setup --------------------
const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || '*',
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// -------------------- File Upload Setup --------------------
// Ensure 'uploads' directory exists
const uploadDir = './uploads';
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir);
}

// Configure Multer storage engine
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/');
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

// Multer upload setup with size & type limits
const upload = multer({
  storage: storage,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB limit
  fileFilter: function (req, file, cb) {
    const allowedTypes = /mp3|wav|ogg|m4a|webm|mp4|mpeg|mpga/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only audio files are allowed!'));
    }
  }
});

// -------------------- Routes --------------------

// Root route (for testing)
app.get('/', (req, res) => {
  res.send(' Speech-to-Text Backend is Running Successfully!');
});

//  Test Supabase Connection
app.get('/api/test-db', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('transcriptions')
      .select('*')
      .limit(1);
    
    if (error) throw error;

    res.json({
      success: true,
      message: ' Database connection successful!',
      data: data
    });
  } catch (error) {
    console.error('Database error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// File Upload Route
// Transcription route with AssemblyAI
app.post('/api/transcribe', upload.single('audio'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No audio file provided' });
    }

    console.log('File received:', req.file.filename);

    // Transcribe audio using AssemblyAI
    const result = await transcribeAudio(req.file.path);

    // Save to Supabase
    const { data, error } = await supabase
      .from('transcriptions')
      .insert([
        {
          audio_filename: req.file.filename,
          transcription_text: result.text,
          duration: result.duration ? result.duration.toString() : null
        }
      ])
      .select();

    if (error) {
      console.error('Database error:', error);
      throw error;
    }

    res.json({
      success: true,
      transcription: result.text,
      filename: req.file.filename,
      duration: result.duration,
      words: result.words,
      saved: data
    });

  } catch (error) {
    console.error('Transcription error:', error);
    res.status(500).json({ 
      error: 'Transcription failed', 
      details: error.message 
    });
  }
});
//  Speech-to-Text Placeholder Route
app.post('/api/transcribe', upload.single('audio'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No audio file provided' });
    }

    // TODO: Add integration with AssemblyAI / Speech API later
    res.json({
      success: true,
      transcription: '🗣️ Placeholder transcription. Speech-to-Text integration will be added soon.',
      filename: req.file.filename,
      duration: 'Unknown'
    });

  } catch (error) {
    console.error('Transcription error:', error);
    res.status(500).json({ error: 'Transcription failed' });
  }
});

// -------------------- Error Handling --------------------
app.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'File too large. Maximum size is 25MB' });
    }
  }
  console.error('Server error:', error);
  res.status(500).json({ error: error.message });
});
// Get all transcriptions
app.get('/api/transcriptions', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('transcriptions')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;

    res.json({
      success: true,
      transcriptions: data
    });
  } catch (error) {
    console.error('Database error:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});
// -------------------- Start Server --------------------
app.listen(PORT, () => {
  console.log(` Server is running on http://localhost:${PORT}`);
});
