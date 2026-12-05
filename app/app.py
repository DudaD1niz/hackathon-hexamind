
"""Servidor Flask do MVP Ampara — Apoio pós-golpe acessível para mulheres."""
"""Servidor Flask do MVP Alerta Lila — apoio pós-golpe acessível para mulheres."""

from __future__ import annotations

import os
import sys
from pathlib import Path

from flask import Flask, jsonify, render_template, request, send_from_directory

APP_DIR = Path(__file__).resolve().parent
if str(APP_DIR) not in sys.path:
    sys.path.insert(0, str(APP_DIR))

from community_store import add_story, hug_story, init_db, list_stories  # noqa: E402
from scam_engine import SCAM_CATALOG, analyze_incident, build_whatsapp_help_message  # noqa: E402
from utills.alias_generator import generate_anonymous_username  # noqa: E402


def create_app() -> Flask:
    """Cria e configura a aplicação Flask."""
    flask_app = Flask(
        __name__,
        template_folder=str(APP_DIR / "templates"),
        static_folder=str(APP_DIR / "static"),
    )
    flask_app.config["MAX_CONTENT_LENGTH"] = 12 * 1024 * 1024  # 12 MB para print/áudio

    init_db()

    @flask_app.get("/")
    def index():
        return render_template("index.html")

    @flask_app.get("/manifest.json")
    def manifest():
        return send_from_directory(
            str(APP_DIR / "static"),
            "manifest.json",
            mimetype="application/manifest+json",
        )

    @flask_app.get("/sw.js")
    def service_worker():
        response = send_from_directory(
            str(APP_DIR / "static"),
            "sw.js",
            mimetype="application/javascript",
        )
        response.headers["Cache-Control"] = "no-cache"
        return response

    @flask_app.post("/api/session")
    def create_session():
        alias = generate_anonymous_username()
        return jsonify({"alias": alias})

    @flask_app.post("/api/analyze")
    def analyze():
        if request.content_type and "multipart/form-data" in request.content_type:
            description = request.form.get("description", "")
            explicit_type = request.form.get("scam_type") or None
            raw_minutes = request.form.get("minutes_ago")
            screenshot = request.files.get("screenshot")
            audio = request.files.get("audio")
        else:
            payload = request.get_json(silent=True) or {}
            description = payload.get("description", "")
            explicit_type = payload.get("scam_type") or None
            raw_minutes = payload.get("minutes_ago")
            screenshot = None
            audio = None

        minutes_ago: int | None = None
        if raw_minutes not in (None, ""):
            try:
                minutes_ago = max(0, int(raw_minutes))
            except (TypeError, ValueError):
                minutes_ago = None

        image_bytes = screenshot.read() if screenshot and screenshot.filename else None
        image_mime = screenshot.mimetype if screenshot and screenshot.filename else None
        audio_bytes = audio.read() if audio and audio.filename else None
        audio_mime = audio.mimetype if audio and audio.filename else None

        result = analyze_incident(
            description=description,
            explicit_type=explicit_type,
            minutes_ago=minutes_ago,
            image_bytes=image_bytes,
            image_mime=image_mime,
            audio_bytes=audio_bytes,
            audio_mime=audio_mime,
        )
        return jsonify(result)

    @flask_app.post("/api/whatsapp-message")
    def whatsapp_message():
        payload = request.get_json(silent=True) or {}
        scam_type = payload.get("scam_type", "pix_transferencia")
        if not isinstance(scam_type, str) or scam_type not in SCAM_CATALOG:
            scam_type = "pix_transferencia"

        recipient_label = payload.get("recipient_label", "filho(a)")
        recipient_name = payload.get("recipient_name", "")
        custom_note = payload.get("custom_note", "")
        if not isinstance(recipient_label, str):
            recipient_label = "filho(a)"
        if not isinstance(recipient_name, str):
            recipient_name = ""
        if not isinstance(custom_note, str):
            custom_note = ""

        return jsonify(
            build_whatsapp_help_message(
                scam_type=scam_type,
                recipient_label=recipient_label,
                recipient_name=recipient_name,
                custom_note=custom_note,
            )
        )

    @flask_app.get("/api/stories")
    def get_stories():
        scam_type = request.args.get("scam_type") or None
        if scam_type and scam_type not in SCAM_CATALOG:
            scam_type = None
        return jsonify({"stories": list_stories(scam_type=scam_type)})

    @flask_app.post("/api/stories")
    def post_story():
        payload = request.get_json(silent=True) or {}
        message = (payload.get("message") or "").strip()
        if len(message) < 10:
            return jsonify({"error": "Escreva ou dite uma mensagem com pelo menos 10 caracteres."}), 400

        scam_type = payload.get("scam_type", "pix_transferencia")
        if scam_type not in SCAM_CATALOG:
            scam_type = "pix_transferencia"

        alias = (payload.get("alias") or "").strip() or generate_anonymous_username()
        age_band = (payload.get("age_band") or "Mulher apoiadora").strip()
        created = add_story(alias=alias, scam_type=scam_type, message=message, age_band=age_band)
        return jsonify({"story": created}), 201

    @flask_app.post("/api/stories/<int:story_id>/hug")
    def send_hug(story_id: int):
        updated = hug_story(story_id)
        if not updated:
            return jsonify({"error": "Relato não encontrado."}), 404
        return jsonify({"story": updated})

    return flask_app


app = create_app()

if __name__ == "__main__":
    port = int(os.environ.get("PORT", "5001"))
    app.run(host="0.0.0.0", port=port, debug=True)
