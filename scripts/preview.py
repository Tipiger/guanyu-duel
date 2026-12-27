"""仅在本机预览在线构建，带真实 gzip、指纹缓存及可选的入口限速。"""
import argparse
import gzip
import mimetypes
import re
import time
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

SITE = Path(__file__).resolve().parents[1] / 'output' / '在线版'


class LocalServer(ThreadingHTTPServer):
    request_queue_size = 64


class Preview(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def handle(self):
        # 换曲、刷新或关页会中断下载，也可能在等候下一次请求时断开长连接。
        try:
            super().handle()
        except (ConnectionResetError, BrokenPipeError):
            pass

    def do_GET(self):
        path = urlsplit(self.path).path
        if path in ('/', '/index.html', '/sw.js'):
            name = path[1:] or 'index.html'
        elif re.fullmatch(r'/(music|lines|art)/[A-Za-z0-9]+\.[a-f0-9]{16}\.(mp3|webp)', path):
            name = path[1:]
        else:
            return self.send_error(404)
        f = SITE / name
        if not f.is_file():
            return self.send_error(404)
        data = f.read_bytes()
        self.send_response(200)
        self.send_header('Content-Type', mimetypes.guess_type(name)[0] or 'application/octet-stream')
        if f.suffix in ('.html', '.js'):
            self.send_header('Cache-Control', 'no-cache')
            if 'gzip' in self.headers.get('Accept-Encoding', ''):
                data = gzip.compress(data, compresslevel=6)
                self.send_header('Content-Encoding', 'gzip')
                self.send_header('Vary', 'Accept-Encoding')
        else:
            self.send_header('Cache-Control', 'public, max-age=31536000, immutable')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        if self.server.kbps and f.suffix == '.html':
            for i in range(0, len(data), 4096):
                self.wfile.write(data[i:i+4096])
                time.sleep(4096 * 8 / self.server.kbps / 1000)
        else:
            self.wfile.write(data)

    def log_message(self, *args):
        pass


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, default=0)
    parser.add_argument('--kbps', type=int, default=0, help='仅限制入口 HTML 的传输速率')
    parser.add_argument('--open', action='store_true', help='用系统默认浏览器打开')
    opts = parser.parse_args()
    if not (SITE / 'index.html').exists():
        raise SystemExit('请先运行 python3 scripts/build_online.py')
    with LocalServer(('127.0.0.1', opts.port), Preview) as server:
        server.kbps = max(0, opts.kbps)
        url = f'http://127.0.0.1:{server.server_port}/'
        print(url, '   按 Ctrl+C 结束预览。', flush=True)
        if opts.open:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
