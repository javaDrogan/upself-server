(function () {
  const key = "upself_api_token";
  const read = (storage, name) => {
    try { return window[storage].getItem(name) || ""; } catch { return ""; }
  };
  let token = read("localStorage", key);
  let adminKey = read("sessionStorage", "upself_admin_key").trim();
  const clean = value => {
    if (typeof value === "string") return value.replaceAll("<", "＜").replaceAll(">", "＞").replaceAll('"', "＂").replaceAll("'", "＇");
    if (Array.isArray(value)) return value.map(clean);
    if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([name, item]) =>
      [name, ["payloadJson", "cssBg", "imageUrl", "draft"].includes(name) ? item : clean(item)]));
    return value;
  };
  async function request(path, body, method = body === undefined ? "GET" : "POST", opts = {}) {
    api.lastError = "";
    if (location.protocol === "file:") return null;
    const isAdmin = path.startsWith("admin/");
    const headers = { Accept: "application/json" };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (token) headers["X-Upself-Token"] = token;
    if (adminKey && isAdmin) headers["X-Admin-Key"] = adminKey;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), opts.timeoutMs ?? (path.endsWith("generate") ? 30000 : 5000));
    try {
      const response = await fetch("/api/v1/" + path, { method, headers, body: JSON.stringify(body), signal: controller.signal, cache: "no-store" });
      if (!response.ok) {
        const error = await response.json().catch(() => null);
        api.lastError = error?.message || ("HTTP " + response.status);
        if (response.status === 401 && isAdmin) {
          api.setAdminKey("");
          api.summary = null;
          if (opts.promptOn401) {
            const entered = (prompt("管理员鉴权失败或未登录，请输入管理员密钥 (X-Admin-Key)：") || "").trim();
            if (entered) {
              api.setAdminKey(entered);
              return request(path, body, method, { ...opts, promptOn401: false });
            }
          }
        }
        return null;
      }
      return response.status === 204 ? true : clean(await response.json());
    } catch { return null; } finally { clearTimeout(timeout); }
  }
  function ensureAdminKey() {
    api.lastError = "";
    if (!adminKey) api.setAdminKey(prompt("请输入管理员密钥 (X-Admin-Key)："));
    return api.hasAdminKey();
  }
  const api = window.UPSELF_API = {
    online: false, feed: null, summary: null, lastError: "", request, clean,
    setToken(code) {
      token = code || "";
      try { localStorage.setItem(key, token); } catch {}
    },
    hasAdminKey() { return !!adminKey; },
    setAdminKey(val) {
      adminKey = (val || "").trim();
      try {
        if (adminKey) sessionStorage.setItem("upself_admin_key", adminKey);
        else sessionStorage.removeItem("upself_admin_key");
      } catch {}
    },
    async loadAdmin(ask = false) {
      this.lastError = "";
      if (ask) {
        const entered = prompt("请输入网关管理员密钥 (X-Admin-Key)：", adminKey);
        if (entered === null) return this.summary;
        this.setAdminKey(entered);
      }
      if (!adminKey) {
        this.summary = null;
        return null;
      }
      this.summary = await request("admin/tokens", undefined, "GET", { promptOn401: ask });
      return this.summary;
    },
    async issue(parts, tier, price, note) {
      if (!ensureAdminKey()) return null;
      const result = await request("admin/tokens/issue", { kind: parts[0], tier, price, note,
        durationLabel: parts[1], durationDays: parseInt(parts[1], 10) || 0 }, "POST", { promptOn401: true });
      if (result) await this.loadAdmin();
      return result;
    },
    async revoke(code) {
      if (!ensureAdminKey()) return null;
      const result = await request(`admin/tokens/${encodeURIComponent(code)}/revoke`, {}, "POST", { promptOn401: true });
      if (result) await this.loadAdmin();
      return result;
    },
    async redeem(code) {
      const result = await request("core/tokens/redeem", { code });
      if (result?.status === "active") this.setToken(result.code);
      return result;
    },
    saveMenu(menu, course) {
      const { id, group, icon, label, sourceLabel, desc } = menu;
      return request("core/custom-menus", { id, groupKey: group, icon, label, sourceLabel, description: desc,
        needMonthlyMedia: !!course?.needMonthlyMedia, payloadJson: JSON.stringify({ cards: menu.cards, items: menu.items, course }) });
    }
  };
  api.ready = (async () => {
    if (location.protocol === "file:") return false;
    api.feed = await request("feed/recommend");
    if (!Array.isArray(api.feed?.videos)) return false;
    api.online = true;
    if (adminKey) await api.loadAdmin(false);
    return true;
  })();
})();
