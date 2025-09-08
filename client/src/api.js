const API_BASE_URL = 'http://localhost:5000';
const DETECT_API_URL = 'http://localhost:5177';

export async function detectPlate(file) {
  const formData = new FormData();
  formData.append('image', file);

  const response = await fetch(`${DETECT_API_URL}/detect?return_image=true`, {
    method: 'POST',
    body: formData
  });

  if (!response.ok) {
    throw new Error('ตรวจจับป้ายทะเบียนล้มเหลว');
  }

  return response;
}

export async function uploadFile(file) {
  // ส่งไฟล์ไปตรวจจับป้ายทะเบียนก่อน
  const detectResponse = await detectPlate(file);
  let detectedData;
  
  // ตรวจสอบ content type ของ response
  const contentType = detectResponse.headers.get('content-type');
  if (contentType && contentType.includes('application/json')) {
    detectedData = await detectResponse.json();
  } else {
    // ถ้าเป็นรูปภาพ เราจะเก็บ blob URL
    const blob = await detectResponse.blob();
    detectedData = {
      detected: true,
      image_blob: blob,
      image_url: URL.createObjectURL(blob)
    };
  }
  
  // อัปโหลดไฟล์พร้อมผลการตรวจจับ
  const formData = new FormData();
  formData.append('image', file);
  formData.append('detectionResult', JSON.stringify(detectedData));

  const uploadResponse = await fetch(`${API_BASE_URL}/upload`, {
    method: 'POST',
    body: formData
  });

  if (!uploadResponse.ok) {
    throw new Error('อัปโหลดไฟล์ล้มเหลว');
  }

  return uploadResponse.json();
}

export async function getFiles() {
  const response = await fetch(`${API_BASE_URL}/files`);
  
  if (!response.ok) {
    throw new Error('ไม่สามารถดึงรายการไฟล์ได้');
  }

  return response.json();
}

export async function deleteFile(filename) {
  const response = await fetch(`${API_BASE_URL}/files/${filename}`, {
    method: 'DELETE'
  });

  if (!response.ok) {
    throw new Error('ลบไฟล์ล้มเหลว');
  }

  return response.json();
}
