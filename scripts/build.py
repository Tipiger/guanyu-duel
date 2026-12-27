"""构建单页。先交付可玩的酒桌和开场对白，再通过同一份 HTML 补齐大文件。"""
import json
import re
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "docs"


def source(name):
    path = (ROOT / name).resolve()
    if path.parent != ROOT / "酒局":
        raise ValueError(f"不支持的脚本路径 {name}")
    return path.read_text(encoding="utf-8")


def payload(name):
    raw = source(name)
    return json.loads(raw[raw.index("{"):raw.rindex("}") + 1])


def js(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


def script(text):
    return "<script>" + text.replace("</script", "<\\/script") + "</script>"


def assets():
    songs = payload("酒局/声音.js")
    voices = payload("酒局/台词音频.js")
    photos = payload("酒局/剪影.js")
    # 开场和桌边的常用短句先到。台词索引全部保留，搜索和出牌不依赖音频字节。
    lines = {k: v.pop("audio") for k, v in voices.items() if k not in {"courtesy", "big", "general"}}
    early = {
        "酒局/声音.js": "window.SGAUDIO={};window.SGLOADING=true;",
        "酒局/台词音频.js": "window.SGVOICES=" + js(voices) + ";",
        "酒局/剪影.js": "window.SGSTILLS=" + js(dict.fromkeys(photos)) + ";",
    }
    # 单个脚本一到齐就能使用。两首歌各自完整交给播放器，保留原始 MP3 和循环标签。
    chunks = [{"songs": {name: songs[name]}} for name in ("theme", "remix")]
    if songs.keys() - {"theme", "remix"}:
        chunks.append({"songs": {k: v for k, v in songs.items() if k not in {"theme", "remix"}}})
    # 同一梗的图和台词尽量相邻。按编号分批送达，避免解析整个素材库才能显示第一张牌。
    rows = [(voices[k]["sg"], "voices", k, v) for k, v in lines.items()]
    rows += [(k[:5], "photos", k, v) for k, v in photos.items()]
    size = 0
    for _, kind, key, value in sorted(rows):
        if not size:
            chunks.append({})
        chunks[-1].setdefault(kind, {})[key] = value
        size += len(js(value))
        if size >= 224 * 1024:
            size = 0
    chunks[-1]["complete"] = True
    return early, "\n".join(script("window.SGReceive(" + js(c) + ");") for c in chunks)


def build():
    early, remaining = assets()

    def include(match):
        name = match[1]
        return script(early[name] if name in early else source(name))

    page = (ROOT / "二爷换大盏.html").read_text(encoding="utf-8")
    style = (ROOT / "酒局/席间.css").read_text(encoding="utf-8")
    page = page.replace('<link rel="stylesheet" href="酒局/席间.css">', f"<style>{style}</style>")
    page = re.sub(r'<script src="([^"]+)"></script>', include, page)
    page = page.replace("</body>", remaining + "\n</body>")
    markup = re.sub(r"<script>.*?</script>", "", page, flags=re.S)
    if re.search(r'(?:src|href)="(?!data:|#)', markup) or "<script src=" in page:
        raise ValueError("仍有外部资源，无法离线运行")
    return page


def main():
    page = build()
    SITE.mkdir(exist_ok=True)
    (SITE / ".nojekyll").touch()
    (SITE / "offline.html").write_bytes(page.encode("utf-8"))
    print("已生成离线单页 docs/offline.html")


if __name__ == "__main__":
    main()
