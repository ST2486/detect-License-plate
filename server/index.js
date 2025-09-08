const express = require('express');
const multer = require('multer');
const cors = require('cors');
const path = require('path');
const fs = require('fs').promises;

const app = express();
const port = 5000;

// สร้างโฟลเดอร์ upload ถ้ายังไม่มี
const uploadDir = path.join(__dirname, '..', 'upload');
fs.mkdir(uploadDir, { recursive: true });

// กำหนดค่า multer สำหรับอัปโหลดไฟล์
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const timestamp = Date.now();
    cb(null, `${timestamp}-${file.originalname}`);
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024 // จำกัดขนาดไฟล์ 10MB
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('ไฟล์ต้องเป็นรูปภาพเท่านั้น'));
    }
  }
});

// เปิดใช้งาน CORS
app.use(cors());

// เซิร์ฟไฟล์สถิตจากโฟลเดอร์ upload
app.use('/uploads', express.static(uploadDir));

// API endpoints
app.post('/upload', upload.single('image'), async (req, res) => {
  console.log('Received upload request');
  
  if (!req.file) {
    console.log('No file uploaded');
    return res.status(400).json({ error: 'ไม่พบไฟล์ที่อัปโหลด' });
  }

  try {
    console.log(`File uploaded successfully: ${req.file.filename}`);
    res.json({
      filename: req.file.filename,
      size: req.file.size,
      url: `/uploads/${req.file.filename}`
    });
  } catch (error) {
    console.error('Error during upload:', error);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการบันทึกผลการตรวจจับ' });
  }
});

app.get('/files', async (req, res) => {
  try {
    const files = await fs.readdir(uploadDir);
    const imageFiles = files.filter(f => {
      const ext = path.extname(f).toLowerCase();
      return ['.jpg', '.jpeg', '.png', '.gif'].includes(ext);
    });
    
    const fileDetails = await Promise.all(
      imageFiles.map(async (filename) => {
        const filePath = path.join(uploadDir, filename);
        const stats = await fs.stat(filePath);
        
        return {
          filename,
          size: stats.size,
          uploadDate: stats.mtime,
          url: `/uploads/${filename}`
        };
      })
    );

    res.json(fileDetails);
  } catch (error) {
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการอ่านรายการไฟล์' });
  }
});

// เพิ่ม endpoint สำหรับลบไฟล์
app.delete('/files/:filename', async (req, res) => {
  try {
    const filename = req.params.filename;
    const filePath = path.join(uploadDir, filename);
    const resultPath = path.join(uploadDir, `${filename}.json`);
    
    // ลบไฟล์รูป
    await fs.unlink(filePath);
    
    // ลบไฟล์ผลลัพธ์ถ้ามี
    try {
      await fs.unlink(resultPath);
    } catch (err) {
      // ถ้าไม่มีไฟล์ผลลัพธ์ก็ไม่เป็นไร
    }
    
    res.json({ message: 'ลบไฟล์สำเร็จ' });
  } catch (error) {
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการลบไฟล์' });
  }
});

// Error handling
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: err.message });
});

app.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});
