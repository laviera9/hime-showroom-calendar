# ひめ配信（姫咲こはく SHOWROOM配信スケジュール）

https://laviera9.github.io/hime-showroom-calendar/ ― iPhone: Safariで開いて「共有 → ホーム画面に追加」。

- `index.html` / `hime_showroom.ics` / `manifest.webmanifest` / `sw.js` は `build_hime.py` が生成。
- 予定の元データ: `hime_events.json`（`tools/` にコピーあり。正本は box の `/workspace/hime_events.json`）。
- ビルド: `cd /workspace && python3 build_hime.py`（repo を `/workspace/hime-showroom-calendar` に置いた状態で実行）。
- 週間画像は `assets/week-*.jpg` を手動で差し替え、`build_hime.py` の `WEEK` を更新（自動生成ではない）。
- SHOWROOM は外部リンク（埋め込み再生不可）。サイトから通知は送らない。sw.js はネットワーク優先・オフライン時のみキャッシュ。

## オーナー専用「更新」ボタン（HIRAETH と同じワンタップ方式）
- 部品: `tools/owner_refresh/`（CSS / HTML / JS と、それを index.html に入れる `inject_owner_refresh.py`）。`build_hime.py`（`/workspace/build_hime.py` と `tools/build_hime.py`）は最後に inject を呼ぶので、作り直しても消えない（冪等）。
- 表示: ふだんは非表示。オーナー用 URL（`?owner=キー`、HIRAETH と同じキー）を一度開くと、SHA-256(キー) を埋め込んだハッシュと照合し、合えば localStorage `himeShowroomCalendar.owner` に残す。
- 動作: 「更新」→確認→この端末に保存した fine-grained トークン（このリポジトリの Issues: Read and write）で GitHub API に「更新リクエスト」issue を直接作成（押すだけで送信）。401/403/404・通信失敗・キャンセル時は従来の issue 作成画面へ。依頼後は `version.json` を15秒おき最大約6分見て、build が変われば再読み込み。
- `.github/workflows/refresh.yml`: laviera9 がタイトルに「更新」を含む issue を立てたときだけ webhook（リポジトリ secrets `REFRESH_WEBHOOK_URL` / `REFRESH_WEBHOOK_SECRET`）へ `source: hime-showroom-calendar-button` を POST し、issue にコメントして閉じる。
- 既存の「🔄 最新に更新」は誰でも使えるキャッシュ回避の再読み込み（HIRAETH の ↻ と同じ）。service worker（sw.js）は登録解除しない。
