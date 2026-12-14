(function () {
  const key = "upself_api_token";
  const read = (storage, name) => {
    try { return window[storage].getItem(name) || ""; } catch { return ""; }
  };
  let token = read("localStorage", key);
  let adminKey = read("sessionStorage", "upself_admin_key");
  const clean = value => {
    if (typeof value === "string") return value.replaceAll("<", "＜").replaceAll(">", "＞").replaceAll('"', "＂").replaceAll("'", "＇");
    if (Array.isArray(value)) return value.map(clean);
    if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([name, item]) =>
      [name, ["payloadJson", "cssBg", "imageUrl", "draft"].includes(name) ? item : clean(item)]));
    return value;
  };
  async function request(path, body, method = body === undefined ? "GET" : "POST") {
    if (location.protocol === "file:") return null;
    const headers = { Accept: "application/json" };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (token) headers["X-Upself-Token"] = token;
    if (adminKey && path.startsWith("admin/")) headers["X-Admin-Key"] = adminKey;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), path.endsWith("generate") ? 30000 : 5000);
    try {
      const response = await fetch("/api/v1/" + path, { method, headers, body: JSON.stringify(body), signal: controller.signal, cache: "no-store" });
      if (!response.ok) return null;
      return response.status === 204 ? true : clean(await response.json());
    } catch { return null; } finally { clearTimeout(timeout); }
  }
  const api = window.UPSELF_API = {
    online: false, feed: null, summary: null, request, clean,
    setToken(code) {
      token = code || "";
      try { localStorage.setItem(key, token); } catch {}
    },
    async loadAdmin(ask = false) {
      if (ask) {
        adminKey = prompt("请输入网关管理员密钥（仅本次会话保存）") || "";
        try { sessionStorage.setItem("upself_admin_key", adminKey); } catch {}
      }
      this.summary = await request("admin/tokens");
      return this.summary;
    },
    async issue(parts, tier, price, note) {
      const result = await request("admin/tokens/issue", { kind: parts[0], tier, price, note,
        durationLabel: parts[1], durationDays: parseInt(parts[1], 10) || 0 });
      if (result) await this.loadAdmin();
      return result;
    },
    async revoke(code) {
      const result = await request(`admin/tokens/${encodeURIComponent(code)}/revoke`, {});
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
    await api.loadAdmin();
    return true;
  })();
})();
