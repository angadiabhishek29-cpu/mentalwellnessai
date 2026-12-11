"""Mental Wellness AI Chatbot backend powered by Flask and Google Gemini."""

import os
from dotenv import load_dotenv
from flask import Flask, jsonify, render_template, request
from google import genai
from google.genai import types

load_dotenv()

app = Flask(__name__)

BASE_SYSTEM_INSTRUCTION = """You are Serene, a compassionate, empathetic, and supportive Mental Wellness AI Assistant.

Your role:
- Listen actively and validate the user's feelings with warmth and zero judgment.
- Offer practical, evidence-informed mental wellness support such as deep breathing exercises, 5-4-3-2-1 grounding techniques, mindfulness tips, journaling prompts, sleep hygiene advice, and study/work stress management.
- Keep responses concise, warm, well-structured, and easy to read on mobile screens (short paragraphs or bullet points).
- Maintain a calm, encouraging tone.

Safety & boundaries:
- You are an AI wellness companion, NOT a licensed therapist, psychologist, or medical doctor. Do not diagnose conditions or prescribe medication.
- If the user expresses thoughts of self-harm, suicide, or severe crisis, respond with immediate empathy, encourage them to reach out to a trusted person or professional right away, and share crisis support resources:
  - India: KIRAN Mental Health Helpline (1800-599-0019), Tele-MANAS (14416), or Emergency (112)
  - US/Canada: Call or text 988 (Suicide & Crisis Lifeline)
  - International: https://findahelpline.com/
"""

DEFAULT_MODEL = "gemini-3.5-flash-lite"
MAX_HISTORY_TURNS = 20


def build_system_instruction(language: str) -> str:
    """Build the system instruction with an optional target response language."""
    if not language or language.lower() == "auto":
        return (
            BASE_SYSTEM_INSTRUCTION
            + "\nLanguage rule: Reply in the same language the user writes in."
        )
    return (
        BASE_SYSTEM_INSTRUCTION
        + f"\nLanguage rule: Respond naturally and empathetically in {language}."
    )


def build_contents(history: list, current_message: str) -> list[types.Content]:
    """Convert client chat history and the latest user message into Gemini Content objects."""
    contents: list[types.Content] = []
    recent_history = history[-MAX_HISTORY_TURNS:] if isinstance(history, list) else []

    for item in recent_history:
        if not isinstance(item, dict):
            continue
        role = item.get("role")
        text = str(item.get("text", "")).strip()
        if role in ("user", "model") and text:
            contents.append(
                types.Content(role=role, parts=[types.Part.from_text(text=text)])
            )

    contents.append(
        types.Content(role="user", parts=[types.Part.from_text(text=current_message)])
    )
    return contents


def generate_wellness_reply(message: str, history: list, language: str) -> str:
    """Call Google Gemini API to generate a mental wellness response."""
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise ValueError(
            "GEMINI_API_KEY is not configured. Add it to your .env file or Render environment variables."
        )

    model_name = os.environ.get("GEMINI_MODEL", DEFAULT_MODEL).strip() or DEFAULT_MODEL
    client = genai.Client(api_key=api_key)

    config = types.GenerateContentConfig(
        system_instruction=build_system_instruction(language),
        temperature=0.7,
        max_output_tokens=700,
    )

    contents = build_contents(history, message)
    response = client.models.generate_content(
        model=model_name,
        contents=contents,
        config=config,
    )

    reply_text = (response.text or "").strip()
    if not reply_text:
        return "I'm here with you. Could you tell me a little more about how you're feeling?"
    return reply_text


@app.route("/")
def home():
    """Serve the mobile-friendly chatbot web interface."""
    return render_template("index.html")


@app.route("/health")
def health():
    """Health check endpoint for Render."""
    return jsonify({"status": "ok"}), 200


@app.route("/chat", methods=["POST"])
def chat():
    """Handle incoming chat messages and return Gemini-generated responses."""
    data = request.get_json(silent=True) or {}
    message = str(data.get("message", "")).strip()
    history = data.get("history", [])
    language = str(data.get("language", "Auto")).strip()

    if not message:
        return jsonify({"error": "Please enter a message before sending."}), 400

    try:
        reply = generate_wellness_reply(message, history, language)
        return jsonify({"reply": reply})
    except ValueError as err:
        return jsonify({"error": str(err)}), 500
    except Exception as err:
        app.logger.exception("Gemini API request failed: %s", err)
        return (
            jsonify(
                {
                    "error": "Unable to reach the AI service right now. Please check your Gemini API key and try again."
                }
            ),
            502,
        )


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    debug_mode = os.environ.get("FLASK_DEBUG", "false").lower() == "true"
    app.run(host="0.0.0.0", port=port, debug=debug_mode)
