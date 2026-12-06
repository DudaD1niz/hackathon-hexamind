# hackathon-hexamind

##
<div align="center">
  <img src="app/static/icon-192.png" alt="Logo do Alerta Lila" width="140">

  # Alerta Lila

  **Tecnologia para ensinar, orientar, acolher e proteger.**

  Hackathon Conectadas 2026 | Equipe HexaMind | Desafio 3

  Segurança e Letramento Digital
</div>

## Sobre o projeto

O **Alerta Lila** é uma aplicação web voltada à segurança e ao letramento digital de mulheres. A proposta é utilizar a tecnologia para orientar a prevenção de golpes, reconhecer situações de risco e oferecer acolhimento e instruções práticas quando uma fraude já aconteceu.

Mais do que identificar ameaças, queremos tornar a segurança digital acessível, reduzir o medo de pedir ajuda e fortalecer a autonomia das mulheres no ambiente virtual.

## O problema

Golpes digitais exploram não apenas a falta de conhecimento tecnológico, mas também emoções, relações de confiança e situações de urgência. Clonagem de voz, falsos perfis de familiares, mensagens fraudulentas e engenharia social podem dificultar a identificação de uma ameaça antes que o prejuízo aconteça.

Quando uma mulher percebe que foi vítima de fraude, muitas vezes não sabe a quem recorrer, como comunicar o ocorrido ou quais medidas deve tomar. O medo, a vergonha e o excesso de informações técnicas podem tornar esse momento ainda mais difícil.

Nosso público prioritário são mulheres de diferentes idades e níveis de familiaridade com tecnologia, especialmente aquelas em situações de maior vulnerabilidade digital.

## Nossa solução

A Lila é uma agente digital de orientação especializada em golpes, pensada para oferecer uma experiência humanizada e acessível. A aplicação combina três pilares:

| Pilar | Proposta |
| --- | --- |
| Prevenção | Ensinar a reconhecer sinais de alerta e evitar novas fraudes. |
| Apoio pós-golpe | Orientar a usuária com um plano de ação adaptado ao tipo de incidente. |
| Comunidade | Promover a troca de experiências e o acolhimento por meio de relatos sob pseudônimos. |

## Funcionalidades do protótipo

- **Acesso sem cadastro obrigatório:** modo visitante para consultar orientações e relatos, sem exigir dados pessoais de identificação.
- **Identidade por pseudônimo:** cadastro com nome de usuário gerado pela plataforma, possibilidade de sortear outro nome, senha escolhida pela usuária e catálogo de avatares.
- **Triagem de golpes:** relato por texto, ditado por voz, envio de prints ou seleção do tipo de golpe. A análise de imagens depende da integração com a IA.
- **Orientação personalizada:** plano de ação conforme o tipo de incidente e o tempo aproximado desde o ocorrido.
- **Kit pós-golpe:** roteiro para falar com o banco, modelo de boletim de ocorrência, glossário de termos técnicos e checklist de providências.
- **Alertas contextuais:** orientações sobre tentativas de um segundo golpe, como falsas promessas de recuperação de dinheiro.
- **Rede de confiança:** geração de mensagens para pedir ajuda a familiares ou pessoas próximas pelo WhatsApp.
- **Mural de apoio:** consulta de relatos por categoria, reações de acolhimento e publicação por usuárias cadastradas sob pseudônimo.
- **Aplicação web progressiva (PWA):** possibilidade de instalação em navegadores compatíveis, sem depender de uma loja de aplicativos.

O protótipo contempla quatro categorias iniciais: fraudes por Pix, clonagem de WhatsApp, golpes amorosos e chantagem, e compras ou boletos falsos.

## Diferencial

Ferramentas de segurança digital, como verificadores de mensagens e links suspeitos, são importantes para prevenir fraudes. Entretanto, uma abordagem baseada apenas na verificação prévia pressupõe que a pessoa já desconfie da ameaça. Muitos golpes são construídos justamente para reduzir essa desconfiança.

Inspirado nesse cenário e considerando soluções existentes, como o GolpeZero, o Alerta Lila busca integrar prevenção, acolhimento pós-golpe e educação digital em uma única experiência. Seu diferencial não está apenas na identificação de um risco, mas na orientação sobre o que fazer a partir dele.

A proposta é oferecer uma ferramenta leve, com acesso inicial sem cadastro, linguagem simples, recomendações adaptadas à situação e uma comunidade de apoio. A vítima recebe não só uma avaliação do incidente, mas também um caminho para buscar ajuda, proteger suas informações e tentar reduzir os prejuízos.

## Acessibilidade e experiência da usuária

O projeto tem como referência as diretrizes **WCAG (Web Content Accessibility Guidelines)** e princípios de User Experience (UX), considerando mulheres com diferentes níveis de letramento digital.

Recursos presentes no protótipo:

- Ampliação do tamanho das letras;
- Leitura em voz alta de conteúdos e roteiros;
- Ditado por microfone, quando disponível no navegador;
- Interface responsiva, navegação guiada por etapas e linguagem acessível;
- Elementos de interface com rótulos e recursos de acessibilidade semântica.

Como evolução, planejamos incluir ajuste de contraste, modos claro e escuro, tutoriais interativos e interação por voz mais completa. A conformidade integral com WCAG ainda precisa ser validada por testes de acessibilidade.

## Tecnologias utilizadas

| Tecnologia | Aplicação |
| --- | --- |
| Python | Lógica de negócio e motor de triagem |
| Flask | Servidor web, rotas e API |
| HTML, CSS e JavaScript | Interface e interações da aplicação |
| Jinja | Renderização de templates HTML |
| SQLite | Armazenamento de contas e relatos |
| Gemini 2.5 Flash | Integração opcional para análise multimodal de incidentes |
| Web Speech API | Leitura em voz alta e reconhecimento de fala |
| PWA, Web App Manifest e Service Worker | Instalação e cache de recursos da interface |

## Como a inteligência artificial funciona

O motor de triagem utiliza um catálogo de tipos de golpes e regras locais para gerar orientações. Quando a variável `GEMINI_API_KEY` está configurada, o sistema pode recorrer à API Gemini para analisar o relato e imagens ou áudios recebidos pela API, personalizando as recomendações.

Na ausência da chave ou diante de uma falha na integração, o sistema utiliza a triagem local por regras e texto, sem análise multimodal. O protótipo não depende de treinamento de um modelo próprio.

Como evolução, pretendemos ampliar a base de conhecimento com casos reais de golpes, devidamente verificados e desidentificados, e desenvolver recomendações por perfis de vulnerabilidade. A base inicial do mural contém exemplos demonstrativos; eles não representam depoimentos cuja autenticidade tenha sido comprovada.

## Estrutura do repositório

```text
hackathon-hexamind-main/
├── app/
│   ├── app.py                 # Servidor Flask e API
│   ├── auth.py                # Cadastro, login e acesso visitante
│   ├── scam_engine.py         # Motor de triagem e orientações
│   ├── community_store.py     # Armazenamento de relatos
│   ├── data/                  # Bancos de dados SQLite
│   ├── static/                # Estilos, scripts, logo e arquivos PWA
│   ├── templates/             # Interfaces de acesso e aplicação
│   └── utills/                # Utilitários e geração de pseudônimos
├── .gitignore
├── requirements.txt
└── README.md
```

## Como executar localmente

### Pré-requisitos

Python 3.10 ou superior, pip e um navegador atualizado. O acesso à API Gemini é opcional e requer internet e uma chave própria.

Abra a pasta raiz do repositório no VS Code e execute no terminal:

```bash
python -m venv .venv
```

Ative o ambiente virtual:

**Windows (PowerShell):**

```powershell
.\.venv\Scripts\Activate.ps1
```

**Linux ou macOS:**

```bash
source .venv/bin/activate
```

Instale as dependências e inicie o servidor:

```bash
pip install -r requirements.txt
python app/app.py
```

Acesse **http://localhost:5001** no navegador. Não abra o arquivo HTML diretamente, pois a interface depende do servidor Flask.

### Configuração opcional da IA

Antes de iniciar o servidor, configure a chave de API e, se desejar manter as sessões entre reinicializações, uma chave secreta própria:

**Windows (PowerShell):**

```powershell
$env:GEMINI_API_KEY = "SUA_CHAVE_GEMINI"
$env:ALERTA_LILA_KEY = "SUA_CHAVE_SECRETA_FORTE"
```

**Linux ou macOS:**

```bash
export GEMINI_API_KEY="SUA_CHAVE_GEMINI"
export AMPARA_SECRET_KEY="SUA_CHAVE_SECRETA_FORTE"
```

Não publique chaves de API ou segredos no GitHub. Sem a chave Gemini, a aplicação permanece disponível em modo de triagem local.

## Viabilidade e próximos passos

A solução foi estruturada em módulos que podem evoluir progressivamente, utilizando tecnologias acessíveis e uma arquitetura de baixa complexidade. A triagem local permite demonstrar o fluxo principal sem depender de um serviço externo de IA.

As próximas etapas incluem ampliar a base de conhecimento verificada, oferecer notificações preventivas contextualizadas, gerar informações agregadas e desidentificadas para a comunidade, aprimorar a acessibilidade e validar a solução com o público-alvo. Também será necessário implementar moderação de conteúdo e reforçar a segurança antes da disponibilização em produção.

## Privacidade e segurança

O protótipo utiliza pseudônimos, senhas armazenadas como hashes e sessões de autenticação. O acesso como visitante não exige cadastro; a publicação de relatos exige uma conta. Pseudonimização não equivale a anonimato absoluto.

Quando a integração com Gemini está ativa, os relatos e anexos enviados para análise podem ser encaminhados ao serviço externo. Evite compartilhar senhas, códigos de verificação e dados pessoais desnecessários. Antes de uma implantação pública, serão necessárias revisão de privacidade, medidas de segurança, HTTPS e desativação do modo debug.

O Alerta Lila oferece orientação informativa e não substitui bancos, autoridades, atendimento jurídico ou profissionais especializados. Não garante a recuperação de valores perdidos.

## Impacto social esperado

Nosso impacto vai além de evitar uma transferência indevida. Queremos reduzir a vulnerabilidade digital, incentivar a busca por ajuda, ampliar o acesso à informação e transformar mulheres em multiplicadoras de conhecimento.

Nosso objetivo é que nenhuma mulher precise enfrentar sozinha a dúvida, o medo ou as consequências de um golpe.

## Live Demo
https://alertalila.onrender.com/

## Tutorial - Youtube
https://youtube.com/shorts/VEZl5tDMFSs


## Equipe Hexamind

| Função na história | Quem |
|---------|---------|
| Entender o problema (briefing, dados, pesquisa) | Anne, Beatriz, Maria Eduarda, Sofia |
| Desenhar a solução e a experiência  | Beatriz, Maria Eduarda (solução, front-end, login e relatos da comunidade) |
| Construir o protótipo | Beatriz (full-stack) |
| Organização do Pitch | Sofia (slides, fluxograma, documentação) e Anne (construção e pesquisa do pitch) |
---

Projeto desenvolvido para o **Hackathon Conectadas 2026 — Desafio 3: Segurança e Letramento Digital**.

> Segurança digital não deveria ser um privilégio de quem entende de tecnologia.
>
> **LILA: mais do que identificar ameaças, queremos ensinar, orientar e proteger.**
