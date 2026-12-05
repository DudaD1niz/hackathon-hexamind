"""Servidor Flask do Alerta Lila — prevenção, chat guiado, apoio pós-golpe e comunidade."""

from __future__ import annotations

import os
import sys
from pathlib import Path

from flask import Flask, jsonify, render_template, request, send_from_directory, session

APP_DIR = Path(__file__).resolve().parent
if str(APP_DIR) not in sys.path:
    sys.path.insert(0, str(APP_DIR))

from auth import (  # noqa: E402
    AVATAR_CATALOG,
    HABIT_RISKS,
    authenticate_user,
    get_user_by_id,
    init_auth_db,
    register_user,
    update_user_profile,
)
from community_store import (  # noqa: E402
    CATEGORY_NORMALIZATION,
    add_comment,
    add_story,
    hug_story,
    init_db,
    list_stories,
)
from scam_engine import (  # noqa: E402
    SCAM_CATALOG,
    analyze_incident,
    build_whatsapp_help_message,
    chat_with_lila,
)
from utills.alias_generator import generate_anonymous_username  # noqa: E402


def _current_session_user() -> dict | None:
    if session.get("guest"):
        return {
            "alias": session.get("alias") or "Anônimo",
            "avatar": "anonimo",
            "mode": "guest",
            "habits": [],
            "pending": False,
        }
    user_id = session.get("user_id")
    if isinstance(user_id, int):
        user = get_user_by_id(user_id)
        if user:
            return user
    return None


def create_app() -> Flask:
    """Cria e configura a aplicação Flask."""
    flask_app = Flask(
        __name__,
        template_folder=str(APP_DIR / "templates"),
        static_folder=str(APP_DIR / "static"),
    )
    flask_app.config["MAX_CONTENT_LENGTH"] = 12 * 1024 * 1024  # 12 MB para print/áudio
    flask_app.secret_key = os.environ.get("AMPARA_SECRET_KEY") or "alerta-lila-dev-secret-key"

    init_db()
    init_auth_db()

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
        user = _current_session_user()
        if user:
            return jsonify({"alias": user["alias"], "avatar": user["avatar"], "mode": user["mode"]})
        alias = generate_anonymous_username()
        return jsonify({"alias": alias})

    # ---- Autenticação por pseudônimo e modo visitante ----

    @flask_app.route("/api/auth/alias", methods=["GET", "POST"])
    def auth_alias():
        return jsonify({"alias": generate_anonymous_username()})

    @flask_app.get("/api/auth/me")
    def auth_me():
        user = _current_session_user()
        return jsonify(user or {})

    @flask_app.post("/api/auth/guest")
    def auth_guest():
        session.clear()
        session["guest"] = True
        session["alias"] = "Anônimo"
        return jsonify({"alias": "Anônimo", "avatar": "anonimo", "mode": "guest", "habits": [], "pending": False})

    @flask_app.post("/api/auth/register")
    def auth_register():
        payload = request.get_json(silent=True) or {}
        alias = (payload.get("alias") or "").strip() or generate_anonymous_username()
        avatar = (payload.get("avatar") or "raposa").strip()
        password = payload.get("password") or ""
        try:
            user = register_user(alias=alias, avatar=avatar, password=password)
        except ValueError as exc:
            return jsonify({"error": str(exc)}), 400

        session.clear()
        session["user_id"] = user["id"]
        return jsonify(user), 201

    @flask_app.post("/api/auth/login")
    def auth_login():
        payload = request.get_json(silent=True) or {}
        alias = (payload.get("alias") or "").strip()
        password = payload.get("password") or ""
        try:
            user = authenticate_user(alias=alias, password=password)
        except ValueError as exc:
            return jsonify({"error": str(exc)}), 401

        session.clear()
        session["user_id"] = user["id"]
        return jsonify(user)

    @flask_app.post("/api/auth/profile")
    def auth_profile():
        user = _current_session_user()
        if not user or user.get("mode") == "guest":
            return jsonify({"ok": True})
        payload = request.get_json(silent=True) or {}
        habits = payload.get("habits") if isinstance(payload.get("habits"), list) else []
        updated = update_user_profile(
            user_id=user["id"],
            age_range=str(payload.get("age") or ""),
            gender=str(payload.get("gender") or ""),
            habits=[h for h in habits if isinstance(h, int)],
        )
        return jsonify({"ok": True, "user": updated})

    @flask_app.post("/api/auth/logout")
    def auth_logout():
        session.clear()
        return jsonify({"ok": True})

    # ---- Triagem multimodal e chat da Lila ----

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

    @flask_app.post("/api/lila-chat")
    def lila_chat():
        payload = request.get_json(silent=True) or {}
        message = str(payload.get("message") or "")
        topic = str(payload.get("topic") or "")
        user = _current_session_user()
        habits_summary = ""
        if user and user.get("habits"):
            habits_summary = ", ".join(HABIT_RISKS[i][0] for i in user["habits"] if 0 <= h_idx(i))
        return jsonify(chat_with_lila(message=message, topic=topic, habits_summary=habits_summary))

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

    # ---- Comunidade: relatos, registro de sites/números, curtidas/abraços e comentários ----

    @flask_app.get("/api/stories")
    def get_stories():
        scam_type = request.args.get("scam_type") or None
        if scam_type and scam_type not in SCAM_CATALOG and scam_type not in CATEGORY_NORMALIZATION:
            scam_type = None
        kind = request.args.get("kind", "stories")
        if kind not in {"stories", "registry", "all"}:
            kind = "stories"
        author_alias = None
        if request.args.get("mine") == "1":
            user = _current_session_user()
            author_alias = user["alias"] if user else None
            if not author_alias:
                return jsonify({"stories": []})
        return jsonify({"stories": list_stories(scam_type=scam_type, kind=kind, author_alias=author_alias)})

    @flask_app.post("/api/stories")
    def post_story():
        payload = request.get_json(silent=True) or {}
        message = (payload.get("message") or "").strip()
        if len(message) < 10:
            return jsonify({"error": "Escreva ou dite uma mensagem com pelo menos 10 caracteres."}), 400

        raw_type = payload.get("scam_type", "pix_transferencia")
        scam_type = raw_type if raw_type in CATEGORY_NORMALIZATION else "pix_transferencia"

        indicator = (payload.get("indicator") or "").strip()
        if scam_type in {"site", "numero"} and not indicator:
            return jsonify({"error": "Informe o endereço ou número suspeito para registrar no mural."}), 400

        user = _current_session_user()
        if user and user.get("mode") != "guest":
            alias = user["alias"]
            avatar = AVATAR_CATALOG.get(user.get("avatar", ""), "🦊")
        else:
            alias = (payload.get("alias") or "").strip() or generate_anonymous_username()
            if alias.lower() in {"anonimo", "anônimo"}:
                alias = generate_anonymous_username()
            avatar = (payload.get("avatar") or "").strip()

        title = (payload.get("title") or "").strip()
        age_band = (payload.get("age_band") or payload.get("category") or "Mulher apoiadora").strip()

        created = add_story(
            alias=alias,
            scam_type=scam_type,
            message=message,
            age_band=age_band,
            title=title,
            avatar=avatar,
            indicator=indicator,
        )
        return jsonify({"story": created}), 201

    @flask_app.post("/api/stories/<int:story_id>/hug")
    @flask_app.post("/api/stories/<int:story_id>/like")
    def send_hug(story_id: int):
        updated = hug_story(story_id)
        if not updated:
            return jsonify({"error": "Relato não encontrado."}), 404
        return jsonify({"story": updated})

    @flask_app.post("/api/stories/<int:story_id>/comments")
    def post_comment(story_id: int):
        payload = request.get_json(silent=True) or {}
        message = (payload.get("message") or "").strip()
        if not message:
            return jsonify({"error": "Escreva uma mensagem antes de enviar."}), 400

        user = _current_session_user()
        if user and user.get("mode") != "guest":
            alias = user["alias"]
            avatar = AVATAR_CATALOG.get(user.get("avatar", ""), "🦉")
        else:
            alias = (payload.get("alias") or "").strip() or "Anônimo"
            avatar = "🦉"

        created = add_comment(story_id=story_id, alias=alias, message=message, avatar=avatar)
        if not created:
            return jsonify({"error": "Relato não encontrado."}), 404
        return jsonify({"comment": created}), 201

    return flask_app


def h_idx(i: int) -> bool:
    return 0 <= i < len(HABIT_RISKS)


app = create_app()

if __name__ == "__main__":
    port = int(os.environ.get("PORT", "5001"))
    app.run(host="0.0.0.0", port=port, debug=True)
