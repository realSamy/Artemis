from typing import Optional
from pydantic import BaseModel


class ExecRequest(BaseModel):
    command: str
    timeout: int = 60


class ExecResponse(BaseModel):
    command: str
    stdout: str
    stderr: str
    returncode: int
    timed_out: bool


class MsfStartRequest(BaseModel):
    pass


class MsfRunRequest(BaseModel):
    session_id: str
    command: str
    custom_prompt: Optional[str] = None


class MsfRunResponse(BaseModel):
    command: str
    output: str
    prompt_matched: Optional[str] = None
    success: bool
    error: Optional[str] = None


class MsfSessionInfo(BaseModel):
    session_id: str
    alive: bool


class HealthResponse(BaseModel):
    status: str
    msf_sessions: int
