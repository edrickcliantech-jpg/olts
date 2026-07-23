import asyncio
import json
import threading
import time
import logging
import paramiko
from fastapi import WebSocket

logger = logging.getLogger(__name__)

class SSHTerminal:
    def __init__(self, websocket: WebSocket):
        self.websocket = websocket
        self.client: paramiko.SSHClient | None = None
        self.shell: paramiko.Channel | None = None
        self._running = False
        self._queue: asyncio.Queue = asyncio.Queue()

    async def connect(self, host: str, port: int, username: str, password: str):
        await self.websocket.accept()
        self._running = True
        loop = asyncio.get_event_loop()

        try:
            await loop.run_in_executor(None, self._ssh_connect, host, port, username, password, loop)
            logger.info("SSH setup complete, starting reader/writer")
        except Exception as e:
            logger.error(f"SSH connect failed: {e}")
            try:
                await self.websocket.send_text(json.dumps({"type": "error", "message": f"SSH connection failed: {e}"}))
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
                    if self.shell and not self.shell.closed:
                        self.shell.send(data)
                except asyncio.TimeoutError:
                    continue
                except Exception as e:
                    logger.warning(f"WebSocket receive error: {e}")
                    break
        finally:
            logger.info("Terminal session ending, cleaning up")
            self._running = False
            writer_task.cancel()
            self._close()

    def _ssh_connect(self, host: str, port: int, username: str, password: str, loop: asyncio.AbstractEventLoop):
        logger.info(f"Connecting SSH to {host}:{port} as {username}")
        self.client = paramiko.SSHClient()
        self.client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
        self.client.connect(
            hostname=host,
            port=port,
            username=username,
            password=password,
            look_for_keys=False,
            allow_agent=False,
            timeout=15,
            disabled_algorithms={'pubkeys': ['rsa-sha2-256', 'rsa-sha2-512']}
        )
        self.shell = self.client.invoke_shell()
        logger.info("SSH connected, reading banner")

        time.sleep(1.5)
        if self.shell.recv_ready():
            data = self.shell.recv(65535)
            asyncio.run_coroutine_threadsafe(self._queue.put(data), loop)

        logger.info("Sending scroll 512")
        self.shell.send("scroll 512\n")
        time.sleep(1.5)
        self._drain_and_send(loop)

        logger.info("Sending enable")
        self.shell.send("enable\n")
        time.sleep(1.5)
        self._drain_and_send(loop)

        if self.shell.recv_ready():
            data = self.shell.recv(65535)
            asyncio.run_coroutine_threadsafe(self._queue.put(data), loop)

        logger.info("SSH setup done")

    def _drain_and_send(self, loop: asyncio.AbstractEventLoop):
        if self.shell and self.shell.recv_ready():
            data = self.shell.recv(65535)
            logger.info(f"Drained {len(data)} bytes")
            asyncio.run_coroutine_threadsafe(self._queue.put(data), loop)

    def _reader(self, loop: asyncio.AbstractEventLoop):
        while self._running and self.shell and not self.shell.closed:
            if self.shell.recv_ready():
                try:
                    data = self.shell.recv(65535)
                    asyncio.run_coroutine_threadsafe(self._queue.put(data), loop)
                except Exception:
                    break
            time.sleep(0.02)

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
        logger.info("Closing SSH connection")
        try:
            if self.shell:
                self.shell.close()
        except Exception:
            pass
        try:
            if self.client:
                self.client.close()
        except Exception:
            pass
