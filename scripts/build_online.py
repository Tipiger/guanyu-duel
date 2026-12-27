"""在线版构建。用 Python 3 + FFmpeg 从仓库内的游戏素材生成可独立托管的目录。"""
import base64
import gzip
import hashlib
import re
import shutil
import subprocess
import tempfile
import zipfile
from pathlib import Path

from build import ROOT, SITE as PAGES, build as offline, js, payload, script, source

OUT = ROOT / "output"
SITE = OUT / "在线版"
ARCHIVE = OUT / "二爷换大盏-在线版.zip"
RATES = (128, 96)
AFTER_SEATING = ("big", "general")


def transcode(raw, rate, tmp):
    # 普通版和无尽版都只转码一次。可寻址 MP3 文件让编码器写回 gapless 信息。
    src, dest = tmp / "source.mp3", tmp / "web.mp3"
    src.write_bytes(raw)
    subprocess.run([
        "ffmpeg", "-nostdin", "-v", "error", "-y", "-i", str(src), "-map", "0:a:0",
        "-map_metadata", "0", "-c:a", "libmp3lame", "-ar", "44100", "-ac", "2",
        "-b:a", f"{rate}k", "-id3v2_version", "3", "-write_xing", "1", str(dest)
    ], check=True)
    result = dest.read_bytes()
    # 游戏的解析器要求 ID3v2.3 的四个 ASCII TXXX 标签，不能只看曲长。
    marks = re.compile(rb"LOOP(?:START|END|RATE|LENGTH)\x00[0-9]+")
    if sorted(marks.findall(raw[:65536])) != sorted(marks.findall(result[:65536])):
        raise ValueError("转码未保留原循环标签")
    return result


def assets(folder, tmp):
    def put(kind, key, ext, data):
        if not re.fullmatch(r"[a-zA-Z0-9]+", key):
            raise ValueError(f"素材名有误 {key}")
        digest = hashlib.sha256(data).hexdigest()[:16]
        path = Path(kind) / f"{key}.{digest}.{ext}"
        (folder / path).write_bytes(data)
        return [path.as_posix(), len(data)]

    for sub in ("music", "lines", "art"):
        (folder / sub).mkdir()
    songs, lines, stills = {}, {}, {}
    crops = payload("酒局/剪影.js")
    voices = payload("酒局/台词音频.js")
    for key, row in voices.items():
        if key != "courtesy" and key not in AFTER_SEATING:
            lines[key] = put("lines", key, "mp3", base64.b64decode(row.pop("audio"), validate=True))
    for key, row in crops.items():
        prefix, data = row.pop("url").split(",", 1)
        if prefix != "data:image/webp;base64":
            raise ValueError(f"{key} 不是 WebP")
        stills[key] = {"file": put("art", key, "webp", base64.b64decode(data, validate=True))}
    for key, b64 in payload("酒局/声音.js").items():
        original = base64.b64decode(b64, validate=True)
        songs[key] = {}
        for rate in RATES:
            encoded = transcode(original, rate, tmp)
            songs[key][rate] = put("music", key + str(rate), "mp3", encoded)
            print(f"{key} {rate} kbps  {len(original):,} → {len(encoded):,} B")
    # 首句开场原声立即可用。第二句与常用短句紧接在可玩段之后，不另开 HTTP 连接。
    tail = [script("SGNetwork.line(" + js(key) + "," + js(voices[key].pop("audio")) + ");")
            for key in AFTER_SEATING]
    tail.append(script("SGNetwork.crops(" + js(crops) + ");"))
    return {
        "酒局/台词音频.js": "window.SGVOICES=" + js(voices) + ";",
        "酒局/声音.js": "window.SGAUDIO={};",
        "酒局/剪影.js": "window.SGSTILLS=" + js(dict.fromkeys(stills)) + ";",
    }, js({"songs": songs, "lines": lines, "stills": stills}), "\n".join(tail)


def runtime(name):
    # 只在在线包省去独占一行的开发注释。保留行号，不处理可能包含多行字符串的文件。
    text = source(name)
    if "`" in text or "\\\n" in text:
        return text
    return re.sub(r"(?m)^[ \t]*// [^\n]*$", "", text)


def html(inline, files, tail):
    # 首个小块先画斟酒场景。其后按 HTML 解析器实际走过的 UTF-8 字节位置更新进度。
    # 同一响应直达可玩状态，省去启动脚本另一次网络往返。媒体不在启动进度的分母里。
    loader = source("酒局/斟酒.html")
    style = source("酒局/席间.css") + "\n" + source("酒局/在线.css")
    raw = (ROOT / "二爷换大盏.html").read_text(encoding="utf-8")
    raw = raw.replace('<link rel="stylesheet" href="酒局/席间.css">', "")
    raw = raw.replace("<body>", "<body>\n" + loader + "\n<style>" + style + "</style>")
    raw = raw.replace("</main>", "</main>\n" + source("酒局/素材.html"))
    parts, end = [], 0
    for match in re.finditer(r'<script src="([^"]+)"></script>', raw):
        name = match[1]
        parts.append(raw[end:match.start()])
        if name == "酒局/席间.js":
            parts.append(script(runtime("酒局/缓存.js") + "\n" + runtime("酒局/在线.js") +
                                "\nwindow.SGNetwork=banquetNetwork(" + files + ");"))
        parts.append(script(inline[name] if name in inline else runtime(name)))
        end = match.end()
    parts.append(raw[end:])
    content = "".join(parts)
    # 固定宽度数值使标记本身也计入长度。只在真正完整的样式/脚本处插入标记。
    mark = "<script>SGPour.step('000')</script>"
    chunks = re.split(r"(?<=</style>)|(?<=</script>)", content)
    start = next(i for i, c in enumerate(chunks) if 'id="pourScene"' in c)
    stops = [i for i in range(start, len(chunks) - 2) if len(chunks[i]) > 1600 or i == start]
    total = len(content.encode()) + len(stops) * len(mark)
    used = 0
    for i, chunk in enumerate(chunks):
        used += len(chunk.encode())
        if i in stops:
            used += len(mark)
            chunks[i] += mark.replace("000", f"{min(99, used * 100 // total):03}")
    result = "".join(chunks)
    assert len(result.encode()) == total and "<script src=" not in result
    return result.replace("</body>", tail + "\n<!--duel-ready-->\n</body>").encode()


def install(stage, files, target):
    # 先写带内容指纹的素材，再换入口。清理仅匹配本构建器的旧指纹文件。
    for name in sorted(files, key=lambda p: p.name == "index.html"):
        dest = target / name
        dest.parent.mkdir(exist_ok=True, parents=True)
        if dest.is_file() and dest.read_bytes() == (stage / name).read_bytes():
            continue
        temp = stage.parent / "next"
        shutil.copyfile(stage / name, temp)
        temp.replace(dest)
    for sub in ("music", "lines", "art"):
        for old in (target / sub).iterdir():
            if (old.relative_to(target) not in files
                    and re.fullmatch(r"[a-zA-Z0-9]+\.[a-f0-9]{16}\.(mp3|webp)", old.name)):
                old.unlink()


def main():
    if not shutil.which("ffmpeg"):
        raise SystemExit("生成在线版需安装带 libmp3lame 的 FFmpeg。离线版可用 python3 scripts/build.py 生成。")
    OUT.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=OUT) as temp:
        tmp = Path(temp)
        stage = tmp / "site"
        stage.mkdir()
        page = html(*assets(stage, tmp))
        (stage / "index.html").write_bytes(page)
        (stage / "sw.js").write_text(source("酒局/sw.js"), encoding="utf-8")
        (stage / ".nojekyll").touch()
        files = sorted(p.relative_to(stage) for p in stage.rglob("*") if p.is_file())
        with zipfile.ZipFile(tmp / "site.zip", "w") as archive:
            for f in files:
                codec = zipfile.ZIP_DEFLATED if f.suffix == ".html" else zipfile.ZIP_STORED
                archive.write(stage / f, f, compress_type=codec)
        # 两份在线入口逐字节一致。独立部署包不重复携带约 19 MB 的离线单页。
        (stage / "offline.html").write_bytes(offline().encode("utf-8"))
        install(stage, files + [Path("offline.html")], PAGES)
        install(stage, files, SITE)
        (tmp / "site.zip").replace(ARCHIVE)
    start = page.split(b"<script>SGNetwork.line(", 1)[0]
    print(f"可玩段 gzip {len(gzip.compress(start, 6)):,} B，完整入口 gzip {len(gzip.compress(page, 6)):,} B")
    print(f"Pages 入口 docs/index.html，离线单页 docs/offline.html\n静态站点 {SITE}，共 {len(files)} 个文件\n{ARCHIVE}")


if __name__ == "__main__":
    main()
