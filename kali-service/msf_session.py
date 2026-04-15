import pexpect
import threading
import uuid
import time
import logging
from typing import Optional

logger = logging.getLogger(__name__)


class MsfSession:
    """Manages a persistent msfconsole session via pexpect PTY.
    Thread-safe via internal lock.
    """

    PROMPTS = [
        "msf6 > ",
        r"msf6 exploit\(.*\) > ",
        r"msf6 auxiliary\(.*\) > ",
        r"msf6 post\(.*\) > ",
        "meterpreter > ",
        r"\$\s*$",
    ]
    TIMEOUT = 120

    def __init__(self):
        self.session_id = str(uuid.uuid4())
        self._child: Optional[pexpect.spawn] = None
        self._lock = threading.Lock()
        self._created_at = time.time()

    def start(self) -> dict:
        """Spawn msfconsole in a PTY and wait for first prompt."""
        logger.info(f"Starting MSF session {self.session_id}")
        self._child = pexpect.spawn(
            "msfconsole -q -x 'version'",
            encoding="utf-8",
            timeout=self.TIMEOUT,
            dimensions=(50, 220),
        )
        idx = self._child.expect(self.PROMPTS, timeout=90)
        return {
            "session_id": self.session_id,
            "status": "started",
            "initial_prompt": self.PROMPTS[idx],
        }

    def run(self, command: str, custom_prompt: Optional[str] = None) -> dict:
        """Send a command and collect output until the next prompt."""
        with self._lock:
            if not self._child or not self._child.isalive():
                return {"error": "Session is not alive", "success": False}

            self._child.sendline(command)

            patterns = (
                ([custom_prompt] + self.PROMPTS) if custom_prompt else self.PROMPTS
            )

            try:
                idx = self._child.expect(patterns, timeout=self.TIMEOUT)
                output = self._child.before.strip()
                return {
                    "command": command,
                    "output": output,
                    "prompt_matched": patterns[idx],
                    "success": True,
                }
            except pexpect.TIMEOUT:
                partial = self._child.before
                return {
                    "command": command,
                    "output": partial,
                    "error": f"Timeout after {self.TIMEOUT}s",
                    "success": False,
                }
            except pexpect.EOF:
                return {
                    "command": command,
                    "output": self._child.before,
                    "error": "Process exited unexpectedly",
                    "success": False,
                }

    def is_alive(self) -> bool:
        return bool(self._child and self._child.isalive())

    def close(self):
        """Gracefully close the msfconsole session."""
        if self._child and self._child.isalive():
            try:
                self._child.sendline("exit -y")
                self._child.expect(pexpect.EOF, timeout=10)
            except Exception:
                self._child.close(force=True)
        logger.info(f"MSF session {self.session_id} closed")
