from pathlib import Path
import httpx
from openai import OpenAI
from .config import get_settings

settings = get_settings()


async def run_ollama(prompt: str) -> tuple[str, str]:
    payload = {"model": settings.ollama_model, "prompt": prompt, "stream": False}
    async with httpx.AsyncClient(timeout=120) as client:
        response = await client.post(f"{settings.ollama_base_url}/api/generate", json=payload)
        response.raise_for_status()
        data = response.json()
    return settings.ollama_model, data.get("response", "")


def run_openai(prompt: str) -> tuple[str, str]:
    if not settings.openai_api_key:
        raise RuntimeError("OPENAI_API_KEY não configurada.")
    client = OpenAI(api_key=settings.openai_api_key)
    response = client.chat.completions.create(
        model=settings.openai_model,
        messages=[
            {"role": "system", "content": "Você é o Jarvis-da-Ilha, um assistente local objetivo e útil."},
            {"role": "user", "content": prompt},
        ],
    )
    return settings.openai_model, response.choices[0].message.content or ""


def transcribe_with_whisper(audio_path: Path) -> str:
    if not settings.openai_api_key:
        raise RuntimeError("OPENAI_API_KEY não configurada para transcrição Whisper.")
    client = OpenAI(api_key=settings.openai_api_key)
    with audio_path.open("rb") as audio_file:
        transcript = client.audio.transcriptions.create(
            model=settings.openai_whisper_model,
            file=audio_file,
        )
    return transcript.text
