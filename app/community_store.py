"""Armazenamento SQLite para relatos anônimos de apoio entre mulheres."""

from __future__ import annotations

import os
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

DEFAULT_DB_PATH = Path(__file__).resolve().parent / "data" / "ampara.db"

SEED_STORIES = [
    (
        "CorujaCuidadosa42",
        "pix_transferencia",
        "67 anos",
        "Recebi mensagem de um número novo dizendo que era minha filha com o celular quebrado. "
        "Fiquei desesperada para ajudar e fiz o Pix. Depois liguei no banco, pedi o MED e fiz o B.O. "
        "Consegui recuperar parte do valor e, o mais importante, perdi o medo de contar pra minha filha.",
        18,
    ),
    (
        "CapivaraAtenta77",
        "pix_transferencia",
        "54 anos",
        "Ligaram dizendo ser da central de segurança do meu banco e me induziram a fazer uma transferência. "
        "Me senti muito mal nos primeiros dias, mas entendi que eles usam técnicas profissionais de pressa. "
        "Hoje faço tudo com calma e conferindo antes.",
        11,
    ),
    (
        "AbelhaObservadora31",
        "whatsapp_clonado",
        "71 anos",
        "Pedi um remédio pelo WhatsApp e me pediram um código que chegou por SMS. "
        "Clonaram meu número e pediram dinheiro para minhas amigas da igreja. "
        "Minha neta me ajudou a avisar todo mundo e ativamos a trava de 6 dígitos. Hoje estou tranquila!",
        24,
    ),
    (
        "BorboletaSegura15",
        "whatsapp_clonado",
        "43 anos",
        "Roubaram meu WhatsApp na hora do almoço. O susto foi enorme, mas segui o passo a passo, "
        "mandei e-mail pro suporte e recuperei no dia seguinte. Não carregue culpa!",
        9,
    ),
    (
        "TartarugaEsperta18",
        "golpe_amor_chantagem",
        "64 anos",
        "Conversei por meses com um homem que dizia ser engenheiro viúvo morando fora. "
        "Quando pediu dinheiro para liberar uma mala no aeroporto, acabei mandando. "
        "Tive muita vergonha no começo, mas ao ouvir outras mulheres entendi que fui vítima de crime, não de ingenuidade.",
        32,
    ),
    (
        "RaposaCorajosa88",
        "golpe_amor_chantagem",
        "39 anos",
        "Fui chantageada depois de confiar em alguém na internet. Achei que estava sozinha, "
        "mas bloqueei o contato, guardei os prints e fiz o boletim. Cortar o contato é o que faz parar.",
        14,
    ),
    (
        "LontraLigada23",
        "compra_boleto_falso",
        "62 anos",
        "Comprei uma panela em promoção que apareceu no Instagram e o site era idêntico ao da loja grande. "
        "Com o texto pronto consegui contestar no meu cartão e cancelar a cobrança. Não desista de ir atrás!",
        16,
    ),
    (
        "AraraObservadora50",
        "compra_boleto_falso",
        "69 anos",
        "Mandaram um boleto falso dizendo que era taxa de entrega e também tentaram me oferecer empréstimo do INSS. "
        "Conferi tudo no aplicativo oficial Meu INSS e bloqueei meu benefício para empréstimos. Dá alívio ter controle de novo.",
        21,
    ),
]


def _get_conn(db_path: Path | str = DEFAULT_DB_PATH) -> sqlite3.Connection:
    path = Path(db_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(path))
    conn.row_factory = sqlite3.Row
    return conn


def init_db(db_path: Path | str | None = None) -> Path:
    """Inicializa a tabela de relatos e popula histórias iniciais se estiver vazia."""
    resolved = Path(db_path or os.environ.get("AMPARA_DB_PATH") or DEFAULT_DB_PATH)
    with _get_conn(resolved) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS stories (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                alias TEXT NOT NULL,
                scam_type TEXT NOT NULL,
                age_band TEXT NOT NULL DEFAULT 'Mulher apoiadora',
                message TEXT NOT NULL,
                hugs INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            )
            """
        )
        count = conn.execute("SELECT COUNT(*) FROM stories").fetchone()[0]
        if count == 0:
            now = datetime.now(timezone.utc).isoformat()
            conn.executemany(
                """
                INSERT INTO stories (alias, scam_type, age_band, message, hugs, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                [(a, s, age, msg, hugs, now) for (a, s, age, msg, hugs) in SEED_STORIES],
            )
        conn.commit()
    return resolved


def list_stories(scam_type: str | None = None, db_path: Path | str | None = None) -> list[dict[str, Any]]:
    """Lista relatos acolhedores filtrados opcionalmente pelo tipo de golpe."""
    resolved = init_db(db_path)
    with _get_conn(resolved) as conn:
        if scam_type:
            rows = conn.execute(
                """
                SELECT id, alias, scam_type, age_band, message, hugs, created_at
                FROM stories
                WHERE scam_type = ?
                ORDER BY id DESC
                LIMIT 20
                """,
                (scam_type,),
            ).fetchall()
        else:
            rows = conn.execute(
                """
                SELECT id, alias, scam_type, age_band, message, hugs, created_at
                FROM stories
                ORDER BY id DESC
                LIMIT 20
                """
            ).fetchall()
    return [dict(row) for row in rows]


def add_story(
    alias: str,
    scam_type: str,
    message: str,
    age_band: str = "Mulher apoiadora",
    db_path: Path | str | None = None,
) -> dict[str, Any]:
    """Salva um novo relato anônimo de encorajamento."""
    resolved = init_db(db_path)
    cleaned_msg = message.strip()[:500]
    cleaned_age = (age_band or "Mulher apoiadora").strip()[:40]
    now = datetime.now(timezone.utc).isoformat()

    with _get_conn(resolved) as conn:
        cur = conn.execute(
            """
            INSERT INTO stories (alias, scam_type, age_band, message, hugs, created_at)
            VALUES (?, ?, ?, ?, 1, ?)
            """,
            (alias, scam_type, cleaned_age, cleaned_msg, now),
        )
        new_id = cur.lastrowid
        row = conn.execute(
            "SELECT id, alias, scam_type, age_band, message, hugs, created_at FROM stories WHERE id = ?",
            (new_id,),
        ).fetchone()
        conn.commit()
    return dict(row)


def hug_story(story_id: int, db_path: Path | str | None = None) -> dict[str, Any] | None:
    """Incrementa o contador de abraços acolhedores de um relato."""
    resolved = init_db(db_path)
    with _get_conn(resolved) as conn:
        conn.execute("UPDATE stories SET hugs = hugs + 1 WHERE id = ?", (story_id,))
        row = conn.execute(
            "SELECT id, alias, scam_type, age_band, message, hugs, created_at FROM stories WHERE id = ?",
            (story_id,),
        ).fetchone()
        conn.commit()
    return dict(row) if row else None
