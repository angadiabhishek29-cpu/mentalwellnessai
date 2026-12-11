# Serene — Mental Wellness AI Chatbot

A mobile-friendly Mental Wellness AI Chatbot built with **Python (Flask)** and **Google Gemini API** (`google-genai`), ready for local development in VS Code and deployment on **Render**.

## Features
- **Mental Wellness Domain**: Empathetic AI companion offering breathing exercises, grounding tips, sleep hygiene, and study/stress support, with built-in crisis helpline resources.
- **Google Gemini API**: Uses `gemini-3.5-flash-lite` (configurable via `GEMINI_MODEL`) with multi-turn conversation context.
- **Mobile-First UI**: Responsive `100dvh` layout, touch-friendly controls, quick-prompt chips, and virtual keyboard support for Android & iOS phones.
- **Voice Interaction**: Speech-to-text microphone input and optional text-to-speech voice replies.
- **Multilingual Support**: Supports Auto-detect, English, Hindi, Kannada, Tamil, Telugu, Spanish, and French.
- **Chat History, Clear & Download**: Persists conversations in `localStorage`, lets users clear the chat, and exports transcripts as `.txt`.

## Project Structure
```
mental wellness ai/
├── app.py                  # Flask backend + Gemini API integration
├── requirements.txt        # Python dependencies
├── Procfile                # Gunicorn start command for Render
├── render.yaml             # Render Blueprint configuration
├── .env.example            # Environment variable template
├── .gitignore
├── templates/
│   └── index.html          # Mobile-responsive chat UI
└── static/
    ├── style.css           # Mobile-first styling
    └── app.js              # Chat logic, voice, history, download
```

## Run Locally in VS Code
1. Open the project folder in VS Code.
2. Create and activate the virtual environment:
   ```powershell
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   ```
3. Create a `.env` file from `.env.example` and add your Gemini API key:
   ```env
   GEMINI_API_KEY=your_actual_gemini_api_key
   GEMINI_MODEL=gemini-3.5-flash-lite
   FLASK_DEBUG=true
   ```
4. Start the server:
   ```powershell
   python app.py
   ```
5. Open `http://127.0.0.1:5000` in your browser (or use your PC's local IP on the same Wi-Fi to test from your phone).

## Deploy to Render
1. Push this project to a GitHub repository (do **not** commit `.env`).
2. Log in to [Render](https://render.com) and click **New + -> Web Service** (or **Blueprint** using `render.yaml`).
3. Connect your GitHub repository.
4. Set:
   - **Runtime**: Python 3
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `gunicorn app:app --bind 0.0.0.0:$PORT --workers 2 --threads 4 --timeout 60`
5. Under **Environment Variables**, add:
   - `GEMINI_API_KEY` = your Google Gemini API key
   - `GEMINI_MODEL` = `gemini-3.5-flash-lite`
6. Click **Deploy Web Service**. Once live, open the `https://....onrender.com` URL on your mobile phone!
