# AI Medical Chatbot (Image Q&A)

Upload an image, ask a question, and get model-generated answers via the FastAPI backend endpoint `POST /upload_and_query`.

## Prerequisites

- Python 3.10+ recommended
- A Groq API key (set as `GROQ_API_KEY`)

## Setup (Windows PowerShell)

Create and activate a virtual environment:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

Install dependencies:

```powershell
pip install -r requirement.txt
```

Create a `.env` file in the project root:

```env
GROQ_API_KEY=your_groq_key_here
```

## Run the app

Start the FastAPI server:

```powershell
uvicorn app:app --reload --port 8000
```

Open the UI:

- `http://127.0.0.1:8000/`

## How it works

- **UI**: `templates/index.html` + `static/styles.css` + `static/app.js`
- **Backend**: `app.py`
  - `GET /`: serves the UI
  - `POST /upload_and_query`: accepts multipart form-data with:
    - `image`: uploaded image file
    - `query`: your question text

## Notes

- The repository includes a few sample images: `test1.png`, `test2.jpg`, `test3.jpg`.
- Don’t upload sensitive or private medical data.