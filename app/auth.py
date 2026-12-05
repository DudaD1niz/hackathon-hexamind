"""Autenticação leve por pseudônimo, avatares e mapeamento opcional de hábitos digitais."""

from __future__ import annotations

import json
import os
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from werkzeug.security import check_password_hash, generate_password_hash

DEFAULT_DB_PATH = Path(__file__).resolve().parent / "data" / "ampara.db"

AVATAR_CATALOG: dict[str, str] = {
    "pato": "🦆",
    "raposa": "🦊",
    "coruja": "🦉",
    "gato": "🐱",
    "capivara": "🐹",
    "lontra": "🦦",
    "panda": "🐼",
    "coelho": "🐰",
    "urso": "🐻",
}

HABIT_RISKS: list[tuple[str, str]] = [
    ("Faço compras frequentes na internet", "Lojas falsas e ofertas enganosas"),
    ("Vejo muita notícia em grupos de conversa", "Links maliciosos e notícias falsas"),
    ("Uso muito Instagram", "Perfis falsos e promoções fraudulentas"),
    ("Uso WhatsApp todos os dias", "Falsos contatos e pedidos de dinheiro"),
    ("Faço Pix e uso aplicativos de banco", "Fraudes bancárias e falsos atendentes"),
    ("Procuro emprego ou renda extra online", "Vagas falsas e golpes de tarefas"),
    ("Uso sites de namoro ou redes de amizade", "Golpes de relacionamento"),
    ("Jogo online ou compro itens de jogos", "Falsas vendas e roubo de contas"),
]


def _resolve_db_path(db_path: Path | str | None = None) -> Path:
    return Path(db_path or os.environ.get("AMPARA_DB_PATH") or DEFAULT_DB_PATH)


def _get_conn(db_path: Path) -> sqlite3.Connection:
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(db_path))
    conn.row_factory = sqlite3.Row
    return conn


def _row_to_user(row: sqlite3.Row) -> dict[str, Any]:
    try:
        habits = json.loads(row["habits_json"] or "[]")
        if not isinstance(habits, list):
            habits = []
    except json.JSONDecodeError:
        habits = []

    return {
        "id": row["id"],
        "alias": row["alias"],
        "avatar": row["avatar"] if row["avatar"] in AVATAR_CATALOG else "raposa",
        "mode": "demo" if row["alias"] == "PatoSolar42" else "account",
        "age_range": row["age_range"] or "",
        "gender": row["gender"] or "",
        "habits": [int(h) for h in habits if isinstance(h, int) and 0 <= h < len(HABIT_RISKS)],
        "pending": bool(row["pending"]),
    }


def init_auth_db(db_path: Path | str | None = None) -> Path:
    """Inicializa a tabela de usuários por pseudônimo e garante a conta demo padrão."""
    resolved = _resolve_db_path(db_path)
    with _get_conn(resolved) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                alias TEXT NOT NULL UNIQUE COLLATE NOCASE,
                avatar TEXT NOT NULL DEFAULT 'raposa',
                password_hash TEXT NOT NULL DEFAULT '',
                age_range TEXT NOT NULL DEFAULT '',
                gender TEXT NOT NULL DEFAULT '',
                habits_json TEXT NOT NULL DEFAULT '[]',
                pending INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL
            )
            """
        )
        demo_row = conn.execute(
            "SELECT id FROM users WHERE alias = ? COLLATE NOCASE",
            ("PatoSolar42",),
        ).fetchone()
        if not demo_row:
            now = datetime.now(timezone.utc).isoformat()
            conn.execute(
                """
                INSERT INTO users (alias, avatar, password_hash, age_range, gender, habits_json, pending, created_at)
                VALUES (?, ?, ?, '', '', ?, 0, ?)
                """,
                ("PatoSolar42", "pato", generate_password_hash("senha1234"), "[3, 4]", now),
            )
        conn.commit()
    return resolved


def register_user(
    alias: str,
    avatar: str = "raposa",
    password: str = "",
    db_path: Path | str | None = None,
) -> dict[str, Any]:
    """Cria um novo perfil anônimo por pseudônimo."""
    cleaned_alias = (alias or "").strip()[:40]
    if len(cleaned_alias) < 3 or cleaned_alias.lower() in {"anonimo", "anônimo"}:
        raise ValueError("Escolha ou sorteie um pseudônimo válido.")

    cleaned_avatar = avatar if avatar in AVATAR_CATALOG else "raposa"
    pw_hash = generate_password_hash(password) if password else ""
    now = datetime.now(timezone.utc).isoformat()

    resolved = init_auth_db(db_path)
    with _get_conn(resolved) as conn:
        existing = conn.execute(
            "SELECT id FROM users WHERE alias = ? COLLATE NOCASE",
            (cleaned_alias,),
        ).fetchone()
        if existing:
            raise ValueError("Esse pseudônimo já está em uso. Sorteie outro nome.")

        cur = conn.execute(
            """
            INSERT INTO users (alias, avatar, password_hash, pending, created_at)
            VALUES (?, ?, ?, 1, ?)
            """,
            (cleaned_alias, cleaned_avatar, pw_hash, now),
        )
        row = conn.execute("SELECT * FROM users WHERE id = ?", (cur.lastrowid,)).fetchone()
        conn.commit()
    return _row_to_user(row)


def authenticate_user(
    alias: str,
    password: str = "",
    db_path: Path | str | None = None,
) -> dict[str, Any]:
    """Autentica um perfil existente por pseudônimo (e senha, quando definida)."""
    cleaned_alias = (alias or "").strip()
    if not cleaned_alias:
        raise ValueError("Informe o nome de usuário.")

    resolved = init_auth_db(db_path)
    with _get_conn(resolved) as conn:
        row = conn.execute(
            "SELECT * FROM users WHERE alias = ? COLLATE NOCASE",
            (cleaned_alias,),
        ).fetchone()

    if not row:
        raise ValueError("Perfil não encontrado. Crie um novo perfil ou entre como anônimo.")

    stored_hash = row["password_hash"] or ""
    if stored_hash:
        if not password or not check_password_hash(stored_hash, password):
            raise ValueError("Senha incorreta para este pseudônimo.")

    return _row_to_user(row)


def update_user_profile(
    user_id: int,
    age_range: str = "",
    gender: str = "",
    habits: list[int] | None = None,
    db_path: Path | str | None = None,
) -> dict[str, Any] | None:
    """Salva o mapeamento opcional de rotina digital e marca perfil como concluído."""
    valid_habits = sorted(
        {int(h) for h in (habits or []) if isinstance(h, int) and 0 <= h < len(HABIT_RISKS)}
    )
    resolved = init_auth_db(db_path)
    with _get_conn(resolved) as conn:
        conn.execute(
            """
            UPDATE users
            SET age_range = ?, gender = ?, habits_json = ?, pending = 0
            WHERE id = ?
            """,
            ((age_range or "")[:30], (gender or "")[:30], json.dumps(valid_habits), user_id),
        )
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        conn.commit()
    return _row_to_user(row) if row else None


def get_user_by_id(user_id: int, db_path: Path | str | None = None) -> dict[str, Any] | None:
    """Busca usuário autenticado pelo ID."""
    resolved = init_auth_db(db_path)
    with _get_conn(resolved) as conn:
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    return _row_to_user(row) if row else None
