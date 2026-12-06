"""Armazenamento SQLite para relatos anônimos, registros de golpes e comentários."""

from __future__ import annotations

import os
import re
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

DEFAULT_DB_PATH = Path(__file__).resolve().parent / "data" / "ampara.db"

SEED_STORIES = [
    (
        "CorujaCuidadosa42",
        "🦉",
        "pix_transferencia",
        "67 anos",
        "Falso pedido de ajuda pelo WhatsApp",
        "Recebi mensagem de um número novo dizendo que era minha filha com o celular quebrado. "
        "Fiquei desesperada para ajudar e fiz o Pix. Depois liguei no banco, pedi o MED e fiz o B.O. "
        "Consegui recuperar parte do valor e, o mais importante, perdi o medo de contar pra minha filha.",
        "",
        "",
        18,
        18,
        "Relato fictício",
    ),
    (
        "CapivaraAtenta77",
        "🐹",
        "pix_transferencia",
        "54 anos",
        "Ligação da falsa central do banco",
        "Ligaram dizendo ser da central de segurança do meu banco e me induziram a fazer uma transferência. "
        "Me senti muito mal nos primeiros dias, mas entendi que eles usam técnicas profissionais de pressa. "
        "Hoje faço tudo com calma e conferindo antes.",
        "",
        "",
        11,
        11,
        "Relato fictício",
    ),
    (
        "AbelhaObservadora31",
        "🐝",
        "whatsapp_clonado",
        "71 anos",
        "Código SMS pedido por falso contato",
        "Pedi um remédio pelo WhatsApp e me pediram um código que chegou por SMS. "
        "Clonaram meu número e pediram dinheiro para minhas amigas da igreja. "
        "Minha neta me ajudou a avisar todo mundo e ativamos a trava de 6 dígitos. Hoje estou tranquila!",
        "",
        "",
        24,
        24,
        "Relato fictício",
    ),
    (
        "BorboletaSegura15",
        "🦋",
        "whatsapp_clonado",
        "43 anos",
        "Recuperação rápida do WhatsApp",
        "Roubaram meu WhatsApp na hora do almoço. O susto foi enorme, mas segui o passo a passo, "
        "mandei e-mail pro suporte e recuperei no dia seguinte. Não carregue culpa!",
        "",
        "",
        9,
        9,
        "Relato fictício",
    ),
    (
        "TartarugaEsperta18",
        "🐢",
        "golpe_amor_chantagem",
        "64 anos",
        "Falso perfil afetivo e pedido de dinheiro",
        "Conversei por meses com um homem que dizia ser engenheiro viúvo morando fora. "
        "Quando pediu dinheiro para liberar uma mala no aeroporto, acabei mandando. "
        "Tive muita vergonha no começo, mas ao ouvir outras mulheres entendi que fui vítima de crime, não de ingenuidade.",
        "",
        "",
        32,
        32,
        "Relato fictício",
    ),
    (
        "RaposaCorajosa88",
        "🦊",
        "golpe_amor_chantagem",
        "39 anos",
        "Bloquear e guardar provas fez parar",
        "Fui chantageada depois de confiar em alguém na internet. Achei que estava sozinha, "
        "mas bloqueei o contato, guardei os prints e fiz o boletim. Cortar o contato é o que faz parar.",
        "",
        "",
        14,
        14,
        "Relato fictício",
    ),
    (
        "LontraLigada23",
        "🦦",
        "compra_boleto_falso",
        "62 anos",
        "Loja falsa parecida com a oficial",
        "Comprei uma panela em promoção que apareceu no Instagram e o site era idêntico ao da loja grande. "
        "Com o texto pronto consegui contestar no meu cartão e cancelar a cobrança. Não desista de ir atrás!",
        "",
        "",
        16,
        16,
        "Relato fictício",
    ),
    (
        "AraraObservadora50",
        "🦜",
        "compra_boleto_falso",
        "69 anos",
        "Boleto falso e proteção no Meu INSS",
        "Mandaram um boleto falso dizendo que era taxa de entrega e também tentaram me oferecer empréstimo do INSS. "
        "Conferi tudo no aplicativo oficial Meu INSS e bloqueei meu benefício para empréstimos. Dá alívio ter controle de novo.",
        "",
        "",
        21,
        21,
        "Relato fictício",
    ),
]

SEED_COMMUNITY_EXTRAS = [
    {
        "alias": "RaposaCuriosa27",
        "avatar": "🦊",
        "scam_type": "compra_boleto_falso",
        "age_band": "Compras online",
        "title": "Sofri um golpe no WhatsApp em um grupo de ofertas da Shein",
        "message": (
            "Gente, fui atrás de uma blusinha e voltei com uma aula de segurança digital que eu NÃO pedi. "
            "Entrei num grupo de ofertas da Shein, apareceu uma promoção absurda e eu, emocionada com o desconto, "
            "fiz um Pix. Adivinhem? Nem blusinha, nem dinheiro, nem resposta da loja.\n\n"
            "Agora estou tentando resolver com o banco. Fica o alerta: confiram as ofertas no aplicativo oficial e "
            "desconfiem de links e pagamentos por fora. O desconto era de 80%, mas o arrependimento veio em 100%."
        ),
        "indicator": "",
        "lila_verdict": "",
        "hugs": 24,
        "likes": 24,
        "time_label": "Há 2 horas · Relato ilustrativo",
        "comments": [
            ("CorujaAtenta81", "🦉", "Amiga, aconteceu comigo também! Era um grupo cheio de mensagens fingindo que todo mundo tinha recebido.", 0),
            ("PandaCurioso19", "🐼", "Você conseguiu o dinheiro de volta?", 0),
            ("RaposaCuriosa27", "🦊", "Ainda estou pedindo a contestação no banco, mas acho que vai dar certo! Já guardei os prints e o comprovante.", 1),
            ("CoelhoLigado56", "🐰", "Obrigada pelo aviso! Quase entrei num grupo igual ontem. Já saí correndo.", 0),
        ],
    },
    {
        "alias": "GatoSolar64",
        "avatar": "🐱",
        "scam_type": "site",
        "age_band": "Site denunciado",
        "title": "Cuidado com páginas que imitam o Facebook!",
        "message": (
            "Gente, não confiem em páginas com endereços parecidos com o original. "
            "Parecia o Face real, mas, quando coloquei meu e-mail e senha, perdi o acesso à minha conta. "
            "Confiram sempre o endereço antes de fazer login."
        ),
        "indicator": "www[.]faceebook[.]com",
        "lila_verdict": (
            "Endereço sinalizado como não confiável. Os relatos da comunidade e os indicadores de segurança "
            "apontam risco de roubo de credenciais. Evite inserir seus dados."
        ),
        "hugs": 38,
        "likes": 38,
        "time_label": "Há 1 hora · Registro ilustrativo",
        "comments": [
            ("CorujaSerena31", "🦉", "Já recebi um link parecido! A diferença de uma letrinha passa muito despercebida.", 0),
            ("PatoSolar42", "🦆", "Você conseguiu recuperar a conta?", 0),
            ("GatoSolar64", "🐱", "Estou seguindo a recuperação pelo site oficial e trocando minhas senhas. Obrigada pelo apoio!", 1),
        ],
    },
    {
        "alias": "PandaAtento22",
        "avatar": "🐼",
        "scam_type": "numero",
        "age_band": "Ligação suspeita",
        "title": "Falsa central de atendimento",
        "message": "Disseram ser do banco e pediram um código por telefone. Não compartilhei e confirmei pelo aplicativo oficial.",
        "indicator": "(00) 98742-6315",
        "lila_verdict": "Não informe códigos de segurança por telefone. Procure sempre o canal oficial da instituição.",
        "hugs": 16,
        "likes": 16,
        "time_label": "Há 3 horas · Registro ilustrativo",
        "comments": [],
    },
    {
        "alias": "CorujaVeloz73",
        "avatar": "🦉",
        "scam_type": "site",
        "age_band": "Site denunciado",
        "title": "Cupom de desconto que não existia",
        "message": "Recebi uma promoção de 90% e pediram um Pix para liberar o desconto. Desconfiei e não paguei.",
        "indicator": "cupom-relampago[.]com",
        "lila_verdict": "Endereço sinalizado por apresentar indícios de falsa promoção. Confira ofertas diretamente no aplicativo oficial.",
        "hugs": 12,
        "likes": 12,
        "time_label": "Há 5 horas · Registro ilustrativo",
        "comments": [
            ("GatoSolar64", "🐱", "Esses descontos absurdos sempre me deixam desconfiado.", 0),
            ("RaposaCuriosa27", "🦊", "Passei por algo parecido. Obrigada por avisar!", 0),
        ],
    },
]

CATEGORY_NORMALIZATION = {
    "financeiro": "pix_transferencia",
    "pix_transferencia": "pix_transferencia",
    "whatsapp_clonado": "whatsapp_clonado",
    "dados": "whatsapp_clonado",
    "catfish": "golpe_amor_chantagem",
    "chantagem": "golpe_amor_chantagem",
    "golpe_amor_chantagem": "golpe_amor_chantagem",
    "compras": "compra_boleto_falso",
    "compra_boleto_falso": "compra_boleto_falso",
    "site": "site",
    "numero": "numero",
    "outro": "outro",
}


def _avatar_from_alias(alias: str) -> str:
    lowered = (alias or "").lower()
    for key, emoji in [
        ("coruja", "🦉"),
        ("capivara", "🐹"),
        ("abelha", "🐝"),
        ("borboleta", "🦋"),
        ("tartaruga", "🐢"),
        ("raposa", "🦊"),
        ("lontra", "🦦"),
        ("arara", "🦜"),
        ("pato", "🦆"),
        ("gato", "🐱"),
        ("gata", "🐱"),
        ("panda", "🐼"),
        ("coelho", "🐰"),
        ("urso", "🐻"),
    ]:
        if key in lowered:
            return emoji
    return "🦊"


def _defang_indicator(raw: str) -> str:
    cleaned = (raw or "").strip()[:180]
    if not cleaned:
        return ""
    if re.search(r"[a-zA-Z]", cleaned) or "http" in cleaned.lower():
        return cleaned.replace(".", "[.]")
    return cleaned


def _get_conn(db_path: Path | str = DEFAULT_DB_PATH) -> sqlite3.Connection:
    path = Path(db_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(path))
    conn.row_factory = sqlite3.Row
    return conn


def init_db(db_path: Path | str | None = None) -> Path:
    """Inicializa e migra tabelas de relatos, registros de risco e comentários."""
    resolved = Path(db_path or os.environ.get("AMPARA_DB_PATH") or DEFAULT_DB_PATH)
    with _get_conn(resolved) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS stories (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                alias TEXT NOT NULL,
                avatar TEXT NOT NULL DEFAULT '🦊',
                scam_type TEXT NOT NULL,
                age_band TEXT NOT NULL DEFAULT 'Mulher apoiadora',
                title TEXT NOT NULL DEFAULT '',
                message TEXT NOT NULL,
                indicator TEXT NOT NULL DEFAULT '',
                lila_verdict TEXT NOT NULL DEFAULT '',
                hugs INTEGER NOT NULL DEFAULT 0,
                likes INTEGER NOT NULL DEFAULT 0,
                time_label TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL
            )
            """
        )

        existing_cols = {
            row["name"] for row in conn.execute("PRAGMA table_info(stories)").fetchall()
        }
        migrations = [
            ("avatar", "TEXT NOT NULL DEFAULT '🦊'"),
            ("title", "TEXT NOT NULL DEFAULT ''"),
            ("indicator", "TEXT NOT NULL DEFAULT ''"),
            ("lila_verdict", "TEXT NOT NULL DEFAULT ''"),
            ("likes", "INTEGER NOT NULL DEFAULT 0"),
            ("time_label", "TEXT NOT NULL DEFAULT ''"),
        ]
        for col_name, col_def in migrations:
            if col_name not in existing_cols:
                conn.execute(f"ALTER TABLE stories ADD COLUMN {col_name} {col_def}")

        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS story_comments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                story_id INTEGER NOT NULL,
                alias TEXT NOT NULL,
                avatar TEXT NOT NULL DEFAULT '🦉',
                message TEXT NOT NULL,
                is_author INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                FOREIGN KEY (story_id) REFERENCES stories(id) ON DELETE CASCADE
            )
            """
        )

        count = conn.execute("SELECT COUNT(*) FROM stories").fetchone()[0]
        now = datetime.now(timezone.utc).isoformat()
        if count == 0:
            conn.executemany(
                """
                INSERT INTO stories (
                    alias, avatar, scam_type, age_band, title, message,
                    indicator, lila_verdict, hugs, likes, time_label, created_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                [
                    (a, av, s, age, title, msg, ind, verd, hugs, likes, tlbl, now)
                    for (a, av, s, age, title, msg, ind, verd, hugs, likes, tlbl) in SEED_STORIES
                ],
            )
        else:
            rows = conn.execute("SELECT id, alias, avatar, hugs, likes FROM stories").fetchall()
            for r in rows:
                av = r["avatar"] or _avatar_from_alias(r["alias"])
                if r["avatar"] == "🦊" and "raposa" not in r["alias"].lower():
                    av = _avatar_from_alias(r["alias"])
                likes_val = r["likes"] if r["likes"] else r["hugs"]
                conn.execute(
                    "UPDATE stories SET avatar = ?, likes = ? WHERE id = ?",
                    (av, likes_val, r["id"]),
                )

        conn.execute(
            "UPDATE stories SET time_label = 'Relato fictício' WHERE time_label = 'Exemplo de superação'"
        )

        registry_count = conn.execute("SELECT COUNT(*) FROM stories WHERE indicator != ''").fetchone()[0]
        if registry_count == 0:
            for item in SEED_COMMUNITY_EXTRAS:
                cur = conn.execute(
                    """
                    INSERT INTO stories (
                        alias, avatar, scam_type, age_band, title, message,
                        indicator, lila_verdict, hugs, likes, time_label, created_at
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        item["alias"],
                        item["avatar"],
                        item["scam_type"],
                        item["age_band"],
                        item["title"],
                        item["message"],
                        item["indicator"],
                        item["lila_verdict"],
                        item["hugs"],
                        item["likes"],
                        item["time_label"],
                        now,
                    ),
                )
                story_id = cur.lastrowid
                for c_alias, c_avatar, c_msg, is_auth in item["comments"]:
                    conn.execute(
                        """
                        INSERT INTO story_comments (story_id, alias, avatar, message, is_author, created_at)
                        VALUES (?, ?, ?, ?, ?, ?)
                        """,
                        (story_id, c_alias, c_avatar, c_msg, is_auth, now),
                    )
        conn.commit()
    return resolved


def _attach_comments(conn: sqlite3.Connection, items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    if not items:
        return items
    ids = [item["id"] for item in items]
    placeholders = ",".join("?" for _ in ids)
    rows = conn.execute(
        f"""
        SELECT id, story_id, alias, avatar, message, is_author, created_at
        FROM story_comments
        WHERE story_id IN ({placeholders})
        ORDER BY id ASC
        """,
        ids,
    ).fetchall()
    by_story: dict[int, list[dict[str, Any]]] = {sid: [] for sid in ids}
    for row in rows:
        d = dict(row)
        d["is_author"] = bool(d["is_author"])
        by_story.setdefault(row["story_id"], []).append(d)
    for item in items:
        item["comments"] = by_story.get(item["id"], [])
    return items


def list_stories(
    scam_type: str | None = None,
    kind: str = "stories",
    author_alias: str | None = None,
    db_path: Path | str | None = None,
) -> list[dict[str, Any]]:
    """Lista relatos da comunidade ou registros de sites e números suspeitos."""
    resolved = init_db(db_path)
    where_clauses: list[str] = []
    params: list[Any] = []

    if kind == "registry":
        where_clauses.append("indicator != ''")
    elif kind == "stories":
        where_clauses.append("indicator = ''")

    if scam_type:
        norm = CATEGORY_NORMALIZATION.get(scam_type, scam_type)
        where_clauses.append("(scam_type = ? OR scam_type = ?)")
        params.extend([scam_type, norm])

    if author_alias:
        where_clauses.append("alias = ? COLLATE NOCASE")
        params.append(author_alias.strip())

    where_sql = f"WHERE {' AND '.join(where_clauses)}" if where_clauses else ""

    with _get_conn(resolved) as conn:
        rows = conn.execute(
            f"""
            SELECT id, alias, avatar, scam_type, age_band, title, message,
                   indicator, lila_verdict, hugs, likes, time_label, created_at
            FROM stories
            {where_sql}
            ORDER BY id DESC
            LIMIT 30
            """,
            params,
        ).fetchall()
        items = [dict(row) for row in rows]
        return _attach_comments(conn, items)


def add_story(
    alias: str,
    scam_type: str,
    message: str,
    age_band: str = "Mulher apoiadora",
    title: str = "",
    avatar: str = "",
    indicator: str = "",
    lila_verdict: str = "",
    db_path: Path | str | None = None,
) -> dict[str, Any]:
    """Salva um novo relato anônimo ou denúncia de site/número suspeito."""
    resolved = init_db(db_path)
    cleaned_msg = (message or "").strip()[:800]
    cleaned_title = (title or "").strip()[:120]
    cleaned_age = (age_band or "Mulher apoiadora").strip()[:40]
    cleaned_avatar = avatar.strip() if avatar else _avatar_from_alias(alias)
    cleaned_indicator = _defang_indicator(indicator)
    cleaned_verdict = (lila_verdict or "").strip()
    if cleaned_indicator and not cleaned_verdict:
        cleaned_verdict = (
            "Registro enviado pela comunidade e em verificação. Evite informar senhas, "
            "códigos SMS ou fazer pagamentos fora dos canais oficiais."
        )
    now = datetime.now(timezone.utc).isoformat()

    with _get_conn(resolved) as conn:
        cur = conn.execute(
            """
            INSERT INTO stories (
                alias, avatar, scam_type, age_band, title, message,
                indicator, lila_verdict, hugs, likes, time_label, created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 1, 'Agora mesmo', ?)
            """,
            (
                alias,
                cleaned_avatar,
                scam_type,
                cleaned_age,
                cleaned_title,
                cleaned_msg,
                cleaned_indicator,
                cleaned_verdict,
                now,
            ),
        )
        new_id = cur.lastrowid
        row = conn.execute(
            """
            SELECT id, alias, avatar, scam_type, age_band, title, message,
                   indicator, lila_verdict, hugs, likes, time_label, created_at
            FROM stories WHERE id = ?
            """,
            (new_id,),
        ).fetchone()
        item = dict(row)
        item["comments"] = []
        conn.commit()
    return item


def hug_story(story_id: int, db_path: Path | str | None = None) -> dict[str, Any] | None:
    """Incrementa o contador de abraços/curtidas de um relato."""
    resolved = init_db(db_path)
    with _get_conn(resolved) as conn:
        conn.execute(
            "UPDATE stories SET hugs = hugs + 1, likes = likes + 1 WHERE id = ?",
            (story_id,),
        )
        row = conn.execute(
            """
            SELECT id, alias, avatar, scam_type, age_band, title, message,
                   indicator, lila_verdict, hugs, likes, time_label, created_at
            FROM stories WHERE id = ?
            """,
            (story_id,),
        ).fetchone()
        conn.commit()
        if not row:
            return None
        items = _attach_comments(conn, [dict(row)])
        return items[0]


def add_comment(
    story_id: int,
    alias: str,
    message: str,
    avatar: str = "",
    db_path: Path | str | None = None,
) -> dict[str, Any] | None:
    """Adiciona uma resposta acolhedora em um relato ou denúncia."""
    cleaned = (message or "").strip()[:500]
    if not cleaned:
        return None
    resolved = init_db(db_path)
    now = datetime.now(timezone.utc).isoformat()
    with _get_conn(resolved) as conn:
        story_row = conn.execute("SELECT id, alias FROM stories WHERE id = ?", (story_id,)).fetchone()
        if not story_row:
            return None
        is_author = 1 if story_row["alias"].lower() == (alias or "").strip().lower() else 0
        chosen_avatar = avatar.strip() if avatar else _avatar_from_alias(alias)
        cur = conn.execute(
            """
            INSERT INTO story_comments (story_id, alias, avatar, message, is_author, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (story_id, alias, chosen_avatar, cleaned, is_author, now),
        )
        comment_row = conn.execute(
            "SELECT id, story_id, alias, avatar, message, is_author, created_at FROM story_comments WHERE id = ?",
            (cur.lastrowid,),
        ).fetchone()
        conn.commit()
    result = dict(comment_row)
    result["is_author"] = bool(result["is_author"])
    return result
