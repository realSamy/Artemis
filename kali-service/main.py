import os
import shlex
import logging
from fastapi import FastAPI, HTTPException, Header
from fastapi.responses import StreamingResponse
from allowlist import validate_command
from executor import execute_command
from streamer import stream_command
from msf_session import MsfSession
from models import ExecRequest, MsfStartRequest, MsfRunRequest

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="Kali Execution Service", version="1.0.0")

SECRET = os.getenv("KES_SECRET", "changeme")
msf_sessions: dict[str, MsfSession] = {}


def require_auth(x_secret: str):
    if x_secret != SECRET:
        raise HTTPException(status_code=403, detail="Unauthorized")


@app.post("/execute")
async def execute(req: ExecRequest, x_secret: str = Header(...)):
    """Execute a one-shot command and return complete output."""
    require_auth(x_secret)

    parts = shlex.split(req.command)
    valid, reason = validate_command(parts)
    if not valid:
        raise HTTPException(status_code=400, detail=reason)

    try:
        result = execute_command(req.command, req.timeout)
        return result.model_dump()
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/execute/stream")
async def execute_stream(req: ExecRequest, x_secret: str = Header(...)):
    """Execute a command and stream output line by line via SSE."""
    require_auth(x_secret)

    parts = shlex.split(req.command)
    valid, reason = validate_command(parts)
    if not valid:
        raise HTTPException(status_code=400, detail=reason)

    return StreamingResponse(
        stream_command(req.command), media_type="text/plain"
    )


@app.post("/msf/start")
async def msf_start(req: MsfStartRequest, x_secret: str = Header(...)):
    require_auth(x_secret)
    session = MsfSession()
    result = session.start()
    msf_sessions[session.session_id] = session
    logger.info(f"MSF session started: {session.session_id}")
    return result


@app.post("/msf/run")
async def msf_run(req: MsfRunRequest, x_secret: str = Header(...)):
    require_auth(x_secret)
    session = msf_sessions.get(req.session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    if not session.is_alive():
        raise HTTPException(status_code=410, detail="Session has died")
    return session.run(req.command, custom_prompt=req.custom_prompt)


@app.delete("/msf/session/{session_id}")
async def msf_close(session_id: str, x_secret: str = Header(...)):
    require_auth(x_secret)
    session = msf_sessions.pop(session_id, None)
    if session:
        session.close()
    return {"status": "closed", "session_id": session_id}


@app.get("/msf/sessions")
async def msf_list_sessions(x_secret: str = Header(...)):
    require_auth(x_secret)
    return {
        "sessions": [
            {"session_id": sid, "alive": s.is_alive()}
            for sid, s in msf_sessions.items()
        ]
    }


@app.get("/health")
async def health():
    return {"status": "ok", "msf_sessions": len(msf_sessions)}
