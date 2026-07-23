import asyncio
import json
import select
import socket
import threading
import time
import logging
from fastapi import WebSocket

logger = logging.getLogger(__name__)


class TelnetTerminal:
    def __init__(self, websocket: WebSocket):
        self.websocket = websocket
        self.sock: socket.socket | None = None
        self._running = False
        self._queue: asyncio.Queue = asyncio.Queue()

    async def connect(self, host: str, port: int, username: str, password: str):
        await self.websocket.accept()
        self._running = True
        loop = asyncio.get_event_loop()

        try:
            await loop.run_in_executor(None, self._telnet_connect, host, port, loop)
            logger.info("Telnet setup complete, starting reader/writer")
            await self.websocket.send_text(json.dumps({"type": "connected", "message": f"Connected to {host}:{port}"}))
        except Exception as e:
            logger.error(f"Telnet connect failed: {e}")
            try:
                await self.websocket.send_text(json.dumps({"type": "error", "message": f"Telnet connection failed: {e}"}))
            except Exception:
                pass
            self._running = False
            self._close()
            return

        reader_thread = threading.Thread(target=self._reader, args=(loop,), daemon=True)
        reader_thread.start()

        writer_task = asyncio.create_task(self._writer())

        try:
            while self._running:
                try:
                    data = await asyncio.wait_for(self.websocket.receive_bytes(), timeout=1.0)
                    if self.sock:
                        try:
                            self.sock.sendall(data)
                        except (BrokenPipeError, ConnectionResetError, OSError):
                            break
                except asyncio.TimeoutError:
                    continue
                except Exception as e:
                    logger.warning(f"WebSocket receive error: {e}")
                    break
        finally:
            logger.info("Telnet session ending, cleaning up")
            self._running = False
            writer_task.cancel()
            self._close()

    def _telnet_connect(self, host: str, port: int, loop: asyncio.AbstractEventLoop):
        logger.info(f"Connecting Telnet to {host}:{port}")

        self.sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        self.sock.settimeout(5)
        self.sock.connect((host, port))
        logger.info("TCP connected, waiting for prompt")

        time.sleep(0.5)
        initial = self._recv_fast()
        if initial:
            asyncio.run_coroutine_threadsafe(self._queue.put(initial.encode("utf-8", errors="ignore")), loop)

        logger.info("Telnet setup done")

    def _recv_fast(self, timeout=1.0) -> str:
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

    def _reader(self, loop: asyncio.AbstractEventLoop):
        while self._running:
            sock = self.sock
            if not sock:
                break
            try:
                ready, _, _ = select.select([sock], [], [], 0.05)
                if ready:
                    data = sock.recv(4096)
                    if data:
                        asyncio.run_coroutine_threadsafe(self._queue.put(data), loop)
                    else:
                        break
            except (ConnectionResetError, OSError):
                break

    async def _writer(self):
        while self._running:
            try:
                data = await asyncio.wait_for(self._queue.get(), timeout=0.5)
                try:
                    await self.websocket.send_bytes(data)
                except Exception as e:
                    logger.warning(f"Writer send_bytes error: {e}")
                    break
            except asyncio.TimeoutError:
                continue

    def _close(self):
        logger.info("Closing Telnet connection")
        if self.sock:
            try:
                self.sock.close()
            except Exception:
                pass
            self.sock = None
