from pathlib import Path
from uuid import uuid4
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from ..ai import run_ollama, run_openai, transcribe_with_whisper
from ..auth import get_current_user
from ..config import get_settings
from ..models import User
from ..schemas import CommandRequest, CommandResponse, VoiceCommandResponse

router = APIRouter(prefix="/commands", tags=["commands"])
settings = get_settings()


@router.post("", response_model=CommandResponse)
async def execute_command(payload: CommandRequest, _: User = Depends(get_current_user)) -> CommandResponse:
    try:
        if payload.provider == "openai":
            model, answer = run_openai(payload.prompt)
        else:
            model, answer = await run_ollama(payload.prompt)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    return CommandResponse(provider=payload.provider, model=model, answer=answer)


@router.post("/voice", response_model=VoiceCommandResponse)
async def voice_command(
    provider: str = "ollama",
    execute: bool = True,
    audio: UploadFile = File(...),
    _: User = Depends(get_current_user),
) -> VoiceCommandResponse:
    temp_dir = Path(settings.upload_dir) / "voice-temp"
    temp_dir.mkdir(parents=True, exist_ok=True)
    suffix = Path(audio.filename or "audio.webm").suffix or ".webm"
    temp_path = temp_dir / f"{uuid4().hex}{suffix}"
    temp_path.write_bytes(await audio.read())

    try:
        text = transcribe_with_whisper(temp_path)
        command = None
        if execute:
            command_payload = CommandRequest(prompt=text, provider=provider)
            if command_payload.provider == "openai":
                model, answer = run_openai(command_payload.prompt)
            else:
                model, answer = await run_ollama(command_payload.prompt)
            command = CommandResponse(provider=command_payload.provider, model=model, answer=answer)
        return VoiceCommandResponse(text=text, command=command)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    finally:
        temp_path.unlink(missing_ok=True)
