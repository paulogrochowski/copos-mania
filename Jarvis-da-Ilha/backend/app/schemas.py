from datetime import datetime
from pydantic import BaseModel, EmailStr, Field


class UserCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class UserRead(BaseModel):
    id: int
    name: str
    email: EmailStr
    created_at: datetime

    model_config = {"from_attributes": True}


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserRead


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TaskCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str | None = None


class TaskUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = None
    completed: bool | None = None


class TaskRead(BaseModel):
    id: int
    title: str
    description: str | None
    completed: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class FileRead(BaseModel):
    id: int
    original_name: str
    content_type: str | None
    size: int
    created_at: datetime

    model_config = {"from_attributes": True}


class CommandRequest(BaseModel):
    prompt: str = Field(min_length=1)
    provider: str = Field(default="ollama", pattern="^(ollama|openai)$")


class CommandResponse(BaseModel):
    provider: str
    model: str
    answer: str


class VoiceCommandResponse(BaseModel):
    text: str
    command: CommandResponse | None = None
