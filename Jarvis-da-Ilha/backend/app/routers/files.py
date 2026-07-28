from pathlib import Path
from uuid import uuid4
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.orm import Session
from ..auth import get_current_user
from ..config import get_settings
from ..database import get_db
from ..models import StoredFile, User
from ..schemas import FileRead

router = APIRouter(prefix="/files", tags=["files"])
settings = get_settings()


@router.get("", response_model=list[FileRead])
def list_files(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> list[StoredFile]:
    return list(db.scalars(select(StoredFile).where(StoredFile.owner_id == current_user.id).order_by(StoredFile.created_at.desc())))


@router.post("", response_model=FileRead, status_code=201)
async def upload_file(upload: UploadFile = File(...), current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> StoredFile:
    upload_dir = Path(settings.upload_dir)
    upload_dir.mkdir(parents=True, exist_ok=True)
    suffix = Path(upload.filename or "arquivo").suffix
    stored_name = f"{uuid4().hex}{suffix}"
    destination = upload_dir / stored_name
    contents = await upload.read()
    destination.write_bytes(contents)

    record = StoredFile(
        original_name=upload.filename or stored_name,
        stored_name=stored_name,
        content_type=upload.content_type,
        size=len(contents),
        owner_id=current_user.id,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


@router.get("/{file_id}/download")
def download_file(file_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> FileResponse:
    record = db.scalar(select(StoredFile).where(StoredFile.id == file_id, StoredFile.owner_id == current_user.id))
    if not record:
        raise HTTPException(status_code=404, detail="Arquivo não encontrado.")
    path = Path(settings.upload_dir) / record.stored_name
    if not path.exists():
        raise HTTPException(status_code=410, detail="Arquivo ausente no disco.")
    return FileResponse(path, filename=record.original_name, media_type=record.content_type)


@router.delete("/{file_id}", status_code=204)
def delete_file(file_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> None:
    record = db.scalar(select(StoredFile).where(StoredFile.id == file_id, StoredFile.owner_id == current_user.id))
    if not record:
        raise HTTPException(status_code=404, detail="Arquivo não encontrado.")
    path = Path(settings.upload_dir) / record.stored_name
    if path.exists():
        path.unlink()
    db.delete(record)
    db.commit()
