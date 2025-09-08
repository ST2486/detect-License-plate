import { useState, useEffect } from 'react';
import { uploadFile, getFiles, deleteFile } from './api';
import './App.css';

function App() {
  const [selectedFile, setSelectedFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [detectedImage, setDetectedImage] = useState(null);
  const [files, setFiles] = useState([]);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    loadFiles();
  }, []);

  // โหลดรายการไฟล์
  const loadFiles = async () => {
    try {
      const filesList = await getFiles();
      setFiles(filesList);
    } catch (err) {
      setError('ไม่สามารถโหลดรายการไฟล์ได้');
    }
  };

  // จัดการเมื่อเลือกไฟล์
  const handleFileSelect = (event) => {
    const file = event.target.files[0];
    if (file) {
      setSelectedFile(file);
      setPreview(URL.createObjectURL(file));
      setError('');
    }
  };

  // จัดการการตรวจจับป้ายทะเบียน
  const handleDetect = async (file) => {
    setIsLoading(true);
    setError('');

    try {
      // ดึงไฟล์จาก Express server
      const fileResponse = await fetch(`http://localhost:5000${file.url}`);
      const blob = await fileResponse.blob();

      // สร้าง FormData สำหรับส่งไป FastAPI
      const formData = new FormData();
      formData.append('image', blob, file.filename);

      // ส่งคำขอไปยัง FastAPI
      console.log('Sending detection request...');
      const response = await fetch('http://localhost:8000/detect', {
        method: 'POST',
        body: formData
      });

      if (!response.ok) {
        throw new Error('ตรวจจับป้ายทะเบียนล้มเหลว');
      }

      const result = await response.json();
      console.log('Detection result:', result);

      const detectionResult = {
        detected: result.num_detections > 0,
        confidence: result.boxes[0]?.confidence || 0,
        boxes: result.boxes || []
      };

      // อัปเดตผลลัพธ์ในรายการไฟล์
      const updatedFiles = files.map(f => {
        if (f.filename === file.filename) {
          return { ...f, detectionResult };
        }
        return f;
      });
      setFiles(updatedFiles);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  // จัดการการอัปโหลด
  const handleUpload = async () => {
    if (!selectedFile) {
      setError('กรุณาเลือกไฟล์');
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      const formData = new FormData();
      formData.append('image', selectedFile);

      const response = await fetch('http://localhost:5000/upload', {
        method: 'POST',
        body: formData
      });

      if (!response.ok) {
        throw new Error('อัปโหลดไฟล์ล้มเหลว');
      }
      
      await loadFiles();
      setSelectedFile(null);
      setPreview('');
    } catch (err) {
      console.error('Upload error:', err);
      setError(err.message || 'อัปโหลดไฟล์ล้มเหลว');
    } finally {
      setIsLoading(false);
    }
  };

  // จัดการการลบไฟล์
  const handleDelete = async (filename) => {
    try {
      await deleteFile(filename);
      await loadFiles();
    } catch (err) {
      setError('ลบไฟล์ล้มเหลว');
    }
  };

  // แปลงขนาดไฟล์เป็น KB
  const formatFileSize = (bytes) => {
    return `${(bytes / 1024).toFixed(2)} KB`;
  };

  // แปลงวันที่
  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleString('th-TH');
  };

  return (
    <div className="container">
      <h1>ระบบตรวจสอบป้ายทะเบียนรถ</h1>

      <div className="upload-section">
        <input
          type="file"
          accept="image/*"
          onChange={handleFileSelect}
          className="file-input"
        />
        
        {preview && (
          <div className="preview-container">
            <h3>ตัวอย่างรูปภาพ:</h3>
            <img src={preview} alt="Preview" className="preview-image" />
          </div>
        )}

        <button 
          onClick={handleUpload} 
          disabled={!selectedFile || isLoading}
          className="upload-button"
        >
          {isLoading ? 'กำลังอัปโหลด...' : 'อัปโหลด'}
        </button>

        {error && <div className="error-message">{error}</div>}
      </div>

      <div className="files-section">
        <h2>รายการรูปภาพที่อัปโหลด</h2>
        <table className="files-table">
          <thead>
            <tr>
              <th>รูปต้นฉบับ</th>
              <th>ผลการตรวจจับ</th>
              <th>ความมั่นใจ</th>
              <th>ชื่อไฟล์</th>
              <th>ขนาด</th>
              <th>วันที่อัปโหลด</th>
              <th>การจัดการ</th>
            </tr>
          </thead>
          <tbody>
            {files.map((file) => (
              <tr key={file.filename}>
                <td>
                  <img
                    src={`http://localhost:5000${file.url}`}
                    alt={file.filename}
                    className="thumbnail"
                  />
                </td>
                <td>
                  {file.detectionResult ? (
                    <div>
                      {file.detectionResult.detected ? 'พบป้ายทะเบียน' : 'ไม่พบป้ายทะเบียน'}
                    </div>
                  ) : (
                    <button
                      onClick={() => handleDetect(file)}
                      disabled={isLoading}
                      className="detect-button"
                    >
                      {isLoading ? 'กำลังตรวจจับ...' : 'ตรวจจับป้ายทะเบียน'}
                    </button>
                  )}
                </td>
                <td>
                  {file.detectionResult && file.detectionResult.detected ? 
                    `${((file.detectionResult.confidence || 0) * 100).toFixed(2)}%` : 
                    'ไม่พบป้ายทะเบียน'
                  }
                </td>
                <td>{file.filename}</td>
                <td>{formatFileSize(file.size)}</td>
                <td>{formatDate(file.uploadDate)}</td>
                <td>
                  <button
                    onClick={() => handleDelete(file.filename)}
                    className="delete-button"
                  >
                    ลบ
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default App;
