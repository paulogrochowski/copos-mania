# Jarvis-da-Ilha

Projeto full stack local com frontend em Next.js, backend em FastAPI, PostgreSQL, autenticação local, painel de comandos, tarefas, arquivos, Ollama, OpenAI API e comandos por voz via Whisper.

## Requisitos

- Docker e Docker Compose
- Opcional: chave `OPENAI_API_KEY` para usar OpenAI e Whisper remoto

## Como rodar localmente

```bash
cp .env.example .env
docker compose up --build
```

Acesse:

- Frontend: http://localhost:3000
- Backend/API: http://localhost:8000
- Swagger: http://localhost:8000/docs
- Ollama: http://localhost:11434

Para baixar um modelo no Ollama:

```bash
docker compose exec ollama ollama pull llama3.1
```

## Funcionalidades

- Cadastro e login locais com senha hasheada e JWT.
- Painel de comandos para conversar com Ollama ou OpenAI.
- CRUD de tarefas por usuário autenticado.
- Upload, listagem, download e remoção de arquivos.
- Transcrição de áudio com Whisper pela OpenAI API.
- Docker Compose com PostgreSQL, FastAPI, Next.js e Ollama.

## Estrutura

```text
backend/   API FastAPI, modelos SQLAlchemy, rotas e integrações IA
frontend/  App Next.js com dashboard autenticado
docker-compose.yml
.env.example
```

## Observações de segurança

Este projeto é uma base local de desenvolvimento. Para produção, troque `JWT_SECRET`, configure CORS por domínio, use HTTPS, ajuste limites de upload e implemente políticas de backup/retenção para arquivos.
