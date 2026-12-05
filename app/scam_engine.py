"""Motor de triagem empática, extração de evidências e geração de kit de resgate pós-golpe."""

from __future__ import annotations

import base64
import json
import os
import re
import urllib.error
import urllib.parse
import urllib.request
from typing import Any

SCAM_CATALOG: dict[str, dict[str, Any]] = {
    "pix_transferencia": {
        "id": "pix_transferencia",
        "title": "Golpe do Pix ou Falso Parente",
        "short_label": "Pix / Transferência",
        "welcome": (
            "Respire fundo. Isso acontece com milhares de mulheres todos os dias, "
            "inclusive com pessoas muito atentas. Os criminosos usam pressa e medo "
            "para confundir. A culpa não é sua — agora vamos proteger o seu dinheiro juntas."
        ),
        "immediate_action": (
            "Ligue imediatamente para o banco de onde saiu o Pix e peça o bloqueio "
            "cautelar (MED). Se faz menos de 30 minutos, as chances de recuperar aumentam muito."
        ),
        "bank_script_template": (
            "Olá. Meu nome é [SEU NOME]. Eu fui vítima de um golpe financeiro agora há pouco "
            "e fiz um Pix no valor de {amount_label} para a chave {pix_key_label}. "
            "Solicito a abertura imediata do MED (Mecanismo Especial de Devolução) "
            "e o registro do protocolo de atendimento por fraude."
        ),
        "bo_template": (
            "Relato que, na data de hoje, fui induzida a erro mediante fraude eletrônica "
            "(engenharia social), realizando uma transferência via Pix no valor de {amount_label} "
            "para a chave/destinatário {pix_key_label}. {extra_details}"
            "Solicito o registro da ocorrência para fins de contestação bancária (MED) e investigação."
        ),
        "second_scam_warning": (
            "ATENÇÃO NOS PRÓXIMOS 15 DIAS: Golpistas costumam ligar ou mandar mensagem "
            "se passando por 'advogado', 'policial' ou 'setor de segurança do banco' dizendo "
            "que vão devolver o seu Pix se você pagar uma taxa ou passar um código. "
            "NUNCA pague nada para receber dinheiro de volta. Isso é o Golpe do Resgate."
        ),
        "checklist": [
            "Ligar para o número oficial do banco (atrás do seu cartão) e pedir o MED.",
            "Guardar o número de protocolo da ligação com o banco.",
            "Fazer o Boletim de Ocorrência Online usando o texto pronto abaixo.",
            "Tirar print das conversas e do comprovante antes que o golpista apague.",
        ],
        "glossary": [
            {
                "term": "MED (Mecanismo Especial de Devolução)",
                "simple": "É um botão de emergência do Banco Central que o seu banco aciona para tentar bloquear o dinheiro na conta do golpista.",
            },
            {
                "term": "Protocolo de Atendimento",
                "simple": "É o número que prova que você avisou o banco rápido. Anote em um papel ou tire foto.",
            },
        ],
    },
    "whatsapp_clonado": {
        "id": "whatsapp_clonado",
        "title": "WhatsApp Clonado ou Invadido",
        "short_label": "WhatsApp Clonado",
        "welcome": (
            "Fique calma, a culpa não é sua. Os golpistas enganam até especialistas com "
            "códigos falsos por SMS ou ligação. Vamos recuperar a sua conta e avisar sua família agora."
        ),
        "immediate_action": (
            "Avise seus contatos mais próximos por ligação ou por outra pessoa para que "
            "não façam nenhum Pix em seu nome, e envie e-mail para o suporte do WhatsApp."
        ),
        "bank_script_template": (
            "Olá. Meu WhatsApp foi clonado agora há pouco e terceiros estão pedindo dinheiro "
            "usando meu nome e minha foto. Quero confirmar se não houve movimentação suspeita "
            "na minha conta e reforçar a segurança do meu aplicativo bancário."
        ),
        "bo_template": (
            "Relato que minha conta do aplicativo WhatsApp vinculada ao meu número foi invadida/clonada "
            "sem minha autorização na data de hoje. Terceiros estão utilizando minha identidade "
            "para solicitar transferências financeiras aos meus contatos. {extra_details}"
            "Solicito o registro para resguardo de minha responsabilidade civil e criminal."
        ),
        "second_scam_warning": (
            "ATENÇÃO: Ninguém do 'suporte do WhatsApp' liga ou manda mensagem no próprio WhatsApp "
            "pedindo código de 6 dígitos por SMS para 'desbloquear' sua conta. "
            "Nunca leia nem compartilhe códigos recebidos por SMS."
        ),
        "checklist": [
            "Desinstalar e instalar o WhatsApp novamente e tentar pedir novo código por SMS.",
            "Mandar e-mail para support@whatsapp.com com o assunto 'Perdido/Roubado: Por favor, desative minha conta' e seu número (+55 DDD número).",
            "Pedir para uma pessoa de confiança avisar no grupo da família que seu WhatsApp foi clonado.",
            "Ativar a 'Confirmação em duas etapas' assim que recuperar a conta.",
        ],
        "glossary": [
            {
                "term": "Confirmação em duas etapas",
                "simple": "É criar uma senha secreta de 6 números dentro do seu WhatsApp. Assim ninguém consegue entrar no seu número em outro celular.",
            },
            {
                "term": "Código SMS",
                "simple": "É a chave da sua casa digital. Nunca diga esses 6 números para ninguém, nem para quem diz ser do banco ou do governo.",
            },
        ],
    },
    "golpe_amor_chantagem": {
        "id": "golpe_amor_chantagem",
        "title": "Golpe Afetivo, Falso Perfil ou Chantagem",
        "short_label": "Amor / Chantagem",
        "welcome": (
            "Você não tem do que se envergonhar. Esses criminosos são profissionais treinados "
            "para criar vínculo emocional e manipular sentimentos. Você merece respeito, acolhimento "
            "e proteção — nunca julgamento."
        ),
        "immediate_action": (
            "Pare imediatamente qualquer envio de dinheiro ou fotos, bloqueie o contato "
            "sem avisar antes, mas salve prints das conversas e comprovantes como prova."
        ),
        "bank_script_template": (
            "Olá. Fui vítima de estelionato sentimental/extorsão e realizei transferências "
            "no valor de {amount_label} sob manipulação psicológica. Gostaria de registrar "
            "contestação por fraude e verificar como proteger minha conta e meus cartões."
        ),
        "bo_template": (
            "Relato que fui vítima de estelionato afetivo/extorsão digital por meio de aplicativo "
            "de mensagens/redes sociais, tendo realizado transferências que somam {amount_label} "
            "para {pix_key_label}. {extra_details}"
            "Informo que guardei as capturas de tela e solicito sigilo e apuração policial."
        ),
        "second_scam_warning": (
            "ATENÇÃO CONTRA CHANTAGEM E 2º GOLPE: Se essa pessoa ameaçar expor conversas ou fotos, "
            "NÃO pague mais nada — pagar nunca faz a ameaça parar, só aumenta a exigência. "
            "Também desconfie de perfis oferecendo 'apagar dados' ou 'rastrear o golpista' por dinheiro."
        ),
        "checklist": [
            "Tirar print do perfil, número de telefone e comprovantes antes de bloquear.",
            "Bloquear o contato em todas as redes sociais e no WhatsApp.",
            "Se houve envio de dinheiro via Pix ou cartão, acionar o banco imediatamente.",
            "Fazer B.O. (no caso de ameaça ou exposição íntima, você tem proteção legal específica pela Lei Carolina Dieckmann / Violência Psicológica).",
        ],
        "glossary": [
            {
                "term": "Estelionato Afetivo",
                "simple": "Quando alguém finge interesse amoroso ou amizade profunda só para tirar dinheiro ou bens. É crime previsto em lei, não é 'ingenuidade'.",
            },
            {
                "term": "Registro de Provas (Prints)",
                "simple": "Guardar fotos da tela mostrando o número, a foto da pessoa e os pedidos de dinheiro antes de apagar a conversa.",
            },
        ],
    },
    "compra_boleto_falso": {
        "id": "compra_boleto_falso",
        "title": "Compra Falsa, Boleto ou Empréstimo INSS",
        "short_label": "Compra / Boleto",
        "welcome": (
            "Não se culpe! Os golpistas criam sites e boletos idênticos aos de lojas famosas "
            "e bancos oficiais. Até quem usa internet todo dia cai nessas páginas falsas. "
            "Vamos resolver passo a passo."
        ),
        "immediate_action": (
            "Se pagou no cartão de crédito, peça o cancelamento da compra por desacordo comercial/fraude. "
            "Se foi Pix ou boleto, abra contestação urgente no banco com o comprovante."
        ),
        "bank_script_template": (
            "Olá. Efetuei um pagamento de {amount_label} para {pix_key_label} acreditando ser "
            "uma compra ou cobrança legítima, mas descobri se tratar de fraude. "
            "Solicito o cancelamento ou abertura de contestação e o bloqueio preventivo do meu cartão."
        ),
        "bo_template": (
            "Relato que realizei o pagamento de {amount_label} referente a uma suposta compra/boleto/serviço "
            "para {pix_key_label}, verificando posteriormente tratar-se de site/cobrança fraudulenta. "
            "{extra_details}Solicito o registro para contestação bancária."
        ),
        "second_scam_warning": (
            "ATENÇÃO: Nunca clique em links de SMS ou WhatsApp dizendo 'seu pedido foi taxado' ou "
            "'confirme o estorno do seu INSS aqui'. Para conferir empréstimos ou benefícios, "
            "use apenas o aplicativo oficial Meu INSS ou vá direto ao seu banco."
        ),
        "checklist": [
            "Se digitou dados do cartão no site falso, bloquear o cartão imediatamente pelo app ou telefone.",
            "Ligar para o banco pedindo contestação da compra ou MED (se foi Pix).",
            "Conferir no aplicativo Meu INSS (ou pedir ajuda no banco) se não fizeram empréstimo consignado sem sua autorização.",
            "Guardar o link do site falso e o comprovante de pagamento para o B.O.",
        ],
        "glossary": [
            {
                "term": "Contestação de Compra (Chargeback)",
                "simple": "É pedir para a empresa do cartão cancelar a cobrança porque o produto não existe ou o site era falso.",
            },
            {
                "term": "Registrato / Meu INSS",
                "simple": "São os sites oficiais do governo onde você consegue ver se alguém abriu conta ou empréstimo usando o seu CPF.",
            },
        ],
    },
}


def detect_scam_type(text: str, explicit_type: str | None = None) -> str:
    """Classifica o tipo de golpe com base na escolha explícita ou palavras-chave."""
    if explicit_type and explicit_type in SCAM_CATALOG:
        return explicit_type

    lowered = (text or "").lower()
    if any(w in lowered for w in ["whatsapp", "clonad", "código", "codigo", "sms", "invad"]):
        return "whatsapp_clonado"
    if any(w in lowered for w in ["amor", "namorad", "militar", "viuvo", "viúvo", "foto", "ameaç", "chantag", "nude", "íntim"]):
        return "golpe_amor_chantagem"
    if any(w in lowered for w in ["compra", "loja", "boleto", "inss", "empréstimo", "emprestimo", "consignado", "cartão", "cartao", "site"]):
        return "compra_boleto_falso"
    return "pix_transferencia"


def extract_details_locally(text: str) -> dict[str, str]:
    """Extrai valor em reais e possíveis chaves/telefones sem depender de API externa."""
    raw = text or ""

    amount_match = re.search(r"(?:r\$\s*)?(\d{1,3}(?:\.\d{3})*(?:,\d{2})|\d+(?:,\d{2})?)", raw, re.IGNORECASE)
    # Evita capturar números soltos curtos (como idade) sem contexto de R$
    r_match = re.search(r"r\$\s*[\d\.\,]+", raw, re.IGNORECASE)
    if r_match:
        amount = r_match.group(0).upper().replace("R$", "R$ ").replace("  ", " ").strip()
    elif amount_match and any(k in raw.lower() for k in ["reais", "pix", "transfer", "paguei", "mandei", "valor"]):
        amount = f"R$ {amount_match.group(1)}"
    else:
        amount = "[VALOR APROXIMADO]"

    email_match = re.search(r"[\w\.-]+@[\w\.-]+\.\w+", raw)
    cpf_match = re.search(r"\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b", raw)
    phone_match = re.search(r"(?:\+?55\s?)?(?:\(?\d{2}\)?\s?)?9?\d{4}-?\d{4}", raw)

    if email_match:
        pix_key = email_match.group(0)
    elif cpf_match:
        pix_key = cpf_match.group(0)
    elif phone_match:
        pix_key = phone_match.group(0)
    else:
        pix_key = "[CHAVE/CONTA DO RECEBEDOR]"

    return {"amount": amount, "pix_key": pix_key}


def _call_gemini_multimodal(
    description: str,
    explicit_type: str | None,
    minutes_ago: int | None,
    image_bytes: bytes | None,
    image_mime: str | None,
    audio_bytes: bytes | None,
    audio_mime: str | None,
) -> dict[str, Any] | None:
    """Chama a API Gemini via biblioteca padrão (sem SDK extra) se GEMINI_API_KEY existir."""
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        return None

    parts: list[dict[str, Any]] = []
    if image_bytes and image_mime:
        parts.append(
            {
                "inline_data": {
                    "mime_type": image_mime,
                    "data": base64.b64encode(image_bytes).decode("ascii"),
                }
            }
        )
    if audio_bytes and audio_mime:
        parts.append(
            {
                "inline_data": {
                    "mime_type": audio_mime,
                    "data": base64.b64encode(audio_bytes).decode("ascii"),
                }
            }
        )

    prompt = (
        "Você é uma assistente acolhedora especializada em ajudar mulheres (especialmente idosas) "
        "que acabaram de sofrer um golpe digital no Brasil.\n"
        "Analise o relato, eventual imagem (print de conversa/comprovante) ou áudio enviado.\n"
        f"Tipo sugerido pela usuária: {explicit_type or 'não informado'}.\n"
        f"Tempo aproximado desde o golpe (minutos): {minutes_ago if minutes_ago is not None else 'não informado'}.\n"
        f"Relato em texto: {description or '(sem texto digitado)'}.\n\n"
        "Responda APENAS em JSON válido (sem markdown) com as chaves:\n"
        "{\n"
        '  "scam_type": uma das opções ["pix_transferencia", "whatsapp_clonado", "golpe_amor_chantagem", "compra_boleto_falso"],\n'
        '  "extracted_amount": "valor identificado ou [VALOR APROXIMADO]",\n'
        '  "extracted_target": "chave pix, telefone, loja ou perfil identificado ou [DADO DO RECEBEDOR]",\n'
        '  "welcome_message": "mensagem curta, calorosa, sem termos técnicos e deixando claro que a culpa NÃO é dela",\n'
        '  "bank_script": "frase direta em primeira pessoa para ela ler em voz alta ao atendente do banco",\n'
        '  "bo_draft": "texto formal pronto para copiar no Boletim de Ocorrência Online",\n'
        '  "second_scam_warning": "aviso curto sobre o risco de um segundo golpe específico para este caso"\n'
        "}"
    )
    parts.append({"text": prompt})

    url = (
        "https://generativelanguage.googleapis.com/v1beta/models/"
        f"gemini-2.5-flash:generateContent?key={urllib.parse.quote(api_key)}"
    )
    payload = {
        "contents": [{"parts": parts}],
        "generationConfig": {"responseMimeType": "application/json", "temperature": 0.3},
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=18) as resp:
            body = json.loads(resp.read().decode("utf-8"))
        text_out = body["candidates"][0]["content"]["parts"][0]["text"]
        parsed = json.loads(text_out)
        if parsed.get("scam_type") in SCAM_CATALOG:
            return parsed
    except (urllib.error.URLError, KeyError, IndexError, json.JSONDecodeError, TimeoutError):
        return None
    return None


def build_whatsapp_help_message(
    scam_type: str,
    recipient_label: str = "filho(a)",
    recipient_name: str = "",
    custom_note: str = "",
) -> dict[str, str]:
    """Gera mensagem acolhedora e madura para pedir ajuda sem vergonha pelo WhatsApp."""
    info = SCAM_CATALOG.get(scam_type, SCAM_CATALOG["pix_transferencia"])
    greeting_target = recipient_name.strip() if recipient_name.strip() else recipient_label.strip() or "querido(a)"

    extra = f" ({custom_note.strip()})" if custom_note.strip() else ""
    message = (
        f"Oi {greeting_target}, tudo bem? Queria conversar com você com calma. "
        f"Hoje passei por uma situação chata de {info['short_label'].lower()}{extra}. "
        f"Já estou seguindo um passo a passo de proteção para resolver no banco e registrar tudo direitinho, "
        f"não precisa se assustar nem brigar comigo. "
        f"Você pode me dar uma mãozinha só para conferirmos os aplicativos juntas(os) quando tiver um tempinho?"
    )
    wa_url = f"https://wa.me/?text={urllib.parse.quote(message)}"
    return {"message": message, "whatsapp_url": wa_url}


def analyze_incident(
    description: str = "",
    explicit_type: str | None = None,
    minutes_ago: int | None = None,
    image_bytes: bytes | None = None,
    image_mime: str | None = None,
    audio_bytes: bytes | None = None,
    audio_mime: str | None = None,
) -> dict[str, Any]:
    """Executa triagem multimodal (Gemini se disponível) com fallback determinístico confiável."""
    ai_result = _call_gemini_multimodal(
        description=description,
        explicit_type=explicit_type,
        minutes_ago=minutes_ago,
        image_bytes=image_bytes,
        image_mime=image_mime,
        audio_bytes=audio_bytes,
        audio_mime=audio_mime,
    )

    if ai_result:
        scam_type = ai_result["scam_type"]
        template = SCAM_CATALOG[scam_type]
        amount_label = ai_result.get("extracted_amount") or "[VALOR APROXIMADO]"
        target_label = ai_result.get("extracted_target") or "[DADO DO RECEBEDOR]"
        welcome = ai_result.get("welcome_message") or template["welcome"]
        bank_script = ai_result.get("bank_script") or template["bank_script_template"].format(
            amount_label=amount_label, pix_key_label=target_label
        )
        bo_draft = ai_result.get("bo_draft") or template["bo_template"].format(
            amount_label=amount_label, pix_key_label=target_label, extra_details=""
        )
        second_warning = ai_result.get("second_scam_warning") or template["second_scam_warning"]
        used_ai = True
    else:
        scam_type = detect_scam_type(description, explicit_type)
        template = SCAM_CATALOG[scam_type]
        extracted = extract_details_locally(description)
        amount_label = extracted["amount"]
        target_label = extracted["pix_key"]
        extra_details = f'Relato adicional: "{description.strip()}". ' if description.strip() else ""
        welcome = template["welcome"]
        bank_script = template["bank_script_template"].format(
            amount_label=amount_label, pix_key_label=target_label
        )
        bo_draft = template["bo_template"].format(
            amount_label=amount_label, pix_key_label=target_label, extra_details=extra_details
        )
        second_warning = template["second_scam_warning"]
        used_ai = False

    is_urgent_med = scam_type == "pix_transferencia" and (minutes_ago is None or minutes_ago <= 60)
    wa_help = build_whatsapp_help_message(scam_type=scam_type)

    return {
        "scam_type": scam_type,
        "title": template["title"],
        "short_label": template["short_label"],
        "used_ai": used_ai,
        "urgent_med_window": is_urgent_med,
        "extracted": {"amount": amount_label, "target": target_label},
        "welcome_message": welcome,
        "immediate_action": template["immediate_action"],
        "bank_script": bank_script,
        "bo_draft": bo_draft,
        "second_scam_warning": second_warning,
        "checklist": template["checklist"],
        "glossary": template["glossary"],
        "whatsapp_help": wa_help,
    }


LILA_CHAT_MENU = [
    {"id": "community", "label": "Quais golpes andam acontecendo mais na comunidade?"},
    {"id": "person", "label": "Quero verificar se essa pessoa está tentando me aplicar um golpe"},
    {"id": "message", "label": "Pode analisar essa mensagem ou print?"},
    {"id": "data", "label": "Vazaram meus dados ou invadiram minha conta"},
    {"id": "talk", "label": "Só quero conversar"},
]


def _call_gemini_chat(message: str, habits_summary: str = "") -> str | None:
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key or not message.strip():
        return None

    prompt = (
        "Você é a Lila, guia empática de segurança digital para mulheres no app Alerta Lila.\n"
        "Responda em português do Brasil, de forma curta (3 a 5 frases), acolhedora, prática e sem jargões.\n"
        "Nunca culpe a usuária e nunca peça senhas, códigos SMS ou dados bancários.\n"
        "Se ela relatar que já perdeu dinheiro, teve WhatsApp clonado ou sofre chantagem, "
        "oriente os primeiros passos seguros (canal oficial do banco/MED, B.O., guardar provas) e lembre que ela pode abrir o Plano de Resgate.\n"
        f"{('Contexto da rotina digital: ' + habits_summary) if habits_summary else ''}\n"
        f"Mensagem da usuária: {message.strip()}"
    )
    url = (
        "https://generativelanguage.googleapis.com/v1beta/models/"
        f"gemini-2.5-flash:generateContent?key={urllib.parse.quote(api_key)}"
    )
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.4},
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=14) as resp:
            body = json.loads(resp.read().decode("utf-8"))
        text_out = body["candidates"][0]["content"]["parts"][0]["text"].strip()
        return text_out or None
    except (urllib.error.URLError, KeyError, IndexError, json.JSONDecodeError, TimeoutError):
        return None


def chat_with_lila(
    message: str = "",
    topic: str = "",
    habits_summary: str = "",
) -> dict[str, Any]:
    """Responde no chat guiado da Lila e sugere o Kit de Resgate quando identifica possível golpe."""
    topic_replies: dict[str, dict[str, Any]] = {
        "yes": {
            "messages": [
                (
                    "Vamos por partes, com calma. Se houve prejuízo financeiro, entre em contato com seu banco "
                    "pelo canal oficial, conteste a transação e, se foi Pix, solicite o MED o quanto antes."
                ),
                (
                    "Se alguém está ameaçando ou chantageando você, guarde prints como prova, não envie mais "
                    "dinheiro nem dados, e procure a Polícia Civil. Em perigo imediato, ligue 190."
                ),
                "Quer conversar por aqui ou já montar seu Plano de Resgate passo a passo?",
            ],
            "choices": [
                {"id": "open_rescue", "label": "Montar Plano de Resgate agora →"},
                *LILA_CHAT_MENU,
            ],
            "suggested_scam_type": None,
        },
        "no": {
            "messages": ["Tudo bem! Como posso te ajudar hoje?"],
            "choices": LILA_CHAT_MENU,
            "suggested_scam_type": None,
        },
        "community": {
            "messages": [
                (
                    "Nos relatos da comunidade aparecem bastante falsas promoções em grupos de WhatsApp, "
                    "páginas que imitam lojas ou redes sociais, falsas centrais de banco e pedidos de Pix urgentes. "
                    "Quer dar uma olhada nos relatos e no registro de sites e números?"
                )
            ],
            "choices": [
                {"id": "visit_community", "label": "Ver relatos da comunidade →"},
                {"id": "visit_registry", "label": "Ver sites e números denunciados →"},
                {"id": "no", "label": "Ver outras opções"},
            ],
            "suggested_scam_type": None,
        },
        "person": {
            "messages": [
                (
                    "Claro. Conte o que essa pessoa está pedindo e como entrou em contato (sem compartilhar "
                    "nomes completos, senhas ou documentos). Pressa exagerada, pedidos de Pix ou códigos SMS "
                    "são grandes sinais de alerta."
                )
            ],
            "choices": [{"id": "no", "label": "Outras opções"}],
            "suggested_scam_type": None,
        },
        "message": {
            "messages": [
                (
                    "Pode colar a mensagem suspeita aqui (sem seus dados pessoais) ou ir direto na triagem "
                    "para enviar um print e montar o plano completo."
                )
            ],
            "choices": [
                {"id": "open_rescue", "label": "Enviar print ou áudio na triagem →"},
                {"id": "no", "label": "Outras opções"},
            ],
            "suggested_scam_type": None,
        },
        "data": {
            "messages": [
                (
                    "Imagino como isso preocupa. Troque imediatamente as senhas afetadas, ative a verificação "
                    "em duas etapas e confira sessões abertas. Se houve fraude financeira, avise seu banco e "
                    "guarde as evidências para registrar B.O."
                )
            ],
            "choices": [
                {"id": "open_rescue", "label": "Montar passo a passo de proteção →"},
                *LILA_CHAT_MENU,
            ],
            "suggested_scam_type": "whatsapp_clonado",
        },
        "talk": {
            "messages": [
                "Pode me contar o que aconteceu, no seu ritmo. Você não precisa compartilhar informações que identifiquem você."
            ],
            "choices": [{"id": "no", "label": "Outras opções"}],
            "suggested_scam_type": None,
        },
    }

    if topic in topic_replies:
        return {**topic_replies[topic], "used_ai": False}

    cleaned_msg = (message or "").strip()
    lowered = cleaned_msg.lower()
    detected_type: str | None = None
    if any(w in lowered for w in ["pix", "transfer", "parente", "filha", "filho", "banco", "med", "dinheiro"]):
        detected_type = "pix_transferencia"
    elif any(w in lowered for w in ["whatsapp", "clonad", "código", "codigo", "sms", "invad", "vaza", "senha"]):
        detected_type = "whatsapp_clonado"
    elif any(w in lowered for w in ["amor", "namor", "chantag", "ameaç", "foto", "íntim", "catfish"]):
        detected_type = "golpe_amor_chantagem"
    elif any(w in lowered for w in ["compra", "loja", "shein", "boleto", "inss", "site", "link", "cupom", "desconto"]):
        detected_type = "compra_boleto_falso"

    ai_reply = _call_gemini_chat(cleaned_msg, habits_summary=habits_summary)
    if ai_reply:
        choices = (
            [{"id": "open_rescue", "label": "Abrir Plano de Resgate para esse caso →"}, *LILA_CHAT_MENU[:3]]
            if detected_type
            else LILA_CHAT_MENU
        )
        return {
            "messages": [ai_reply],
            "choices": choices,
            "suggested_scam_type": detected_type,
            "used_ai": True,
        }

    if detected_type:
        kit = SCAM_CATALOG[detected_type]
        return {
            "messages": [
                (
                    f"Isso tem sinais parecidos com {kit['title']}. {kit['welcome']} "
                    f"Primeiro passo recomendado: {kit['immediate_action']}"
                ),
                "Se você quiser, posso abrir agora o Plano de Resgate com roteiro para o banco, texto de B.O. e mensagem de apoio.",
            ],
            "choices": [
                {"id": "open_rescue", "label": "Montar Plano de Resgate agora →"},
                {"id": "visit_registry", "label": "Consultar sites e números suspeitos"},
                {"id": "no", "label": "Continuar conversando"},
            ],
            "suggested_scam_type": detected_type,
            "used_ai": False,
        }

    return {
        "messages": [
            (
                "Obrigada por compartilhar comigo. Observe sempre se existe pressa exagerada, "
                "links estranhos, pedidos de Pix ou solicitação de códigos por SMS. "
                "Na dúvida, confirme diretamente no aplicativo ou telefone oficial antes de agir."
            )
        ],
        "choices": LILA_CHAT_MENU,
        "suggested_scam_type": None,
        "used_ai": False,
    }
