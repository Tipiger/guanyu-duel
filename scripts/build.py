"""将分文件游戏生成可供 GitHub Pages 和离线浏览器使用的单页。"""
import re
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "docs"


def include(match):
    path = (ROOT / match[1]).resolve()
    if path.parent != ROOT / "酒局":
        raise ValueError(f"不支持的脚本路径 {match[1]}")
    script = path.read_text(encoding="utf-8").replace("</script", "<\\/script")
    return f"<script>{script}</script>"


def main():
    page = (ROOT / "二爷换大盏.html").read_text(encoding="utf-8")
    style = (ROOT / "酒局/席间.css").read_text(encoding="utf-8")
    page = page.replace('<link rel="stylesheet" href="酒局/席间.css">', f"<style>{style}</style>")
    page = re.sub(r'<script src="([^"]+)"></script>', include, page)
    markup = re.sub(r"<script>.*?</script>", "", page, flags=re.S)
    if re.search(r'(?:src|href)="(?!data:|#)', markup) or "<script src=" in page:
        raise ValueError("仍有外部资源，无法离线运行")
    SITE.mkdir(exist_ok=True)
    (SITE / ".nojekyll").touch()
    (SITE / "index.html").write_bytes(page.encode("utf-8"))
    print("已生成 docs/index.html")


if __name__ == "__main__":
    main()
