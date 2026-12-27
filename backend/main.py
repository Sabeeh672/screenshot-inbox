from typing import Literal, Optional

from dotenv import load_dotenv
from fastapi import FastAPI, File, HTTPException, UploadFile
from google import genai
from google.genai import types
from pydantic import BaseModel
import os
from supabase import create_client
from fastapi.middleware.cors import CORSMiddleware

load_dotenv(override=True)
db = create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_SECRET_KEY"])
client = genai.Client(http_options=types.HttpOptions(timeout=60000))
app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.getenv("FRONTEND_URL", "http://localhost:5173")],
    allow_methods=["*"],
    allow_headers=["*"],
)
MODELS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.8-flash"]

class Card(BaseModel):
    category: Literal["bill", "event", "recipe", "shopping", "other"]
    title: str
    due_date: Optional[str]
    total_amount: Optional[float]
    currency: Optional[str]
    checklist: list[str]


PROMPT = """Read this image and fill in the fields.
Use YYYY-MM-DD for dates. If something is not visible, use null.
Do not guess. checklist = ingredients, items or actions."""


@app.get("/")
def home():
    return {"message": "Screenshot Inbox API chal rahi hai"}


@app.post("/analyze")
def analyze(file: UploadFile = File(...)):
    if file.content_type not in ["image/png", "image/jpeg", "image/webp"]:
        raise HTTPException(400, "Sirf PNG, JPG ya WEBP image bhejein")

    data = file.file.read()
    if len(data) > 5 * 1024 * 1024:
        raise HTTPException(400, "Image 5MB se choti honi chahiye")

    for model in MODELS:
        print("Trying:", model)
        try:
            response = client.models.generate_content(
                model=model,
                contents=[
                    types.Part.from_bytes(data=data, mime_type=file.content_type),
                    PROMPT,
                ],
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=Card,
                ),
            )
            if response.parsed is not None:
                return response.parsed
        except Exception as error:
            print(model, "fail:", error)

    raise HTTPException(503, "AI abhi busy hai, thori dair baad try karein")

@app.post("/cards")
def save_card(card: Card):
    result = db.table("cards").insert(card.model_dump()).execute()
    return result.data[0]


@app.get("/cards")
def list_cards():
    result = db.table("cards").select("*").order("created_at", desc=True).execute()
    return result.data


@app.patch("/cards/{card_id}")
def mark_done(card_id: str, done: bool):
    result = db.table("cards").update({"done": done}).eq("id", card_id).execute()
    if not result.data:
        raise HTTPException(404, "Card nahi mila")
    return result.data[0]