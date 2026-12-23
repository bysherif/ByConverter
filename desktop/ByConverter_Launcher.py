#!/usr/bin/env python3
"""
ByConverter - Python Masaustu & Tarayici Baslaticisi
Gelistirici: MUHAMMED SERIF OZBAYSAR

Kullanim:
  python ByConverter_Launcher.py

Calisma sekli:
1. Yaninda veya PyInstaller paketi icinde dist/index.html varsa:
   - 127.0.0.1 uzerinde bos bir portta yerel HTTP sunucusu baslatir (tam MIME destekli).
   - pywebview kuruluysa (veya .exe icindeyse) yerel masaustu penceresinde acar.
   - Yoksa kurulu herhangi bir tarayicida (Edge/Chrome/Brave/Vivaldi/Opera/Yandex/Firefox/varsayilan) acar.
2. dist/index.html yoksa:
   - Kayitli URL veya https://bysherif.github.io/ByConverter/ adresini kontrol eder.
   - Adres canliysa hemen acar; degilse temiz bir Tkinter penceresi acarak
     yerel dist klasoru secme, calisan URL girme veya GitHub indirme sayfasi acma secenegi sunar.
"""

from __future__ import annotations

import functools
import http.server
import json
import mimetypes
import os
import shutil
import socketserver
import subprocess
import sys
import threading
import urllib.error
import urllib.request
import webbrowser
from pathlib import Path
from typing import Optional

DEFAULT_PUBLIC_URL = "https://bysherif.github.io/ByConverter/"
GITHUB_ACTIONS_URL = "https://github.com/bysherif/ByConverter/actions"
GITHUB_PAGES_SETTINGS_URL = "https://github.com/bysherif/ByConverter/settings/pages"

# Extra MIME types so ES modules, WASM, PDF.js worker, and manifests work in every browser
EXTRA_MIME_TYPES = {
    ".js": "application/javascript; charset=utf-8",
    ".mjs": "application/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".html": "text/html; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".webmanifest": "application/manifest+json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".ico": "image/x-icon",
    ".wasm": "application/wasm",
    ".woff": "font/woff",
    ".woff2": "font/woff2",
}
for ext, mime in EXTRA_MIME_TYPES.items():
    mimetypes.add_type(mime, ext)


def app_base_dir() -> Path:
    if getattr(sys, "frozen", False):
        return Path(sys.executable).resolve().parent
    return Path(__file__).resolve().parent


def config_file_path() -> Path:
    return app_base_dir() / "byconverter_config.json"


def load_config() -> dict:
    path = config_file_path()
    if path.is_file():
        try:
            return json.loads(path.read_text(encoding="utf-8"))
        except Exception:
            return {}
    return {}


def save_config(data: dict) -> None:
    try:
        config_file_path().write_text(
            json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8"
        )
    except Exception:
        pass


def find_dist_dir() -> Optional[Path]:
    candidates: list[Path] = []
    if getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS"):
        candidates.append(Path(sys._MEIPASS) / "dist")
    here = app_base_dir()
    candidates.extend([here / "dist", here.parent / "dist"])
    saved = load_config().get("dist_dir")
    if saved:
        candidates.append(Path(saved))
    for folder in candidates:
        if (folder / "index.html").is_file():
            return folder.resolve()
    return None


def url_is_live(url: str, timeout: float = 5.0) -> bool:
    try:
        req = urllib.request.Request(
            url,
            method="GET",
            headers={"User-Agent": "ByConverter-Launcher/1.0"},
        )
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return 200 <= resp.status < 400
    except Exception:
        return False


def find_chromium_app_browser() -> Optional[str]:
    if os.name != "nt":
        for name in ("google-chrome", "chromium", "chromium-browser", "brave-browser", "microsoft-edge"):
            found = shutil.which(name)
            if found:
                return found
        return None

    pf = os.environ.get("ProgramFiles", r"C:\Program Files")
    pfx86 = os.environ.get("ProgramFiles(x86)", r"C:\Program Files (x86)")
    local = os.environ.get("LocalAppData", "")
    candidates = [
        Path(pfx86) / "Microsoft/Edge/Application/msedge.exe",
        Path(pf) / "Microsoft/Edge/Application/msedge.exe",
        Path(local) / "Microsoft/Edge/Application/msedge.exe",
        Path(pf) / "Google/Chrome/Application/chrome.exe",
        Path(pfx86) / "Google/Chrome/Application/chrome.exe",
        Path(local) / "Google/Chrome/Application/chrome.exe",
        Path(pf) / "BraveSoftware/Brave-Browser/Application/brave.exe",
        Path(pfx86) / "BraveSoftware/Brave-Browser/Application/brave.exe",
        Path(local) / "BraveSoftware/Brave-Browser/Application/brave.exe",
        Path(local) / "Vivaldi/Application/vivaldi.exe",
        Path(pf) / "Vivaldi/Application/vivaldi.exe",
        Path(local) / "Programs/Opera/opera.exe",
        Path(pf) / "Opera/opera.exe",
        Path(local) / "Programs/Opera GX/opera.exe",
        Path(local) / "Yandex/YandexBrowser/Application/browser.exe",
    ]
    for path in candidates:
        if path.is_file():
            return str(path)
    return None


def open_in_browser(url: str) -> None:
    browser = find_chromium_app_browser()
    if browser:
        try:
            subprocess.Popen([browser, f"--app={url}"])
            return
        except Exception:
            pass
    webbrowser.open(url)


class QuietSpaHandler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self) -> None:
        # SPA fallback to index.html for unknown routes without file extensions
        req_path = self.path.split("?", 1)[0].split("#", 1)[0].lstrip("/")
        if req_path:
            full_path = Path(self.directory) / req_path
            if not full_path.exists() and "." not in Path(req_path).name:
                self.path = "/index.html"
        super().do_GET()

    def log_message(self, format: str, *args) -> None:  # noqa: A002
        return


class ReusableThreadingServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    allow_reuse_address = True
    daemon_threads = True


def start_local_server(dist_dir: Path) -> tuple[ReusableThreadingServer, str]:
    handler = functools.partial(QuietSpaHandler, directory=str(dist_dir))
    server = ReusableThreadingServer(("127.0.0.1", 0), handler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server, f"http://127.0.0.1:{port}/"


def run_with_local_dist(dist_dir: Path) -> None:
    server, url = start_local_server(dist_dir)
    try:
        # Try native desktop window via pywebview first (used in ByConverter.exe / .msi)
        try:
            import webview  # type: ignore

            webview.create_window(
                "ByConverter",
                url,
                width=1280,
                height=820,
                min_size=(960, 640),
                background_color="#0B1120",
            )
            webview.start()
            return
        except Exception:
            pass

        # Fallback: launch in Chromium --app mode or any default browser + keep server alive
        open_in_browser(url)
        try:
            import tkinter as tk

            root = tk.Tk()
            root.title("ByConverter - Yerel Sunucu")
            root.geometry("380x165")
            root.resizable(False, False)
            root.configure(bg="#0B1120")

            tk.Label(
                root,
                text="ByConverter Calisiyor",
                fg="#22D3EE",
                bg="#0B1120",
                font=("Segoe UI", 12, "bold"),
            ).pack(pady=(16, 4))
            tk.Label(
                root,
                text=url,
                fg="#CBD5E1",
                bg="#0B1120",
                font=("Consolas", 9),
            ).pack(pady=(0, 12))

            btn_frame = tk.Frame(root, bg="#0B1120")
            btn_frame.pack()
            tk.Button(
                btn_frame,
                text="Tekrar Ac",
                command=lambda: open_in_browser(url),
                bg="#2563EB",
                fg="#FFFFFF",
                relief="flat",
                padx=14,
                pady=6,
            ).pack(side="left", padx=6)
            tk.Button(
                btn_frame,
                text="Kapat",
                command=root.destroy,
                bg="#334155",
                fg="#FFFFFF",
                relief="flat",
                padx=14,
                pady=6,
            ).pack(side="left", padx=6)

            root.mainloop()
        except Exception:
            print(f"ByConverter calisiyor: {url}")
            input("Kapatmak icin Enter tusuna basin...")
    finally:
        server.shutdown()


def show_setup_gui() -> None:
    try:
        import tkinter as tk
        from tkinter import filedialog, messagebox
    except Exception:
        print("ByConverter yerel dist klasoru veya canli URL bulunamadi.")
        print("1) Yerel calistirmak icin dist klasorunu bu dosyanin yanina koyun.")
        print(f"2) veya GitHub Pages'i etkinlestirin: {GITHUB_PAGES_SETTINGS_URL}")
        input("Kapatmak icin Enter tusuna basin...")
        return

    cfg = load_config()
    root = tk.Tk()
    root.title("ByConverter - Kurulum ve Baslatici")
    root.geometry("490x320")
    root.resizable(False, False)
    root.configure(bg="#0B1120")

    tk.Label(
        root,
        text="ByConverter Baslatici",
        fg="#22D3EE",
        bg="#0B1120",
        font=("Segoe UI", 14, "bold"),
    ).pack(pady=(18, 4))

    tk.Label(
        root,
        text="Yerel 'dist' klasoru bulunamadi ve varsayilan web adresi\nhenuz yayinda degil. Asagidan devam edin:",
        fg="#CBD5E1",
        bg="#0B1120",
        font=("Segoe UI", 9),
        justify="center",
    ).pack(pady=(0, 12))

    def choose_dist() -> None:
        folder = filedialog.askdirectory(title="ByConverter 'dist' klasorunu secin")
        if not folder:
            return
        dist_path = Path(folder)
        if not (dist_path / "index.html").is_file():
            messagebox.showerror(
                "Hata", "Secilen klasorde index.html bulunamadi."
            )
            return
        cfg["dist_dir"] = str(dist_path)
        save_config(cfg)
        root.destroy()
        run_with_local_dist(dist_path)

    tk.Button(
        root,
        text="Yerel 'dist' Klasoru Sec (Cevrimdisi Calistir)",
        command=choose_dist,
        bg="#2563EB",
        fg="#FFFFFF",
        relief="flat",
        font=("Segoe UI", 9, "bold"),
        width=42,
        pady=7,
    ).pack(pady=4)

    url_var = tk.StringVar(value=cfg.get("url", DEFAULT_PUBLIC_URL))
    entry = tk.Entry(
        root,
        textvariable=url_var,
        width=48,
        bg="#151E32",
        fg="#F1F5F9",
        insertbackground="#F1F5F9",
        relief="flat",
    )
    entry.pack(pady=(14, 6), ipady=5)

    def open_url() -> None:
        target = url_var.get().strip()
        if not target.startswith(("http://", "https://")):
            messagebox.showwarning("Uyari", "Gecerli bir http:// veya https:// adresi girin.")
            return
        if not url_is_live(target):
            proceed = messagebox.askyesno(
                "Adres Ulasilamadi",
                f"{target}\nadresi su an 404 veya cevrimdisi gorunuyor.\nYine de tarayicida acilsin mi?",
            )
            if not proceed:
                return
        cfg["url"] = target
        save_config(cfg)
        root.destroy()
        open_in_browser(target)

    tk.Button(
        root,
        text="Bu Web Adresini Kaydet ve Ac",
        command=open_url,
        bg="#0F766E",
        fg="#FFFFFF",
        relief="flat",
        font=("Segoe UI", 9, "bold"),
        width=42,
        pady=6,
    ).pack(pady=4)

    links = tk.Frame(root, bg="#0B1120")
    links.pack(pady=(14, 0))
    tk.Button(
        links,
        text="Windows .EXE / .MSI Indir (GitHub Actions)",
        command=lambda: webbrowser.open(GITHUB_ACTIONS_URL),
        bg="#1E293B",
        fg="#93C5FD",
        relief="flat",
        padx=10,
        pady=5,
        font=("Segoe UI", 8),
    ).pack(side="left", padx=4)
    tk.Button(
        links,
        text="Pages Ayari",
        command=lambda: webbrowser.open(GITHUB_PAGES_SETTINGS_URL),
        bg="#1E293B",
        fg="#93C5FD",
        relief="flat",
        padx=10,
        pady=5,
        font=("Segoe UI", 8),
    ).pack(side="left", padx=4)

    root.mainloop()


def main() -> None:
    dist_dir = find_dist_dir()
    if dist_dir is not None:
        run_with_local_dist(dist_dir)
        return

    cfg = load_config()
    preferred_url = str(cfg.get("url") or DEFAULT_PUBLIC_URL).strip()
    if preferred_url and url_is_live(preferred_url):
        open_in_browser(preferred_url)
        return

    show_setup_gui()


if __name__ == "__main__":
    main()
