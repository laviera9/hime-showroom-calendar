#!/usr/bin/env python3
"""ひめ配信ページに HIRAETH と同じオーナー専用「更新」ボタン（ワンタップで issue を API 送信）を入れる。
何度実行しても同じ結果（冪等）。予定データ・ics は触らない。
使い方: python3 inject_owner_refresh.py <hime-showroom-calendar ディレクトリ>
"""
import json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
SW_VERSION = "hime-v27"


def build_from_footer(s):
    m = re.search(r'最終更新(?::|</span>)?\s*(?:<span[^>]*>)?(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}) JST', s)
    if not m:
        raise SystemExit("footer の最終更新が見つかりません")
    return f"{m.group(1)}T{m.group(2)}:00+09:00"


def inject(repo):
    idx = os.path.join(repo, "index.html")
    s = open(idx, encoding="utf-8").read()
    css = open(os.path.join(HERE, "owner_refresh.css"), encoding="utf-8").read().strip("\n")
    tools = open(os.path.join(HERE, "owner_tools.html"), encoding="utf-8").read().strip("\n")
    js = open(os.path.join(HERE, "owner_refresh.js"), encoding="utf-8").read().strip("\n")

    # 1) CSS
    s = re.sub(r'\n?/\*OWNER-REFRESH-CSS\*/.*?/\*/OWNER-REFRESH-CSS\*/\n*', '', s, flags=re.S)
    assert s.count("</style>") == 1
    s = s.replace("</style>", "\n" + css + "\n</style>", 1)  # css は末尾改行なしで読む

    # 2) build メタ（footer の最終更新と同じ時刻）
    build = build_from_footer(s)
    meta = f'<meta name="build" content="{build}">'
    if re.search(r'<meta name="build" content="[^"]*">', s):
        s = re.sub(r'<meta name="build" content="[^"]*">', meta, s, count=1)
    else:
        vp = '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
        assert vp in s
        s = s.replace(vp, vp + "\n" + meta, 1)

    # 3) 既存の「🔄 最新に更新」ボタンを HIRAETH の ↻ と同じキャッシュ回避の再読み込みにする
    old_btn = '<button class="btn" style="width:100%;font-family:inherit" onclick="location.reload()">🔄 最新に更新</button>'
    new_btn = '<button type="button" class="btn cache-reload" id="cache-reload" style="width:100%;font-family:inherit" title="最新の表示に更新">🔄 最新に更新</button>'
    if old_btn in s:
        s = s.replace(old_btn, new_btn, 1)
    assert new_btn in s

    # 4) オーナー専用ボタン（プロフィールカードの直下、Next カードの前。HIRAETH と同じく上部に表示）
    s = re.sub(r'\n?<!--OWNER-TOOLS-->.*?<!--/OWNER-TOOLS-->', '', s, flags=re.S)
    anchor = '<section class="plaque"><h2>Next</h2>'
    assert s.count(anchor) == 1
    s = s.replace(anchor, tools + "\n" + anchor, 1)

    # 5) footer の最終更新に id
    if 'id="last-updated"' not in s:
        s, n = re.subn(r'<br>最終更新: (\d{4}-\d{2}-\d{2} \d{2}:\d{2}) JST</footer>',
                       r'<br><span id="last-updated" class="last-updated">最終更新: \1 JST</span></footer>', s, count=1)
        assert n == 1

    # 6) JS
    s = re.sub(r'\n?<!--OWNER-REFRESH-JS-->.*?<!--/OWNER-REFRESH-JS-->', '', s, flags=re.S)
    block = "<!--OWNER-REFRESH-JS-->\n<script>\n" + js + "\n</script>\n<!--/OWNER-REFRESH-JS-->\n"
    assert s.count("</body>") == 1
    s = s.replace("</body>", block + "</body>", 1)
    open(idx, "w", encoding="utf-8").write(s)

    # 7) version.json
    with open(os.path.join(repo, "version.json"), "w", encoding="utf-8") as f:
        json.dump({"build": build}, f, ensure_ascii=False)
        f.write("\n")

    # 8) service worker のキャッシュ名を上げる
    swp = os.path.join(repo, "sw.js")
    sw = open(swp, encoding="utf-8").read()
    sw2 = re.sub(r"const C='hime-v\d+';", f"const C='{SW_VERSION}';", sw, count=1)
    if sw2 != sw:
        open(swp, "w", encoding="utf-8").write(sw2)
    print("build", build)


if __name__ == "__main__":
    inject(sys.argv[1] if len(sys.argv) > 1 else "hime-showroom-calendar")
