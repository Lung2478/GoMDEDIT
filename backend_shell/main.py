"""
GoMDEDIT — Standalone Desktop Application Entry Point.
Uses PyWebView (Windows Edge WebView2) + embedded React/Vite offline bundle.
Supports Single-Instance multi-tab file forwarding via 127.0.0.1 loopback IPC.
"""
import json
import os
import socket
import sys
import threading
import time
from pathlib import Path
from typing import List, Optional
from cli import is_headless_cli_invocation, run_headless_cli
from mcp_server import is_mcp_invocation, serve_stdio
from api import GoMDEditApi, parse_cli_paths


def get_entrypoint_url() -> str:
    """
    Locates the compiled frontend/dist/index.html whether running from source
    or from a PyInstaller --onefile bundle (sys._MEIPASS).
    """
    if getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS"):
        base_dir = sys._MEIPASS
        index_path = os.path.join(base_dir, "frontend_dist", "index.html")
    else:
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        index_path = os.path.join(base_dir, "frontend", "dist", "index.html")

    return index_path


def get_icon_path() -> Optional[str]:
    """
    Locates gomdedit.ico whether running from source or a PyInstaller bundle.
    """
    if getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS"):
        cand = os.path.join(sys._MEIPASS, "gomdedit.ico")
    else:
        cand = os.path.join(os.path.dirname(os.path.abspath(__file__)), "gomdedit.ico")
    return cand if os.path.isfile(cand) else None


def get_instance_lock_file(config_dir: Optional[Path] = None) -> Path:
    base = config_dir if config_dir else (Path.home() / ".gomdedit")
    return base / "instance.json"


def try_forward_to_running_instance(
    paths: List[str], config_dir: Optional[Path] = None
) -> bool:
    """
    Checks if a GoMDEDIT instance is already listening on localhost.
    If alive, forwards the requested file/folder paths to open in a new tab
    and brings the existing window to front.
    """
    lock_file = get_instance_lock_file(config_dir)
    if not lock_file.exists():
        return False

    try:
        info = json.loads(lock_file.read_text(encoding="utf-8"))
        port = int(info.get("port", 0))
        if port <= 0:
            return False

        payload = json.dumps(
            {"action": "open_paths", "paths": paths}, ensure_ascii=False
        ).encode("utf-8") + b"\n"

        with socket.create_connection(("127.0.0.1", port), timeout=0.6) as sock:
            sock.sendall(payload)
            resp = sock.recv(1024)
            if resp and b"ok" in resp.lower():
                return True
    except Exception:
        pass

    return False


def start_single_instance_server(
    api: GoMDEditApi, config_dir: Optional[Path] = None
) -> Optional[socket.socket]:
    """
    Starts a lightweight 127.0.0.1 loopback TCP listener so subsequent file
    launches from Windows Explorer forward their paths to this window.
    """
    lock_file = get_instance_lock_file(config_dir)
    try:
        lock_file.parent.mkdir(parents=True, exist_ok=True)
        srv = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        srv.bind(("127.0.0.1", 0))
        srv.listen(5)
        port = srv.getsockname()[1]

        lock_file.write_text(
            json.dumps({"port": port, "pid": os.getpid()}, indent=2),
            encoding="utf-8",
        )

        def accept_loop() -> None:
            while True:
                try:
                    conn, _ = srv.accept()
                except OSError:
                    break
                try:
                    with conn:
                        conn.settimeout(1.5)
                        data = b""
                        while not data.endswith(b"\n") and len(data) < 65536:
                            chunk = conn.recv(4096)
                            if not chunk:
                                break
                            data += chunk
                        if data:
                            msg = json.loads(data.decode("utf-8", errors="replace").strip())
                            if msg.get("action") == "open_paths":
                                recv_paths = msg.get("paths") or []
                                api.open_external_paths(recv_paths, focus_window=True)
                        conn.sendall(b'{"ok": true}\n')
                except Exception:
                    pass

        thread = threading.Thread(target=accept_loop, name="GoMDEDIT-IPC", daemon=True)
        thread.start()
        return srv
    except Exception:
        return None


def cleanup_instance_lock(
    srv: Optional[socket.socket], config_dir: Optional[Path] = None
) -> None:
    if srv:
        try:
            srv.close()
        except Exception:
            pass
    lock_file = get_instance_lock_file(config_dir)
    try:
        if lock_file.exists():
            info = json.loads(lock_file.read_text(encoding="utf-8"))
            if info.get("pid") == os.getpid():
                lock_file.unlink(missing_ok=True)
    except Exception:
        pass


def main() -> None:
    raw_args = sys.argv[1:]

    # Built-in zero-dependency stdio MCP Server mode (GoMDEDIT.exe mcp)
    if is_mcp_invocation(raw_args):
        serve_stdio()
        return

    # Headless batch CLI mode for AI agents and automation scripts (zero GUI overhead)
    if is_headless_cli_invocation(raw_args):
        sys.exit(run_headless_cli(raw_args))

    import webview

    cli_paths = parse_cli_paths(raw_args)

    # If an instance of GoMDEDIT is already running, forward clicked file(s) to it and exit
    if try_forward_to_running_instance(cli_paths):
        return

    api = GoMDEditApi(initial_path=cli_paths)
    ipc_server = start_single_instance_server(api)

    entry = get_entrypoint_url()
    if not os.path.exists(entry):
        cleanup_instance_lock(ipc_server)
        raise FileNotFoundError(
            f"Frontend bundle not found at {entry}. Please build the frontend first."
        )

    window = webview.create_window(
        title="GoMDEDIT — Markdown & Text Editor",
        url=entry,
        js_api=api,
        width=1360,
        height=860,
        min_size=(840, 560),
        background_color="#f4f4f5",
        text_select=True,
    )
    api.set_window(window)

    if cli_paths:
        def on_loaded() -> None:
            def delayed_push() -> None:
                for delay in (0.2, 0.8):
                    time.sleep(delay)
                    api.open_external_paths(cli_paths, focus_window=False)

            threading.Thread(target=delayed_push, daemon=True).start()

        try:
            window.events.loaded += on_loaded
        except Exception:
            pass

    icon_path = get_icon_path()
    try:
        # Start PyWebView using Edge WebView2 on Windows
        webview.start(debug=False, http_server=True, icon=icon_path)
    finally:
        cleanup_instance_lock(ipc_server)


if __name__ == "__main__":
    main()
