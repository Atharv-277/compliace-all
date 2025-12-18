# ==========================================================
#                    IMPORTS
# ==========================================================
import pytesseract
pytesseract.pytesseract.tesseract_cmd = r"C:\Program Files\Tesseract-OCR\tesseract.exe"

import cv2

from pyzbar.pyzbar import decode
from PIL import Image
import xml.etree.ElementTree as ET
import re
import subprocess
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes
from difflib import SequenceMatcher
import numpy as np
from facenet_pytorch import MTCNN, InceptionResnetV1
import openai

# Set your OpenAI API key here or use environment variable
# openai.api_key = "YOUR_API_KEY_HERE"


# ==========================================================
#                 FACE MODELS
# ==========================================================

mtcnn = MTCNN(image_size=160, margin=20)
resnet = InceptionResnetV1(pretrained="vggface2").eval()

# ==========================================================
#                   QR HELPERS
# ==========================================================

def read_qr(image_path):
    img = Image.open(image_path)
    result = decode(img)
    return result[0].data.decode("utf-8", errors="ignore") if result else None


def is_old_aadhaar(text):
    return "<PrintLetterBarcodeData" in text


def parse_old_aadhaar(xml_data):
    root = ET.fromstring(xml_data)
    data = root.attrib
    return {
        "type": "aadhaar",
        "name": data.get("name"),
        "dob": data.get("dob"),
        "gender": data.get("gender"),
        "address": " ".join([
            data.get("house", ""),
            data.get("street", ""),
            data.get("loc", ""),
            data.get("vtc", ""),
            data.get("dist", ""),
            data.get("state", ""),
            data.get("pc", "")
        ])
    }


def is_pan_qr(text):
    return bool(re.search(r"[A-Z]{5}[0-9]{4}[A-Z]", text))


# ==========================================================
#                   OCR HELPERS
# ==========================================================

def image_to_text(img_path):
    qr_text = read_qr(img_path)

    if qr_text and is_old_aadhaar(qr_text):
        return parse_old_aadhaar(qr_text)

    img = cv2.imread(img_path)
    text = pytesseract.image_to_string(img)

    if "income tax department" in text.lower():
        return {
            "type": "pan",
            "name": extract_name(text),
            "pan": extract_pan(text)
        }

    return {
        "type": "aadhaar",
        "name": extract_name(text),
        "address": extract_address(text),
        "raw_text": text
    }


def extract_name(text):
    for line in text.split("\n"):
        if re.match(r"^[A-Za-z ]{5,}$", line.strip()):
            return line.strip()
    return None


def extract_pan(text):
    match = re.search(r"[A-Z]{5}[0-9]{4}[A-Z]", text.upper())
    return match.group(0) if match else None


# ==========================================================
#            ELECTRICITY BILL ADDRESS EXTRACTION
# ==========================================================

def extract_address(text):
    lines = [l.strip() for l in text.split("\n") if l.strip()]

    address_keywords = [
        "address", "billing address", "consumer address",
        "service address", "premises", "supply address"
    ]

    stop_words = [
        "bill", "meter", "due", "amount", "mobile",
        "email", "date", "transaction"
    ]

    for i, line in enumerate(lines):
        if any(k in line.lower() for k in address_keywords):
            addr = []
            for l in lines[i+1:i+6]:
                if any(sw in l.lower() for sw in stop_words):
                    break
                if len(l) > 5:
                    addr.append(l)
            if addr:
                return " ".join(addr)

    pattern = r'\d{1,4}[\w\s,/-]+(India|Maharashtra|MH)'
    match = re.search(pattern, text, flags=re.IGNORECASE)
    return match.group(0) if match else None


# ==========================================================
#             ADDRESS VERIFICATION
# ==========================================================

def verify_address(aadhaar_address, bill_address, threshold=65):
    if not aadhaar_address or not bill_address:
        return {"status": "FAILED"}

    score = int(
        SequenceMatcher(None,
                        aadhaar_address.lower(),
                        bill_address.lower()).ratio() * 100
    )

    return {
        "aadhaar_address": aadhaar_address,
        "bill_address": bill_address,
        "match_score": score,
        "status": "VERIFIED" if score >= threshold else "NOT_MATCHED"
    }


# ==========================================================
#               FACE VERIFICATION
# ==========================================================

def extract_face_embedding(image_path):
    img = Image.open(image_path).convert("RGB")
    face = mtcnn(img)

    if face is None:
        return None

    from torch import no_grad
    with no_grad():
        emb = resnet(face.unsqueeze(0))
    return emb.numpy()[0]


def verify_selfie(selfie, document):
    s = extract_face_embedding(selfie)
    d = extract_face_embedding(document)

    if s is None or d is None:
        return {"status": "FAILED"}

    sim = np.dot(s, d) / (np.linalg.norm(s) * np.linalg.norm(d))
    return {
        "similarity": float(sim),
        "status": "VERIFIED" if sim >= 0.9 else "NOT_MATCHED"
    }


# ==========================================================
#               VIDEO VERIFICATION USING OPENAI WHISPER API
# ==========================================================

def video_to_text(video_path):
    # Convert video to WAV
    subprocess.run(
        ["ffmpeg", "-y", "-i", video_path, "-ar", "16000", "audio.wav"],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL
    )

    # Transcribe using OpenAI Whisper API
    with open("audio.wav", "rb") as audio_file:
        transcript = openai.audio.transcriptions.create(
            model="whisper-1",
            file=audio_file
        )

    return transcript.text


def verify_video_identity(video_text, document_name):
    score = int(
        SequenceMatcher(None,
                        video_text.lower(),
                        document_name.lower()).ratio() * 100
    )
    return {
        "match_score": score,
        "status": "VERIFIED" if score >= 70 else "REVIEW_REQUIRED"
    }


# ==========================================================
#               FULL KYC PIPELINE
# ==========================================================

def run_full_kyc(document_image,
                 electricity_bill_image,
                 selfie_image,
                 video=None):

    doc = image_to_text(document_image)

    bill_img = cv2.imread(electricity_bill_image)
    bill_text = pytesseract.image_to_string(bill_img)
    bill_address = extract_address(bill_text)

    address_result = verify_address(
        doc.get("address"), bill_address
    )

    selfie_result = verify_selfie(selfie_image, document_image)
    if selfie_result["status"] != "VERIFIED":
        return {"final_status": "SELFIE_FAILED"}

    result = {
        "document_data": doc,
        "address_verification": address_result,
        "selfie_verification": selfie_result,
        "final_status": "ADDRESS_AND_SELFIE_VERIFIED"
    }

    if video:
        video_text = video_to_text(video)
        video_result = verify_video_identity(video_text, doc.get("name"))
        result["video_verification"] = video_result
        result["final_status"] = (
            "FULLY_VERIFIED"
            if video_result["status"] == "VERIFIED"
            else "MANUAL_REVIEW_REQUIRED"
        )

    return result