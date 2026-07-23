import socket
import time
import logging
import re
import threading
import select
from typing import Dict, Tuple, Optional, List, Dict as TypingDict

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class TelnetConnection:
    def __init__(self, host: str, port: int, username: str, password: str):
        self.host = host
        self.port = port
        self.username = username
        self.password = password
        self.sock: Optional[socket.socket] = None
        self.init_output = ""
        self._connect()

    def _connect(self):
        logger.info(f"Connecting to {self.host}:{self.port} via telnet...")
        self.sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        self.sock.settimeout(10)
        self.sock.connect((self.host, self.port))

        time.sleep(0.5)
        initial = self._recv(timeout=3)

        for _ in range(5):
            lower = initial.lower()
            if "login" in lower or "username" in lower:
                self._send(self.username, wait=0.3)
                initial = self._recv()
                break
            elif "password" in lower:
                break
            time.sleep(0.3)
            initial += self._recv()

        for _ in range(5):
            if "password" in initial.lower():
                self._send(self.password, wait=0.3)
                initial = self._recv()
                break
            time.sleep(0.3)
            initial += self._recv()

        if "incorrect" in initial.lower() or "invalid" in initial.lower():
            self.close()
            raise Exception("Telnet authentication failed")

        self._send("scroll 512", wait=0.3)
        self._send("enable", wait=0.3)

        enable_out = self._drain(timeout=1)
        if "password" in enable_out.lower():
            self._send(self.password, wait=0.5)
            self._drain(timeout=1)

        self.init_output = initial
        logger.info(f"Connected to {self.host}:{self.port} via telnet.")

    def _recv(self, timeout=2.0):
        if not self.sock:
            return ""
        self.sock.settimeout(timeout)
        data = b""
        try:
            ready, _, _ = select.select([self.sock], [], [], timeout)
            if ready:
                data = self.sock.recv(4096)
        except (socket.timeout, ConnectionResetError, OSError):
            pass
        return data.decode("utf-8", errors="ignore")

    def _send(self, cmd, wait=0.5):
        if self.sock:
            try:
                self.sock.sendall((cmd + "\r\n").encode())
            except (BrokenPipeError, ConnectionResetError, OSError):
                pass
        time.sleep(wait)

    def _drain(self, timeout=2.0):
        output = ""
        start = time.time()
        while time.time() - start < timeout:
            chunk = self._recv(timeout=0.3)
            if chunk:
                output += chunk
                start = time.time()
            else:
                if output:
                    break
        return output

    @staticmethod
    def _clean_output(raw: str) -> str:
        cleaned = raw.replace("\r", "")
        cleaned = re.sub(r"\x1b\[[0-9;]*[a-zA-Z]", "", cleaned)
        cleaned = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", "", cleaned)
        return cleaned.strip()

    def execute(self, command: str, wait: float = 0.5) -> str:
        if not self.sock:
            raise Exception("Telnet connection is not open")

        self._send(command, wait=wait)
        raw = self._drain(timeout=3)
        return self._clean_output(raw)

    def execute_sequence(self, steps: List[Dict]) -> str:
        full_output = ""
        for step in steps:
            cmd = step.get("cmd", "").strip()
            if not cmd:
                continue
            output = self.execute(cmd, wait=0.5)
            full_output = output
        return full_output

    def get_init_output(self) -> str:
        return self._clean_output(self.init_output)

    def close(self):
        try:
            if self.sock:
                self.sock.close()
        except Exception:
            pass
        self.sock = None

    def is_active(self) -> bool:
        try:
            if self.sock is None:
                return False
            self.sock.settimeout(2)
            self.sock.sendall(b"\n")
            time.sleep(0.2)
            try:
                data = self.sock.recv(1024)
                return bool(data)
            except socket.timeout:
                return True
        except Exception:
            return False


class TelnetManager:
    _sessions: Dict[str, TelnetConnection] = {}
    _lock = threading.Lock()

    def get_or_create(self, session_id: str, host: str, port: int, username: str, password: str) -> Optional[TelnetConnection]:
        with self._lock:
            conn = self._sessions.get(session_id)
            if conn and conn.is_active():
                return conn
            if conn:
                conn.close()
            try:
                conn = TelnetConnection(host, port, username, password)
                self._sessions[session_id] = conn
                return conn
            except Exception:
                return None

    def get(self, session_id: str) -> Optional[TelnetConnection]:
        with self._lock:
            conn = self._sessions.get(session_id)
            if conn and conn.is_active():
                return conn
            return None

    def remove(self, session_id: str):
        with self._lock:
            conn = self._sessions.pop(session_id, None)
            if conn:
                conn.close()

    def get_connection(self, host: str, port: int, username: str, password: str) -> TelnetConnection:
        key = (host, port, username)
        with self._lock:
            for conn in self._sessions.values():
                if conn.host == host and conn.port == port and conn.username == username and conn.is_active():
                    return conn
            conn = TelnetConnection(host, port, username, password)
            return conn

    def execute_command(self, host: str, port: int, username: str, password: str, command: str) -> str:
        conn = self.get_connection(host, port, username, password)
        try:
            return conn.execute(command)
        finally:
            conn.close()

    def execute_sequence(self, host: str, port: int, username: str, password: str, steps: List[Dict]) -> Dict:
        conn = self.get_connection(host, port, username, password)
        try:
            outputs = [f"Connected to {host}:{port} as {username}", conn.get_init_output()]

            for step in steps:
                cmd = step.get("cmd", "").strip()
                desc = (step.get("desc", "") or "").lower()
                if "username" in desc or "password" in desc or "user" in desc or "pass" in desc:
                    continue
                if not cmd:
                    continue
                output = conn.execute(cmd)
                outputs.append(f"$ {cmd}\n{output}")

            full_output = "\n\n".join(outputs)
            return {"success": True, "output": full_output, "message": "Commands executed successfully"}
        finally:
            conn.close()

    def get_init_output(self, host: str, port: int, username: str, password: str) -> str:
        conn = self.get_connection(host, port, username, password)
        return conn.get_init_output()


telnet_manager = TelnetManager()
