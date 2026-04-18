from fastapi import FastAPI, File, UploadFile, Form, Request, HTTPException
from fastapi.templating import Jinja2Templates
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
import base64
import requests
import io
from PIL import Image
from dotenv import load_dotenv
import os
import logging
import mimetypes

# Logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Load env
load_dotenv()

app = FastAPI()
templates = Jinja2Templates(directory="templates")
app.mount("/static", StaticFiles(directory="static"), name="static")

# API Config
GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions"
GROQ_API_KEY = os.getenv("GROQ_API_KEY")

if not GROQ_API_KEY:
    logger.warning("GROQ_API_KEY is not set. /upload_and_query will fail until configured.")


@app.get("/", response_class=HTMLResponse)
async def read_root(request: Request):
    return templates.TemplateResponse("index.html", {"request": request})


@app.post("/upload_and_query")
async def upload_and_query(image: UploadFile = File(...), query: str = Form(...)):
    try:
        if not GROQ_API_KEY:
            raise HTTPException(
                status_code=500,
                detail="Server is not configured (missing GROQ_API_KEY). Add it to a .env file and restart.",
            )

        image_content = await image.read()

        if not image_content:
            raise HTTPException(status_code=400, detail="Empty file")

        # Encode image
        encoded_image = base64.b64encode(image_content).decode("utf-8")

        # Validate image
        try:
            img = Image.open(io.BytesIO(image_content))
            img.load()
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Invalid image: {str(e)}")

        # Detect MIME type
        mime_type, _ = mimetypes.guess_type(image.filename)
        if not mime_type:
            mime_type = "image/jpeg"

        # Prepare message
        messages = [
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": query},
                    {
                        "type": "image_url",
                        "image_url": {
                            "url": f"data:{mime_type};base64,{encoded_image}"
                        },
                    },
                ],
            }
        ]

        def call_model(model_name):
            return requests.post(
                GROQ_API_URL,
                json={
                    "model": model_name,
                    "messages": messages,
                    "max_tokens": 1000,
                },
                headers={
                    "Authorization": f"Bearer {GROQ_API_KEY}",
                    "Content-Type": "application/json",
                },
                timeout=30,
            )

        # Use VALID models
        llama_res = call_model("meta-llama/llama-3.2-90b-vision-preview")
        llava_res = call_model("meta-llama/llama-3.2-11b-vision-preview")

        responses = {}

        for name, res in [("llama_90b", llama_res), ("llama_11b", llava_res)]:
            if res.status_code == 200:
                result = res.json()
                answer = result.get("choices", [{}])[0].get("message", {}).get("content", "No response")
                responses[name] = answer
            else:
                logger.error(f"{name} error: {res.text}")
                responses[name] = f"Error {res.status_code}"

        return JSONResponse(content=responses)

    except HTTPException as e:
        raise e
    except Exception as e:
        logger.error(str(e))
        raise HTTPException(status_code=500, detail=str(e))


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, port=8000)