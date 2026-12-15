(function () {
  var LOCAL_BUILD = (function () {
    var m = document.querySelector('meta[name="build"]');
    return m && m.getAttribute("content") || "";
  })();
  var OWNER_HASH = "7a2ce6ebcab68417eb723328ac24bff20e593d358ffe30a7958e41d0bcf6ee23";
  var OWNER_FLAG = "himeShowroomCalendar.owner";
  var LAST_BUILD_KEY = "himeShowroomCalendar.lastBuild";
  var PENDING_KEY = "himeShowroomCalendar.pendingToast";
  var TOKEN_KEY = "himeShowroomCalendar.ghToken";
  var API_ISSUES = "https://api.github.com/repos/laviera9/hime-showroom-calendar/issues";
  var POLL_MS = 15000;
  var POLL_MAX = 24;
  var ISSUE_URL = "https://github.com/laviera9/hime-showroom-calendar/issues/new?title=%E6%9B%B4%E6%96%B0%E3%83%AA%E3%82%AF%E3%82%A8%E3%82%B9%E3%83%88&labels=refresh&body=%E3%81%93%E3%81%AE%E3%81%BE%E3%81%BE%E3%80%8CSubmit%20new%20issue%E3%80%8D%E3%82%92%E6%8A%BC%E3%81%99%E3%81%A8%E3%80%81%E3%81%B2%E3%82%81%E6%9C%AC%E4%BA%BA%EF%BC%88%40KOHAKU_HIRAETH%EF%BC%89%E3%81%AE%E3%83%9D%E3%82%B9%E3%83%88%E3%82%92%E8%AA%AD%E3%81%BF%E7%9B%B4%E3%81%97%E3%81%A6%E3%81%B2%E3%82%81%E9%85%8D%E4%BF%A1%E3%82%AB%E3%83%AC%E3%83%B3%E3%83%80%E3%83%BC%E3%82%92%E6%9B%B4%E6%96%B0%E3%81%97%E3%81%BE%E3%81%99%E3%80%82";

  function formatUpdated(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    var parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Tokyo",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      weekday: "short",
      hour: "numeric",
      minute: "2-digit",
      hour12: false
    }).formatToParts(d);
    function val(t) {
      var p = parts.find(function (x) { return x.type === t; });
      return p ? p.value : "";
    }
    var map = { Sun: "日", Mon: "月", Tue: "火", Wed: "水", Thu: "木", Fri: "金", Sat: "土" };
    var w = map[val("weekday")] || val("weekday");
    var hour = val("hour");
    if (hour === "24") hour = "0";
    hour = String(Number(hour));
    return String(Number(val("month"))) + "/" + String(Number(val("day"))) + "(" + w + ") " + hour + ":" + val("minute");
  }
  function labelFor(iso) {
    var pretty = formatUpdated(iso);
    return pretty ? "最終更新 " + pretty : "";
  }

  var labelEl = document.getElementById("last-updated");
  var labelText = labelFor(LOCAL_BUILD);
  if (labelEl) {
    if (labelText) {
      var time = formatUpdated(LOCAL_BUILD);
      labelEl.textContent = "";
      labelEl.appendChild(document.createTextNode("最終更新 "));
      var t = document.createElement("span");
      t.className = "lu-time";
      t.textContent = time;
      labelEl.appendChild(t);
    } else {
      labelEl.hidden = true;
    }
  }

  if (!document.getElementById("update-toast")) {
    var toastEl0 = document.createElement("div");
    toastEl0.id = "update-toast";
    toastEl0.className = "update-toast";
    toastEl0.setAttribute("role", "status");
    toastEl0.setAttribute("aria-live", "polite");
    document.body.appendChild(toastEl0);
  }
  var toastEl = document.getElementById("update-toast");
  var toastTimer = 0;
  function showToast(msg, ms, then) {
    if (!toastEl) { if (then) then(); return; }
    if (toastTimer) clearTimeout(toastTimer);
    toastEl.textContent = msg;
    toastEl.classList.add("on");
    toastTimer = setTimeout(function () {
      toastEl.classList.remove("on");
      toastTimer = 0;
      if (then) then();
    }, ms || 3000);
  }

  var reloadBtn = document.getElementById("cache-reload");
  function spinReload(on) {
    if (!reloadBtn) return;
    if (on) reloadBtn.classList.add("spin");
    else reloadBtn.classList.remove("spin");
  }

  // ひめ配信の service worker（sw.js・ネットワーク優先）はそのまま使う。登録解除はしない。

  function bustUrl(kind) {
    var u = new URL(location.href);
    u.searchParams.delete("owner");
    u.searchParams.set("v", String(Date.now()));
    u.searchParams.set("toast", kind === "bot" ? "bot" : "1");
    return u.pathname + u.search + u.hash;
  }
  function reloadBust(kind) {
    try { sessionStorage.setItem(PENDING_KEY, kind === "bot" ? "bot" : "1"); } catch (e) {}
    spinReload(true);
    location.replace(bustUrl(kind));
  }

  var checking = false;
  function checkFresh() {
    if (checking || !LOCAL_BUILD) return;
    checking = true;
    fetch("version.json?v=" + Date.now(), { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (data && data.build && data.build !== LOCAL_BUILD) reloadBust("auto");
      })
      .catch(function () {})
      .then(function () { checking = false; });
  }
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible") checkFresh();
  });
  window.addEventListener("pageshow", function () { checkFresh(); });
  checkFresh();

  if (reloadBtn) {
    reloadBtn.addEventListener("click", function () { reloadBust("manual"); });
  }

  function readLastBuild() {
    try { return localStorage.getItem(LAST_BUILD_KEY) || ""; } catch (e) { return ""; }
  }
  function writeLastBuild(v) {
    try { localStorage.setItem(LAST_BUILD_KEY, v || ""); } catch (e) {}
  }

  function pendingKind() {
    var params = new URLSearchParams(location.search);
    var fromUrl = params.get("toast");
    var fromSess = "";
    try { fromSess = sessionStorage.getItem(PENDING_KEY) || ""; } catch (e) {}
    if (fromUrl || fromSess) {
      if (params.has("toast")) {
        params.delete("toast");
        var q = params.toString();
        history.replaceState(null, "", location.pathname + (q ? "?" + q : "") + location.hash);
      }
      try { sessionStorage.removeItem(PENDING_KEY); } catch (e) {}
    }
    return fromUrl || fromSess || "";
  }

  function freshnessToast() {
    var prev = readLastBuild();
    var lab = labelFor(LOCAL_BUILD);
    var changed = !!(LOCAL_BUILD && prev && prev !== LOCAL_BUILD);
    var msg = changed
      ? "最新の内容に更新しました（" + lab + "）"
      : "すでに最新です（" + lab + "）";
    if (LOCAL_BUILD) writeLastBuild(LOCAL_BUILD);
    showToast(msg, 3000);
  }

  var kind = pendingKind();
  if (kind) {
    spinReload(true);
    setTimeout(function () { spinReload(false); }, 800);
    if (kind === "bot") {
      showToast("Botに再確認を依頼します。GitHubで送信すると数分後に反映され、最終更新の時刻が変わります", 3000, freshnessToast);
    } else {
      freshnessToast();
    }
  } else if (LOCAL_BUILD) {
    writeLastBuild(LOCAL_BUILD);
  }

  function sha256hex(str) {
    return crypto.subtle.digest("SHA-256", new TextEncoder().encode(str)).then(function (buf) {
      return Array.from(new Uint8Array(buf)).map(function (b) {
        return b.toString(16).padStart(2, "0");
      }).join("");
    });
  }
  function showOwner(on) {
    var box = document.getElementById("owner-tools");
    if (!box) return;
    if (on) box.classList.add("on");
    else box.classList.remove("on");
  }
  function stripOwnerParam() {
    var u = new URL(location.href);
    if (!u.searchParams.has("owner")) return;
    u.searchParams.delete("owner");
    var q = u.searchParams.toString();
    history.replaceState(null, "", u.pathname + (q ? "?" + q : "") + u.hash);
  }
  function activateOwner() {
    try { localStorage.setItem(OWNER_FLAG, "1"); } catch (e) {}
    showOwner(true);
  }
  // HIRAETH カレンダー（同じ laviera9.github.io）でオーナー登録済みの端末は、ひめ側でもオーナーとして扱う。
  // 「この端末のオーナー設定を解除」を押した場合は "0" を保存し、HIRAETH 側の登録があっても表示しない。
  var HIRAETH_OWNER_FLAG = "hiraethCalendar.owner";
  var HIRAETH_TOKEN_KEY = "hiraethCalendar.ghToken";
  try {
    var own = localStorage.getItem(OWNER_FLAG);
    if (own === "1") {
      showOwner(true);
    } else if (own !== "0" && localStorage.getItem(HIRAETH_OWNER_FLAG) === "1") {
      activateOwner();
    }
  } catch (e) {}

  var ownerParam = new URLSearchParams(location.search).get("owner");
  if (ownerParam && window.crypto && crypto.subtle) {
    sha256hex(ownerParam).then(function (hex) {
      if (hex === OWNER_HASH) activateOwner();
      stripOwnerParam();
    }).catch(function () { stripOwnerParam(); });
  } else if (ownerParam) {
    stripOwnerParam();
  }

  function readToken() {
    try {
      var t = localStorage.getItem(TOKEN_KEY) || "";
      if (!t) {
        // ひめ用トークンが無ければ HIRAETH 用トークンを流用（両方のリポジトリに権限がある場合）。
        // 権限が無ければ API が 401/403/404 を返し、従来の issue 画面に切り替わる。
        t = localStorage.getItem(HIRAETH_TOKEN_KEY) || "";
        if (t) localStorage.setItem(TOKEN_KEY, t);
      }
      return t;
    } catch (e) { return ""; }
  }
  function writeToken(v) {
    try { localStorage.setItem(TOKEN_KEY, v); } catch (e) {}
  }
  function clearToken() {
    try { localStorage.removeItem(TOKEN_KEY); } catch (e) {}
  }

  // 従来フロー: GitHub の issue 作成画面を開く（Submit を押す必要あり）
  function legacyFlow(msg) {
    var w = null;
    try { w = window.open(ISSUE_URL, "_blank", "noopener"); } catch (e) {}
    showToast(msg || "Botに再確認を依頼します。GitHubで送信すると数分後に反映され、最終更新の時刻が変わります", 3000);
    if (!w) { setTimeout(function () { location.href = ISSUE_URL; }, 1200); return; }
    spinReload(true);
    setTimeout(function () { reloadBust("manual"); }, 2800);
  }

  // 依頼後: version.json を15秒おきに最大約6分見て、最終更新が変わったら再読み込み（freshnessToast が知らせる）
  var polling = false;
  function pollForUpdate() {
    if (polling || !LOCAL_BUILD) return;
    polling = true;
    var n = 0;
    (function tick() {
      n++;
      fetch("version.json?v=" + Date.now(), { cache: "no-store" })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (data) {
          if (data && data.build && data.build !== LOCAL_BUILD) { polling = false; reloadBust("manual"); return; }
          if (n >= POLL_MAX) { polling = false; spinReload(false); return; }
          setTimeout(tick, POLL_MS);
        })
        .catch(function () {
          if (n >= POLL_MAX) { polling = false; spinReload(false); return; }
          setTimeout(tick, POLL_MS);
        });
    })();
  }

  function askToken() {
    var t = prompt(
      "初回のみ設定します。\n" +
      "https://github.com/settings/personal-access-tokens/new で、hime-showroom-calendar リポジトリのみ（または HIRAETH と両方）・Issues の Read and write のみの fine-grained トークンを作成し、ここに貼り付けてください。\n" +
      "（この端末のブラウザにだけ保存されます。キャンセルすると従来のGitHub画面で送信します）"
    );
    t = (t || "").trim();
    return t;
  }

  function requestRefresh(token) {
    var failed = false;
    spinReload(true);
    fetch(API_ISSUES, {
      method: "POST",
      headers: {
        "Accept": "application/vnd.github+json",
        "Authorization": "Bearer " + token,
        "X-GitHub-Api-Version": "2022-11-28",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        title: "更新リクエスト",
        body: "ひめ配信カレンダーの更新ボタンから自動送信しました。ひめ本人（@KOHAKU_HIRAETH）のポストを読み直してひめ配信カレンダーを更新します。"
      })
    }).then(function (r) {
      if (r.status === 201) {
        showToast("更新を依頼しました。数分で反映されます", 4000);
        pollForUpdate();
        return;
      }
      failed = true;
      if (r.status === 401 || r.status === 403 || r.status === 404) clearToken();
      spinReload(false);
      legacyFlow("トークンが無効です。GitHubの画面で送信してください（次回に再設定できます）");
    }).catch(function () {
      if (failed) return;
      spinReload(false);
      legacyFlow("通信に失敗しました。GitHubの画面で送信してください");
    });
  }

  var botBtn = document.getElementById("bot-refresh");
  if (botBtn) {
    botBtn.addEventListener("click", function () {
      if (!confirm("Botにひめ本人（@KOHAKU_HIRAETH）のポストを読み直してもらいますか？ボタンを押すだけで依頼が送られます")) return;
      var token = readToken();
      if (!token) {
        token = askToken();
        if (!token) { legacyFlow(); return; }
        writeToken(token);
      }
      requestRefresh(token);
    });
  }
  var clearLink = document.getElementById("owner-clear");
  if (clearLink) {
    clearLink.addEventListener("click", function (e) {
      e.preventDefault();
      try { localStorage.setItem(OWNER_FLAG, "0"); } catch (err) {}
      clearToken();
      showOwner(false);
    });
  }
})();
