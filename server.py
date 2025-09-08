from fastapi import FastAPI, File, UploadFile, Query
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
import uvicorn
import io
import base64
from PIL import Image
import os
import cv2
import numpy as np

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/health")
def health():
    return {"status": "ok"}

@app.post("/detect")
async def detect(image: UploadFile = File(...), return_image: bool = Query(False)):
    print(f"Received image: {image.filename}, return_image: {return_image}")
    
    try:
        # อ่านไฟล์รูปภาพ
        contents = await image.read()
        if not contents:
            print("Error: Empty file received")
            return JSONResponse(
                status_code=400,
                content={"detail": "Empty file"}
            )

        # แปลงไฟล์เป็น numpy array
        nparr = np.frombuffer(contents, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        
        if img is None:
            return JSONResponse(
                status_code=400,
                content={"detail": "Invalid image file"}
            )

        # สร้างผลลัพธ์จำลอง
        result = {
            "num_detections": 1,
            "boxes": [
                {
                    "x1": 268.8528927734375,
                    "y1": 759.2966208867125,
                    "x2": 762.8866356445312,
                    "y2": 908.6512695125,
                    "confidence": 0.7493675947189331,
                    "class_id": 0,
                    "label": "carplate"
                }
            ],
            "width": img.shape[1],
            "height": img.shape[0]
        }

        # ถ้าต้องการรูปที่มีการวาดกรอบ
        if return_image:
            for box in result["boxes"]:
                # วาดกรอบสี่เหลี่ยม
                cv2.rectangle(img, 
                    (int(box["x1"]), int(box["y1"])), 
                    (int(box["x2"]), int(box["y2"])), 
                    (255, 0, 0), 2)
                
                # เขียนข้อความ
                text = f"{box['label']} {box['confidence']:.2f}"
                cv2.putText(img, text, 
                    (int(box["x1"]), int(box["y1"]-10)),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.8, (255, 0, 0), 2)
            
            # แปลงรูปเป็น base64
            _, buffer = cv2.imencode('.jpg', img)
            image_base64 = base64.b64encode(buffer).decode('utf-8')
            result["image_with_boxes"] = image_base64
        
        print("Detection successful, returning result")
        return JSONResponse(content=result)
        
    except Exception as e:
        print(f"Error during detection: {str(e)}")
        return JSONResponse(
            status_code=500,
            content={"detail": str(e)}
        )

if __name__ == "__main__":
    print("Starting FastAPI server on port 8000...")
    uvicorn.run(app, host="0.0.0.0", port=8000)
