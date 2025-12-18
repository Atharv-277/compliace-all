from fastapi import FastAPI, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from typing import Optional
import os, uuid, shutil

from kyc import run_full_kyc

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


UPLOAD_DIR = "uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)

def save_file(file: UploadFile):
    ext = os.path.splitext(file.filename)[1]
    name = f"{uuid.uuid4()}{ext}"
    path = os.path.join(UPLOAD_DIR, name)
    with open(path, "wb") as f:
        shutil.copyfileobj(file.file, f)
    return path

@app.post("/kyc/upload")
async def upload_kyc(
    id_front: UploadFile = File(...),
    selfie: UploadFile = File(...),
    address_proof: Optional[UploadFile] = File(None),
    video: Optional[UploadFile] = File(None),
):
    front_path = save_file(id_front)
    selfie_path = save_file(selfie)

    address_path = save_file(address_proof) if address_proof else front_path
    video_path = save_file(video) if video else None

    result = run_full_kyc(
        document_image=front_path,
        electricity_bill_image=address_path,
        selfie_image=selfie_path,
        video=video_path
    )

    return {"success": True, "result": result}