// UPSELF (独自成长) — 核心交互状态机（含：深黑/白天双换肤、会员自定义背景图、管理员临时/长期令牌订阅系统、PRO三大分组自定义菜单扩展）
(function () {
  const DATA = window.RP_DATA;
  const api = window.UPSELF_API;
  const today = () => Math.min(30, new Date().getDate());
  const timers = {};
  function scheduleSave(path) {
    if (!api.online) return;
    clearTimeout(timers[path]);
    timers[path] = setTimeout(async () => {
      const profile = path === "profile";
      const saved = await api.request(`core/${path}`, profile ? { ...state.body, theme: state.theme } : state.wallpaper, profile ? "PUT" : "POST");
      if (!saved) showToast("服务器未保存更改，当前页面已保留");
    }, 300);
  }

  function applyCourse(course) {
    const module = DATA.longTermModules[course.moduleKey];
    if (!module) return;
    state.checkInDaysByModule[course.moduleKey] = course.checkInDays;
    module.sampleNotes = course.notes.filter(entry => entry.note).map(entry => `Day ${entry.dayNum}：${entry.note}`);
    if (course.publishedUrl) state.mediaPublishedLinks[course.moduleKey] = course.publishedUrl;
    if (course.microLesson && course.courseTitle !== `${course.moduleName} · 30 天`) {
      module.courseTitle = course.courseTitle;
      module.defaultLang = course.lang;
      module.stages = course.stages;
      if (module.todayMicroLesson) Object.assign(module.todayMicroLesson, course.microLesson);
    }
  }

  async function restoreMembership(force = false) {
    const membership = await api.request("core/membership");
    if (!membership || (!force && membership.code === state.membership.tokenCode && membership.tier === state.membership.tier)) return;
    state.membership = { ...membership, tokenCode: membership.code };
    api.setToken(membership.code);
    if (!isVipOrPro()) state.wallpaper.enabled = false;
    for (const menu of state.customMenus) delete DATA.longTermModules[menu.id];
    if (state.customMenus.some(menu => menu.id === state.activeChannel)) state.activeChannel = "recommend";
    state.customMenus = [];
    const [profile, menus, courses] = await Promise.all([api.request("core/profile"), isPro() ? api.request("core/custom-menus") : [], api.request("core/courses")]);
    if (profile) {
      for (const field of Object.keys(DATA.defaultBodyProfile)) state.body[field] = profile[field];
      state.theme = profile.theme || "dark";
      if (profile.wallpaper) state.wallpaper = profile.wallpaper;
      window.UpselfAvatar3D.updateConfig(state.body, null);
    }
    for (const menu of menus || []) {
      let payload = {};
      try { payload = api.clean(JSON.parse(menu.payloadJson || "{}")) || {}; } catch {}
      state.customMenus.push({ ...menu, group: menu.groupKey, isCustom: true, desc: menu.description,
        badge: menu.needMonthlyMedia ? "月更" : "PRO", badgeCls: "pro-tag", cards: payload.cards || [], items: payload.items || [] });
      if (menu.groupKey === "long") DATA.longTermModules[menu.id] = payload.course || {
        id: menu.id, name: menu.label, num: 11, needMonthlyMedia: menu.needMonthlyMedia, langOptions: ["中文"],
        defaultLang: "中文", creatorId: "c7", stages: [], courseTitle: menu.label, sampleNotes: [],
        todayMicroLesson: { day: today(), title: menu.label, duration: "15 分钟", keyPoints: [menu.description || menu.label] }
      };
    }
    if (courses) { state.mediaPublishedLinks = {}; courses.forEach(applyCourse); }
    renderAll();
  }

  async function connect() {
    if (location.protocol !== "file:") {
      refreshAutoWeather();
      setInterval(refreshAutoWeather, 30 * 60 * 1000);
    }
    if (!(await api.ready)) return;
    DATA.adminTokens = api.summary?.tokens || [];
    const garments = await api.request("core/wardrobe");
    if (garments) DATA.wardrobe.unshift(...garments.map(item => ({ ...item, colorName: item.color })));
    for (const creator of api.feed.subscribedCreators) {
      if (!DATA.creators.some(item => item.id === creator.id)) {
        DATA.creators.push(creator);
        const feed = await api.request(`feed/recommend?creatorId=${encodeURIComponent(creator.id)}`);
        DATA.creatorVideosMap[creator.id] = feed?.videos || [];
      }
    }
    await restoreMembership(true);
    setInterval(() => { if (state.membership.tokenCode) restoreMembership(); }, 15000);
  }
  const TOKEN_STORAGE_KEY = "upself_shared_tokens_v2";

  function syncLoadTokens() {
    if (api.online) return;
    try {
      const raw = localStorage.getItem(TOKEN_STORAGE_KEY);
      if (raw) {
        DATA.adminTokens = JSON.parse(raw);
        return;
      }
    } catch (e) {}
    try {
      localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(DATA.adminTokens));
    } catch (e) {}
  }

  function syncSaveTokens() {
    try {
      localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(DATA.adminTokens));
    } catch (e) {}
  }

  syncLoadTokens();

  const state = {
    theme: "dark", // dark | light
    activeChannel: "recommend",
    weatherId: "auto_live",
    liveWeather: null,
    autoCityWeather: null,
    searchQuery: "",
    feedIndex: 0,
    slideDir: "down",
    drawerOpen: true,

    // 用户订阅会员与令牌鉴权状态
    membership: {
      tier: "FREE", // FREE | VIP | PRO
      tokenCode: null,
      kind: "免费基础版",
      durationLabel: "未订阅"
    },

    // 会员自定义背景图状态
    wallpaper: {
      enabled: false,
      mode: "none", // none | preset | upload
      cssBg: "",
      imageUrl: "",
      opacity: 0.55
    },

    // PRO 用户自定义新增菜单列表（按 short:碎片化 / long:长期 / asset:个人资产 分组）
    customMenus: [],

    // 身体数字档案（支持性别 男 / 女 一键切换及三维自定义）
    body: Object.assign({}, DATA.defaultBodyProfile),

    // 各频道筛选器
    recommendDomainFilter: "全部分类",
    recommendCreatorId: "ALL", // ALL (当前分类最新5条) | 具体订阅博主 id (该博主最近5条)
    videoPlaying: true,
    videoProgress: 28,
    videoSpeed: 1.0,
    videoActiveHighlightIdx: 0,
    videoTickTimer: null,
    outfitStyleFilter: "全部",
    outfitBrandFilter: "全部",
    skincareTierFilter: "全部",
    fitnessStyleFilter: "力量塑形",
    emotionDim: "人情世故",

    activeSwatchIdx: 0,
    customGarmentOverride: null,

    likedIds: {},
    savedIds: {},
    checkedIds: {},
    streakDays: 14,

    timerRemaining: 0,
    timerInterval: null,
    completedSets: 0,

    checkInDaysByModule: {
      lang: [1, 2, 3, 5, 6, 7, 8, 10, 11, 12, 13, 14],
      cognition: [1, 2, 4, 5, 7, 9, 11, 13, 14],
      sidehustle: [2, 3, 4, 6, 8, 9, 10, 12, 13, 14],
      workskill: [1, 3, 5, 6, 8, 10, 12, 14],
      hobby: [2, 5, 7, 11, 12],
      emotion: [1, 4, 6, 9, 11, 14]
    },
    mediaDraftFormat: "xhs",
    mediaSelectedModule: "cognition",
    mediaPublishedLinks: {
      workskill: "https://juejin.cn/post/upself-java-go-arch-month1"
    }
  };

  function showToast(msg) {
    const wrap = document.getElementById("toastContainer");
    if (!wrap) return;
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transition = "opacity 0.25s";
      setTimeout(() => el.remove(), 260);
    }, 2600);
  }

  function isVipOrPro() {
    return state.membership.tier === "VIP" || state.membership.tier === "PRO";
  }

  function isPro() {
    return state.membership.tier === "PRO";
  }

  function calcMetabolism() {
    const b = state.body;
    const genderOffset = b.gender === "女" ? -161 : 5;
    const bmr = Math.round(10 * b.weight + 6.25 * b.height - 5 * b.age + genderOffset);
    const tdee = Math.round(bmr * 1.46);
    const bmi = (b.weight / Math.pow(b.height / 100, 2)).toFixed(1);
    return { bmr, tdee, bmi };
  }

  function getCreator(id) {
    return DATA.creators.find(c => c.id === id) || DATA.creators[0];
  }

  const WEATHER_CACHE_KEY = "upself_weather_cache_v1";
  let weatherRequest = 0;
  let weatherLoading = false;
  let weatherFetchFailed = false;

  function restoreWeatherCache() {
    try {
      const cached = JSON.parse(localStorage.getItem(WEATHER_CACHE_KEY));
      if (!cached || typeof cached.weatherId !== "string") return;
      const { weatherId } = cached;
      if (weatherId !== "auto_live" && !weatherId.startsWith("city:") && !Object.hasOwn(DATA.weatherPresets, weatherId)) return;
      state.weatherId = weatherId;
      const autoWeather = cached.autoCityWeather || (weatherId === "auto_live" ? cached.liveWeather : null);
      state.autoCityWeather = autoWeather ? api.clean(autoWeather) : null;
      state.liveWeather = weatherId === "auto_live" ? state.autoCityWeather :
        cached.liveWeather?.id === weatherId ? api.clean(cached.liveWeather) : null;
    } catch {}
  }

  function saveWeatherCache() {
    const { weatherId, liveWeather, autoCityWeather } = state;
    try {
      localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify({ weatherId, liveWeather, autoCityWeather }));
    } catch {}
  }

  function getWeather() {
    if ((state.weatherId === "auto_live" || state.weatherId.startsWith("city:")) && state.liveWeather) return state.liveWeather;
    return DATA.weatherPresets[state.weatherId] || DATA.weatherPresets.shanghai_winter;
  }

  async function fetchLiveWeather(params) {
    const weather = await api.request("weather?" + params, undefined, "GET", { timeoutMs: 15000 });
    return weather?.city && Number.isInteger(weather.temp) ? weather : null;
  }

  function getBrowserCoordinates() {
    return new Promise(resolve => {
      if (!navigator.geolocation) return resolve(null);
      const timeout = setTimeout(() => resolve(null), 2500);
      const finish = coords => {
        clearTimeout(timeout);
        resolve(coords);
      };
      try {
        navigator.geolocation.getCurrentPosition(
          position => finish(position.coords), () => finish(null), { timeout: 2500, maximumAge: 60000 }
        );
      } catch {
        finish(null);
      }
    });
  }

  async function refreshAutoWeather(manual = false) {
    if (manual) {
      state.weatherId = "auto_live";
      state.liveWeather = state.autoCityWeather;
      state.feedIndex = 0;
      state.customGarmentOverride = null;
      saveWeatherCache();
    } else if (weatherLoading) {
      return;
    }
    const { weatherId } = state;
    const auto = weatherId === "auto_live";
    if (!auto && !weatherId.startsWith("city:")) return;

    const request = ++weatherRequest;
    weatherLoading = true;
    weatherFetchFailed = false;
    renderTopbar();

    let live = null;
    if (manual && location.protocol !== "file:") {
      const coords = await getBrowserCoordinates();
      if (request !== weatherRequest) return;
      if (coords) live = await fetchLiveWeather(`lat=${coords.latitude}&lon=${coords.longitude}&refresh=1`);
    }
    if (request !== weatherRequest) return;
    if (!live) {
      const city = auto ? "auto" : encodeURIComponent(weatherId.slice(5));
      live = await fetchLiveWeather(`city=${city}${manual ? "&refresh=1" : ""}`);
    }
    if (request !== weatherRequest) return;

    weatherLoading = false;
    weatherFetchFailed = !live;
    if (live) {
      if (getWeather().season !== live.season && ["outfit", "skincare"].includes(state.activeChannel)) {
        state.feedIndex = 0;
        state.customGarmentOverride = null;
      }
      if (auto) state.autoCityWeather = live;
      else state.weatherId = "city:" + live.city;
      state.liveWeather = live;
      saveWeatherCache();
    }
    renderAll();
    if (manual) {
      if (live?.source === "seasonal") showToast(`📍 ${live.city}暂用季节估算气象`);
      else if (live) showToast(`📍 已更新实时气象：【${live.city} · ${live.season} ${live.temp}°C ${live.condition}】`);
      else showToast("暂时无法刷新天气");
    }
    return live;
  }

  // 应用深黑 / 白天主题与会员自定义背景图
  function applyThemeAndWallpaperDOM() {
    document.documentElement.setAttribute("data-theme", state.theme);
    const themeBtn = document.getElementById("themeToggleBtn");
    if (themeBtn) {
      themeBtn.innerHTML = state.theme === "dark" ? "☀️ 白天模式" : "🌙 深黑模式";
    }

    const wpLayer = document.getElementById("customWallpaperLayer");
    if (!wpLayer) return;

    if (state.wallpaper.enabled && isVipOrPro()) {
      document.body.classList.add("has-wallpaper");
      wpLayer.classList.add("active");
      wpLayer.style.opacity = String(state.wallpaper.opacity);
      if (state.wallpaper.mode === "upload" && state.wallpaper.imageUrl) {
        wpLayer.style.backgroundImage = `url("${state.wallpaper.imageUrl}")`;
      } else if (state.wallpaper.mode === "preset" && state.wallpaper.cssBg) {
        wpLayer.style.backgroundImage = state.wallpaper.cssBg;
      }
    } else {
      document.body.classList.remove("has-wallpaper");
      wpLayer.classList.remove("active");
      wpLayer.style.opacity = "0";
      wpLayer.style.backgroundImage = "none";
    }
  }

  // 动态渲染左侧导航树（支持 PRO 用户在三大分组下动态添加自定义菜单）
  function renderSidebar() {
    const navContainer = document.getElementById("sidebarNavScroll");
    if (!navContainer) return;

    const shortMenus = [
      { id: "recommend", icon: "🔥", label: "综合推荐流", badge: "实时", badgeCls: "hot" },
      { id: "outfit", icon: "👔", label: "1. 穿搭 (3D试穿)", badge: "3D", badgeCls: "hot" },
      { id: "skincare", icon: "🧴", label: "2. 护肤 (早/晚双单)", badge: "AM/PM", badgeCls: "" },
      { id: "fitness", icon: "🏋️", label: "3. 健身 (季节跟练)", badge: "", badgeCls: "" },
      { id: "diet", icon: "🥩", label: "4. 饮食 (训食联动)", badge: "", badgeCls: "" }
    ].concat(state.customMenus.filter(m => m.group === "short"));

    const longMenus = [
      { id: "lang", icon: "🌍", label: "5. 学外语", badge: "", badgeCls: "" },
      { id: "cognition", icon: "🧠", label: "6. 提高认知", badge: "月更", badgeCls: "media" },
      { id: "sidehustle", icon: "💰", label: "7. 副业实战", badge: "月更", badgeCls: "media" },
      { id: "workskill", icon: "💻", label: "8. 工作技能", badge: "月更", badgeCls: "media" },
      { id: "hobby", icon: "📷", label: "9. 兴趣审美", badge: "月更", badgeCls: "media" },
      { id: "emotion", icon: "🤝", label: "10. 情感与人情世故", badge: "四维", badgeCls: "" }
    ].concat(state.customMenus.filter(m => m.group === "long"));

    const assetMenus = [
      { id: "wardrobe", icon: "🧥", label: "我的数字衣橱", badge: "OOTD", badgeCls: "hot" },
      { id: "mediahub", icon: "📝", label: "月度自媒体工作台", badge: "闭环", badgeCls: "media" }
    ].concat(state.customMenus.filter(m => m.group === "asset"));

    function renderGroup(title, groupKey, items) {
      return `
        <div class="nav-group-header">
          <span class="nav-group-title">${title}</span>
          <button class="nav-add-pro-btn" title="PRO用户专属：自定义新增菜单" onclick="UPSELF.requestAddCustomMenu('${groupKey}')">
            + 自定义 <span style="opacity:0.85;">PRO</span>
          </button>
        </div>
        ${items.map(item => `
          <div class="nav-item ${state.activeChannel === item.id ? "active" : ""}" onclick="UPSELF.switchChannel('${item.id}')">
            <div class="nav-left">
              <span class="nav-icon">${item.icon}</span>
              <span>${item.label}</span>
            </div>
            <div style="display:flex;align-items:center;gap:4px;">
              ${item.badge ? `<span class="nav-badge ${item.badgeCls || ""}">${item.badge}</span>` : ""}
              ${item.isCustom ? `<span title="删除自定义频道" style="font-size:12px;opacity:0.65;padding:0 3px;" onclick="event.stopPropagation();UPSELF.deleteCustomMenu('${item.id}')">✕</span>` : ""}
            </div>
          </div>
        `).join("")}
      `;
    }

    navContainer.innerHTML =
      renderGroup("⚡ 碎片化提升流", "short", shortMenus) +
      renderGroup("🎯 长期主义打卡室", "long", longMenus) +
      renderGroup("🗂️ 个人数字资产与输出", "asset", assetMenus);

    const adminBtn = document.getElementById("adminNavBtn");
    if (adminBtn) {
      adminBtn.classList.toggle("active", state.activeChannel === "admin");
    }
  }

  function renderTopbar() {
    const select = document.getElementById("weatherSelect");
    const a = state.autoCityWeather;
    const autoOption = document.getElementById("autoWeatherOption");
    autoOption.textContent = a ? `${a.city} · ${a.season} ${a.temp}°C (${a.condition}·${a.source === "seasonal" ? "季节估算" : "自动"})` :
      location.protocol === "file:" ? "离线模式 · 默认冬季 6°C" :
      state.weatherId === "auto_live" && weatherFetchFailed ? "自动定位 · 天气暂不可用" : "自动定位中 · 实时天气...";
    for (const option of Array.from(select.options)) {
      if (!option.value.startsWith("city:") || option.value === state.weatherId) continue;
      if (option.dataset.customCity) option.remove();
      else option.textContent = `${option.value.slice(5)} · 实时天气`;
    }
    if (state.weatherId.startsWith("city:")) {
      const city = state.weatherId.slice(5);
      let option = Array.from(select.options).find(item => item.value === state.weatherId);
      if (!option) {
        option = document.createElement("option");
        option.value = state.weatherId;
        option.dataset.customCity = "true";
        select.insertBefore(option, select.querySelector('option[value="custom_city"]'));
      }
      const w = state.liveWeather;
      option.textContent = w?.city === city ?
        `${city} · ${w.season} ${w.temp}°C (${w.condition}${w.source === "seasonal" ? "·季节估算" : ""})` :
        `${city} · ${weatherFetchFailed ? "天气暂不可用" : "获取天气中..."}`;
    }
    select.value = state.weatherId;

    const meta = calcMetabolism();
    const b = state.body;
    document.getElementById("bodySummaryText").textContent =
      `${b.gender} · ${b.height}cm · ${b.weight}kg · TDEE ${meta.tdee}kcal`;
    document.getElementById("streakCountText").textContent = `🔥 连续 ${state.streakDays} 天`;

    // 统计需要月度自媒体输出的总模块数（默认4个 + PRO新增勾选了月更的长期模块）
    const totalMediaMods = Object.values(DATA.longTermModules).filter(m => m.needMonthlyMedia).length;
    const doneMediaCount = Object.keys(state.mediaPublishedLinks).length;
    document.getElementById("mediaCountdownText").textContent =
      `📝 月更闭环 ${doneMediaCount}/${totalMediaMods}`;

    // 会员令牌状态胶囊
    const tierEl = document.getElementById("memberTierCapsule");
    if (tierEl) {
      tierEl.className = "capsule " + (
        state.membership.tier === "PRO" ? "tier-pill-pro" :
        state.membership.tier === "VIP" ? "tier-pill-vip" : "tier-pill-free"
      );
      if (state.membership.tier === "PRO") {
        tierEl.innerHTML = `👑 PRO会员 (${state.membership.durationLabel})`;
      } else if (state.membership.tier === "VIP") {
        tierEl.innerHTML = `💎 VIP会员 (${state.membership.durationLabel})`;
      } else {
        tierEl.innerHTML = `🔑 免费版 · 输入订阅令牌`;
      }
    }
  }

  function getFeedCards() {
    const w = getWeather();
    const q = state.searchQuery.trim().toLowerCase();
    const trustedCreatorIds = new Set(DATA.creators.filter(c => c.trusted).map(c => c.id));

    let list = [];
    const ch = state.activeChannel;

    // 检查是否是 PRO 自定义碎片化频道
    const customShort = state.customMenus.find(m => m.id === ch && m.group === "short");
    if (customShort) {
      list = customShort.cards || [];
      if (q) list = list.filter(item => JSON.stringify(item).toLowerCase().includes(q));
      return list;
    }

    if (ch === "recommend") {
      // 综合推荐流：按分类筛选已订阅博主，展示最近 5 个视频！
      const subscribed = DATA.creators.filter(c => {
        if (!c.trusted) return false;
        if (state.recommendDomainFilter !== "全部分类" && c.domain !== state.recommendDomainFilter) return false;
        return true;
      });

      let rawVideos = [];
      if (state.recommendCreatorId !== "ALL") {
        const targetCreator = subscribed.find(c => c.id === state.recommendCreatorId);
        if (targetCreator) {
          const vids = (DATA.creatorVideosMap[targetCreator.id] || []).slice(0, 5);
          rawVideos = vids.map((v, idx) => Object.assign({}, v, {
            id: v.vid,
            channel: "creator_video",
            creatorId: targetCreator.id,
            seqNum: idx + 1,
            likes: 1200 + (5 - idx) * 340
          }));
        }
      }

      if (rawVideos.length === 0) {
        // 汇总当前分类所有已订阅博主的视频，按最新发布时间排序取最近 5 个视频
        let merged = [];
        subscribed.forEach(c => {
          const vids = DATA.creatorVideosMap[c.id] || [];
          vids.forEach(v => {
            merged.push(Object.assign({}, v, {
              id: v.vid,
              channel: "creator_video",
              creatorId: c.id,
              likes: 1580
            }));
          });
        });
        merged.sort((a, b) => (a.sortMin || 999) - (b.sortMin || 999));
        rawVideos = merged.slice(0, 5).map((v, idx) => Object.assign({}, v, { seqNum: idx + 1 }));
      }

      if (q) {
        rawVideos = rawVideos.filter(item => JSON.stringify(item).toLowerCase().includes(q));
      }
      return rawVideos;
    } else if (ch === "outfit") {
      list = DATA.outfitCards.filter(c => {
        if (state.outfitStyleFilter !== "全部" && c.style !== state.outfitStyleFilter) return false;
        if (state.outfitBrandFilter !== "全部" && !c.brand.includes(state.outfitBrandFilter)) return false;
        return true;
      });
      list.sort((a, b) => (a.season === w.season ? -1 : b.season === w.season ? 1 : 0));
    } else if (ch === "skincare") {
      list = DATA.skincareRoutines.filter(c => {
        if (state.skincareTierFilter !== "全部" && c.tier !== state.skincareTierFilter) return false;
        return true;
      });
      list.sort((a, b) => (a.season === w.season ? -1 : b.season === w.season ? 1 : 0));
    } else if (ch === "fitness") {
      list = DATA.fitnessCards.filter(c => state.fitnessStyleFilter === "全部" || c.fitStyle === state.fitnessStyleFilter || c.season === "四季通用");
    } else if (ch === "diet") {
      list = DATA.dietCards.slice().sort((a, b) => (a.fitStyle === state.fitnessStyleFilter ? -1 : 1));
    } else if (DATA.longTermModules[ch]) {
      const m = DATA.longTermModules[ch];
      list = [{
        id: "lt_" + m.id,
        channel: "longterm",
        moduleKey: m.id,
        title: m.todayMicroLesson ? m.todayMicroLesson.title : m.dimLessons[state.emotionDim].title,
        creatorId: m.creatorId,
        likes: 2280,
        moduleRef: m
      }];
    }

    const trustedFiltered = list.filter(item => !item.creatorId || trustedCreatorIds.has(item.creatorId));
    if (trustedFiltered.length > 0) list = trustedFiltered;

    if (q) {
      list = list.filter(item => JSON.stringify(item).toLowerCase().includes(q));
    }

    return list;
  }

  function renderFilterBar() {
    const bar = document.getElementById("filterBar");
    const strip = document.getElementById("creatorStoryStrip");
    const ch = state.activeChannel;
    const w = getWeather();

    const isCustomAsset = state.customMenus.some(m => m.id === ch && m.group === "asset");
    if (ch === "wardrobe" || ch === "mediahub" || ch === "admin" || isCustomAsset) {
      bar.style.display = "none";
      if (strip) strip.style.display = "none";
      return;
    }
    bar.style.display = "flex";

    if (ch === "recommend" && strip) {
      strip.style.display = "flex";
      const subCreators = DATA.creators.filter(c =>
        c.trusted && (state.recommendDomainFilter === "全部分类" || c.domain === state.recommendDomainFilter)
      );

      strip.innerHTML = `
        <div class="creator-story-item ${state.recommendCreatorId === "ALL" ? "active" : ""}" onclick="UPSELF.selectRecommendCreator('ALL')">
          <div class="story-avatar-ring"><div class="story-avatar-inner">⚡</div></div>
          <div>
            <div style="font-size:12px;font-weight:800;color:var(--text-primary);">
              ${state.recommendDomainFilter === "全部分类" ? "全部订阅最新" : state.recommendDomainFilter + "分类最新"}
            </div>
            <div style="font-size:10.5px;color:var(--dy-cyan-text);font-weight:700;">最近 5 个视频</div>
          </div>
        </div>
        ${subCreators.map(c => {
          const vCount = (DATA.creatorVideosMap[c.id] || []).slice(0, 5).length;
          return `
            <div class="creator-story-item ${state.recommendCreatorId === c.id ? "active" : ""}" onclick="UPSELF.selectRecommendCreator('${c.id}')">
              <div class="story-avatar-ring"><div class="story-avatar-inner">${c.avatar}</div></div>
              <div>
                <div style="font-size:12px;font-weight:700;color:var(--text-primary);">@${c.name}</div>
                <div style="font-size:10.5px;color:var(--text-secondary);">[${c.platform}·${c.domain}] 最近 ${vCount} 条</div>
              </div>
            </div>
          `;
        }).join("")}
        <div class="creator-story-item" style="border-style:dashed;" onclick="UPSELF.openModal('creatorModal')">
          <div style="font-size:12px;font-weight:700;color:var(--dy-cyan-text);">+ 管理/添加订阅博主</div>
        </div>
      `;
    } else if (strip) {
      strip.style.display = "none";
    }

    const customShort = state.customMenus.find(m => m.id === ch && m.group === "short");
    let leftHtml = "";

    if (customShort) {
      leftHtml = `
        <span class="chip accent-active">👑 PRO 自定义碎片化频道：${customShort.icon} ${customShort.label}</span>
        <span class="chip" onclick="UPSELF.addCardToCustomShort('${customShort.id}')">+ 新增一条该频道灵感卡片</span>
      `;
    } else if (ch === "recommend") {
      const domains = ["全部分类", "穿搭", "护肤", "健身", "饮食", "学外语", "提高认知", "副业", "工作技能", "兴趣", "情感学习"];
      leftHtml = domains.map(d =>
        `<span class="chip ${state.recommendDomainFilter === d ? "active" : ""}" onclick="UPSELF.setRecommendDomain('${d}')">${d}</span>`
      ).join("");
    } else if (ch === "outfit") {
      const styles = ["全部", "Clean Fit", "老钱风", "City Boy"];
      const brands = ["全部", "优衣库", "COS"];
      leftHtml = styles.map(s =>
        `<span class="chip ${state.outfitStyleFilter === s ? "active" : ""}" onclick="UPSELF.setFilter('outfitStyleFilter','${s}')">风格: ${s}</span>`
      ).join("") + brands.map(b =>
        `<span class="chip ${state.outfitBrandFilter === b ? "accent-active" : ""}" onclick="UPSELF.setFilter('outfitBrandFilter','${b}')">品牌: ${b}</span>`
      ).join("");
    } else if (ch === "skincare") {
      const tiers = ["全部", "平价入门 (¥100以内)", "进阶性价比 (¥100-300)", "高端旗舰 (¥300+)"];
      leftHtml = tiers.map(t =>
        `<span class="chip ${state.skincareTierFilter === t ? "active" : ""}" onclick="UPSELF.setFilter('skincareTierFilter','${t}')">${t}</span>`
      ).join("");
    } else if (ch === "fitness" || ch === "diet") {
      const fStyles = ["力量塑形", "减脂燃脂", "体态普拉提", "全部"];
      leftHtml = `<span style="font-size:12px;color:var(--text-secondary);margin-right:4px;">训食联动目标:</span>` + fStyles.map(fs =>
        `<span class="chip ${state.fitnessStyleFilter === fs ? "accent-active" : ""}" onclick="UPSELF.setFilter('fitnessStyleFilter','${fs}')">${fs}</span>`
      ).join("");
    } else if (ch === "emotion") {
      const dims = DATA.longTermModules.emotion.subDimensions;
      leftHtml = `<span style="font-size:12px;color:var(--text-secondary);margin-right:4px;">关系修炼维度:</span>` + dims.map(d =>
        `<span class="chip ${state.emotionDim === d ? "active" : ""}" onclick="UPSELF.setFilter('emotionDim','${d}')">${d}</span>`
      ).join("");
    } else if (DATA.longTermModules[ch]) {
      const m = DATA.longTermModules[ch];
      leftHtml = `
        <span class="chip accent-active">🌐 当前语种/信源：${m.defaultLang}</span>
        <span class="chip" onclick="UPSELF.openCourseModal('${ch}')">✨ AI 切换语言 / 导入博主或自定义资料重新建课</span>
      `;
    }

    bar.innerHTML = `
      <div class="chip-row">${leftHtml}</div>
      <div style="display:flex;gap:8px;align-items:center;">
        <span style="font-size:11.5px;color:var(--text-muted);">滚轮或 ↑↓ 键切卡</span>
        <button class="btn btn-ghost" style="padding:5px 10px;font-size:11.5px;" onclick="UPSELF.toggleDrawer()">
          🎛️ ${state.drawerOpen ? "收起侧栏" : "展开工作台"}
        </button>
      </div>
    `;
  }

  function platBadgeHtml(creator) {
    const cls = creator.platCode === "bilibili" ? "plat-bilibili" : creator.platCode === "douyin" ? "plat-douyin" : "plat-xhs";
    return `<span class="platform-pill ${cls}">源自 ${creator.platform} · @${creator.name}</span>`;
  }

  function renderCenterStage() {
    const viewport = document.getElementById("feedViewport");
    const fullPanel = document.getElementById("fullStagePanel");

    if (state.activeChannel === "wardrobe") {
      viewport.style.display = "none";
      fullPanel.style.display = "flex";
      renderWardrobeStage(fullPanel);
      return;
    }

    if (state.activeChannel === "mediahub") {
      viewport.style.display = "none";
      fullPanel.style.display = "flex";
      renderMediaWorkbenchStage(fullPanel);
      return;
    }

    if (state.activeChannel === "admin") {
      viewport.style.display = "none";
      fullPanel.style.display = "flex";
      renderAdminConsoleStage(fullPanel);
      return;
    }

    const customAsset = state.customMenus.find(m => m.id === state.activeChannel && m.group === "asset");
    if (customAsset) {
      viewport.style.display = "none";
      fullPanel.style.display = "flex";
      renderCustomAssetStage(fullPanel, customAsset);
      return;
    }

    fullPanel.style.display = "none";
    viewport.style.display = "flex";

    const cards = getFeedCards();
    if (cards.length === 0) {
      viewport.innerHTML = `
        <div style="margin:auto;text-align:center;padding:40px;">
          <div style="font-size:36px;margin-bottom:10px;">🔍</div>
          <div style="font-size:16px;font-weight:700;">未找到匹配的推荐卡片</div>
          <div style="font-size:13px;color:var(--text-secondary);margin-top:6px;">请尝试清空搜索词、切换筛选标签或在信任博主库中启用更多博主</div>
          <button class="btn btn-cyan" style="margin-top:14px;" onclick="UPSELF.resetFilters()">重置全部筛选</button>
        </div>
      `;
      return;
    }

    if (state.feedIndex >= cards.length) state.feedIndex = 0;
    if (state.feedIndex < 0) state.feedIndex = cards.length - 1;

    const card = cards[state.feedIndex];
    const creator = getCreator(card.creatorId);
    const w = getWeather();
    const isLiked = !!state.likedIds[card.id];
    const isSaved = !!state.savedIds[card.id];
    const isChecked = !!state.checkedIds[card.id];

    let visualPaneHtml = "";
    let detailPaneHtml = "";

    if (card.channel === "creator_video") {
      const bgThemes = [
        "linear-gradient(135deg, #1e293b 0%, #0f172a 45%, #31102f 100%)",
        "linear-gradient(135deg, #0f2027 0%, #203a43 50%, #2c5364 100%)",
        "linear-gradient(135deg, #1a1c29 0%, #2d1f3d 52%, #1f2937 100%)",
        "linear-gradient(135deg, #132a13 0%, #1b4332 50%, #081c15 100%)",
        "linear-gradient(135deg, #3b1d14 0%, #1f242d 55%, #0f172a 100%)"
      ];
      const coverBg = bgThemes[(state.feedIndex) % bgThemes.length];
      const highlights = card.highlights || ["01:00 核心干货拆解"];
      const curCaption = highlights[state.videoActiveHighlightIdx % highlights.length] || highlights[0];

      visualPaneHtml = `
        <div class="dy-video-box" style="background:${coverBg};" onclick="UPSELF.toggleVideoPlay()">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <div style="display:flex;align-items:center;gap:6px;">
              ${platBadgeHtml(creator)}
              <span class="canvas-badge" style="background:rgba(0,0,0,0.5);color:#fff;border-color:rgba(255,255,255,0.2);">🕒 ${card.ago}更新</span>
            </div>
            <span class="canvas-badge" style="background:rgba(254,44,85,0.22);color:#fda4af;border-color:rgba(254,44,85,0.45);">
              【${creator.domain}】最近第 ${state.feedIndex + 1} / ${cards.length} 条视频
            </span>
          </div>

          <div class="dy-video-center-play" title="点击播放/暂停">
            ${state.videoPlaying ? "❚❚" : "▶"}
          </div>

          <div style="display:flex;flex-direction:column;gap:8px;" onclick="event.stopPropagation()">
            <div class="dy-video-subtitle">
              💬 AI 实时字幕要点：${curCaption}
            </div>
            <div class="dy-progress-track" onclick="UPSELF.scrubVideo(event, this)">
              <div id="dyVideoProgressFill" class="dy-progress-fill" style="width:${state.videoProgress}%;"></div>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;color:#cbd5e1;">
              <span>${state.videoPlaying ? "🟢 正在播放" : "⏸️ 已暂停"} · 播放量 ${card.views}</span>
              <div style="display:flex;align-items:center;gap:8px;">
                <span style="padding:2px 7px;border-radius:5px;background:rgba(255,255,255,0.14);cursor:pointer;font-weight:700;" onclick="UPSELF.cycleVideoSpeed()">
                  倍速 ${state.videoSpeed}x
                </span>
                <span>总时长 ${card.duration}</span>
              </div>
            </div>
          </div>
        </div>
      `;

      detailPaneHtml = `
        <div>
          <div class="creator-badge-row">
            <span class="nav-badge hot">分类：${creator.domain}</span>
            <span class="season-match-tag">📡 已订阅博主动态 · Top ${cards.length}</span>
          </div>
          <h2 class="card-headline">${card.title}</h2>
        </div>

        <div class="spec-box">
          <div class="spec-label" style="font-weight:700;color:var(--dy-cyan-text);margin-bottom:6px;">⏱️ 视频核心高光章节（点击直接跳转视频节点）</div>
          <div style="display:flex;flex-direction:column;gap:6px;">
            ${highlights.map((hl, hIdx) => `
              <div class="video-five-item ${state.videoActiveHighlightIdx === hIdx ? "playing" : ""}" onclick="UPSELF.jumpVideoHighlight(${hIdx})">
                <span>🎯 ${hl}</span>
                <span style="font-size:11px;color:var(--dy-cyan-text);">跳播 ›</span>
              </div>
            `).join("")}
          </div>
        </div>

        <div class="spec-box">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <span class="spec-label" style="font-weight:800;color:var(--text-primary);margin:0;">
              📺 ${state.recommendCreatorId === "ALL" ? `【${state.recommendDomainFilter}】订阅池最近 5 个视频` : `@${creator.name} 的最近 5 个视频`}
            </span>
            <span style="font-size:11px;color:var(--text-muted);">点击或滚轮切换</span>
          </div>
          <div class="video-five-list">
            ${cards.map((vc, vIdx) => {
              const vcCreator = getCreator(vc.creatorId);
              return `
                <div class="video-five-item ${vIdx === state.feedIndex ? "playing" : ""}" onclick="UPSELF.selectFeedCardIndex(${vIdx})">
                  <div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;">
                    <span style="color:var(--dy-red);font-weight:800;margin-right:4px;">0${vIdx + 1}</span>
                    ${state.recommendCreatorId === "ALL" ? `<small style="color:var(--dy-cyan-text);">[${vcCreator.domain}·@${vcCreator.name}]</small> ` : ""}
                    ${vc.title}
                  </div>
                  <span style="font-size:11px;color:var(--text-muted);flex-shrink:0;">${vc.ago}</span>
                </div>
              `;
            }).join("")}
          </div>
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn btn-primary" onclick="UPSELF.switchChannel('${card.targetChannel || "outfit"}')">
            ⚡ 提取视频干货去【${creator.domain}】频道实践 →
          </button>
        </div>
      `;
    } else if (card.channel === "outfit") {
      const swatches = card.swatches || [];
      visualPaneHtml = `
        <div class="canvas-3d-wrap">
          <canvas id="outfit3dCanvas"></canvas>
          <div class="canvas-overlay-top">
            <span class="canvas-badge">🧍 参数化 3D 实时试穿 [${state.body.gender}生体态 · 拖拽旋转]</span>
            <div style="display:flex;gap:6px;pointer-events:auto;">
              <button class="canvas-badge" style="cursor:pointer;" onclick="UPSELF.switchGender('${state.body.gender === "男" ? "女" : "男"}')">⚧ 切${state.body.gender === "男" ? "女" : "男"}生</button>
              <button class="canvas-badge" style="cursor:pointer;" onclick="UPSELF.toggleSpin()">🔄 旋转</button>
            </div>
          </div>
          <div class="canvas-overlay-bottom">
            <div class="swatch-row">
              <span style="font-size:11px;font-weight:700;color:var(--text-primary);">换色预览:</span>
              ${swatches.map((sw, idx) => `
                <span class="color-dot ${idx === state.activeSwatchIdx ? "active" : ""}"
                      title="${sw.label}"
                      style="background:${sw.outer};"
                      onclick="UPSELF.selectSwatch(${idx})"></span>
              `).join("")}
            </div>
            <span style="font-size:11px;color:var(--text-secondary);font-weight:600;">面料光泽: ${card.fabric}</span>
          </div>
        </div>
      `;

      detailPaneHtml = `
        <div>
          <div class="creator-badge-row">
            ${platBadgeHtml(creator)}
            <span class="season-match-tag">📍 ${w.city}·${w.season} ${w.temp}°C 气象联动</span>
          </div>
          <h2 class="card-headline">${card.title}</h2>
          <p class="card-desc" style="margin-top:10px;">${card.desc}</p>
          <div class="tag-cloud">
            ${card.tags.map(t => `<span class="hash-tag">${t}</span>`).join("")}
          </div>
        </div>

        <div class="spec-grid">
          <div class="spec-box">
            <div class="spec-label">穿搭风格 & 中意品牌</div>
            <div class="spec-val">${card.style} · ${card.brand}</div>
          </div>
          <div class="spec-box">
            <div class="spec-label">核心材质面料</div>
            <div class="spec-val">${card.fabric}</div>
          </div>
          <div class="spec-box" style="grid-column:span 2;">
            <div class="spec-label">三维体型版型建议（当前：${state.body.gender} · ${state.body.height}cm · 三围 ${state.body.chest}/${state.body.waist}/${state.body.hip}）</div>
            <div class="spec-val" style="color:var(--dy-cyan-text);">${card.garment3D.fitNote}</div>
          </div>
        </div>

        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          <button class="btn btn-primary" onclick="UPSELF.saveCardToWardrobe('${card.id}')">🧥 将同款单品收入个人衣橱</button>
          <button class="btn btn-cyan" onclick="UPSELF.openModal('bodyModal')">📏 切换性别 / 调整身高三围看 3D 形变</button>
        </div>
      `;
    } else if (card.channel === "skincare") {
      visualPaneHtml = `
        <div class="ampm-container">
          <div class="ampm-card ampm-am">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span style="font-weight:800;color:#d97706;font-size:14.5px;">🌞 早间防护流 (AM)</span>
              <span style="font-size:11px;color:var(--text-secondary);font-weight:700;">UV: ${w.uv}</span>
            </div>
            ${card.amSteps.map(s => `
              <div class="step-item">
                <div style="font-weight:700;">${s.step} · ${s.item}</div>
                <div style="color:var(--text-secondary);font-size:11.5px;margin-top:2px;">${s.note}</div>
              </div>
            `).join("")}
          </div>
          <div class="ampm-card ampm-pm">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span style="font-weight:800;color:#7c3aed;font-size:14.5px;">🌙 晚间修护流 (PM)</span>
              <span style="font-size:11px;color:var(--text-secondary);font-weight:700;">湿度: ${w.humidity}</span>
            </div>
            ${card.pmSteps.map(s => `
              <div class="step-item">
                <div style="font-weight:700;">${s.step} · ${s.item}</div>
                <div style="color:var(--text-secondary);font-size:11.5px;margin-top:2px;">${s.note}</div>
              </div>
            `).join("")}
          </div>
        </div>
      `;

      detailPaneHtml = `
        <div>
          <div class="creator-badge-row">
            ${platBadgeHtml(creator)}
            <span class="season-match-tag">适用季节: ${card.season} · ${card.tier}</span>
          </div>
          <h2 class="card-headline">${card.title}</h2>
          <p class="card-desc" style="margin-top:10px;">${card.desc}</p>
          <div class="tag-cloud">${card.tags.map(t => `<span class="hash-tag">${t}</span>`).join("")}</div>
        </div>
        <div class="spec-box" style="border-color:rgba(245,158,11,0.45);background:rgba(245,158,11,0.1);">
          <div class="spec-label" style="color:#d97706;font-weight:800;">成分党早晚冲突安全锁</div>
          <div style="font-size:12.5px;color:var(--text-primary);line-height:1.5;">${card.conflictWarning}</div>
        </div>
        <div class="spec-box">
          <div class="spec-label">实时气象护肤修正 (${w.city} · ${w.season})</div>
          <div style="font-size:12.5px;color:var(--dy-cyan-text);font-weight:600;">${w.skincareHint}</div>
        </div>
      `;
    } else if (card.channel === "fitness") {
      visualPaneHtml = `
        <div style="display:flex;flex-direction:column;gap:12px;height:100%;justify-content:space-between;">
          <div style="background:rgba(254,44,85,0.12);border:1px solid rgba(254,44,85,0.35);padding:11px 14px;border-radius:10px;font-size:12.5px;color:var(--text-primary);font-weight:600;">
            ${card.warmup}
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;flex:1;justify-content:center;">
            ${card.exercises.map(ex => `
              <div class="step-item" style="font-size:13px;border-left:3px solid var(--dy-cyan-text);padding-left:12px;">
                ${ex}
              </div>
            `).join("")}
          </div>
          <div style="background:var(--bg-subbox);border:1px solid var(--border-subtle);border-radius:12px;padding:12px 14px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;">
            <div>
              <div style="font-size:11px;color:var(--text-secondary);">跟练组间歇倒计时 (已完成 <b style="color:var(--dy-cyan-text);">${state.completedSets}</b> 组)</div>
              <div id="fitnessTimerReadout" style="font-size:21px;font-weight:900;font-family:monospace;color:var(--text-primary);">
                ${state.timerRemaining > 0 ? state.timerRemaining + "s 休息中..." : "准备就绪 (" + card.restSeconds + "s/组)"}
              </div>
            </div>
            <button class="btn btn-primary" onclick="UPSELF.startRestTimer(${card.restSeconds})">⏱️ 完成一组 · 开始休息计时</button>
          </div>
        </div>
      `;

      detailPaneHtml = `
        <div>
          <div class="creator-badge-row">
            ${platBadgeHtml(creator)}
            <span class="season-match-tag">${card.season} · ${card.fitStyle}</span>
          </div>
          <h2 class="card-headline">${card.title}</h2>
          <p class="card-desc" style="margin-top:10px;">${card.desc}</p>
          <div class="tag-cloud">${card.tags.map(t => `<span class="hash-tag">${t}</span>`).join("")}</div>
        </div>
        <div class="spec-box">
          <div class="spec-label">当季训练气象提示 (${w.city} ${w.temp}°C)</div>
          <div class="spec-val" style="color:var(--dy-cyan-text);font-size:12.5px;">${w.fitnessHint}</div>
        </div>
        <button class="btn btn-cyan" onclick="UPSELF.switchChannel('diet')">🥩 查看与【${card.fitStyle}】联动的今日营养三餐 →</button>
      `;
    } else if (card.channel === "diet") {
      const meta = calcMetabolism();
      const targetKcal = Math.max(1150, meta.tdee + card.calorieOffset);
      const carbsG = Math.round((targetKcal * card.macroRatio.c) / 4);
      const protG = Math.round((targetKcal * card.macroRatio.p) / 4);
      const fatG = Math.round((targetKcal * card.macroRatio.f) / 9);

      visualPaneHtml = `
        <div style="display:flex;flex-direction:column;gap:10px;height:100%;justify-content:space-between;">
          <div class="spec-grid" style="grid-template-columns:repeat(4,1fr);">
            <div class="spec-box"><div class="spec-label">目标总热量</div><div class="spec-val" style="color:var(--dy-cyan-text);">${targetKcal} kcal</div></div>
            <div class="spec-box"><div class="spec-label">碳水化合物</div><div class="spec-val">${carbsG} g</div></div>
            <div class="spec-box"><div class="spec-label">优质蛋白质</div><div class="spec-val" style="color:var(--dy-red);">${protG} g</div></div>
            <div class="spec-box"><div class="spec-label">健康脂肪</div><div class="spec-val">${fatG} g</div></div>
          </div>
          <div style="display:flex;flex-direction:column;gap:7px;flex:1;justify-content:center;">
            ${card.meals.map(m => `<div class="step-item" style="font-size:12.5px;">${m}</div>`).join("")}
          </div>
        </div>
      `;

      detailPaneHtml = `
        <div>
          <div class="creator-badge-row">
            ${platBadgeHtml(creator)}
            <span class="season-match-tag">联动健身风格: ${card.fitStyle}</span>
          </div>
          <h2 class="card-headline">${card.title}</h2>
          <p class="card-desc" style="margin-top:10px;">${card.desc}</p>
          <div class="tag-cloud">${card.tags.map(t => `<span class="hash-tag">${t}</span>`).join("")}</div>
        </div>
        <div class="spec-box">
          <div class="spec-label">实时身体代谢计算依据（区分性别代谢公式）</div>
          <div style="font-size:12.5px;color:var(--text-desc);line-height:1.5;">
            基于您 <b>${state.body.gender} · ${state.body.height}cm / ${state.body.weight}kg / ${state.body.age}岁</b>，基础代谢 BMR = <b>${meta.bmr} kcal</b>，日常总消耗 TDEE = <b>${meta.tdee} kcal</b>。
          </div>
        </div>
      `;
    } else if (card.channel === "custom_short") {
      visualPaneHtml = `
        <div style="display:flex;flex-direction:column;gap:12px;height:100%;justify-content:center;">
          <div style="font-size:42px;text-align:center;">${card.icon || "⚡"}</div>
          <div style="font-size:15px;font-weight:800;text-align:center;color:var(--dy-cyan-text);">PRO 专属自定义碎片化行动卡</div>
          <div style="display:flex;flex-direction:column;gap:8px;margin-top:8px;">
            ${(card.steps || []).map(st => `<div class="step-item" style="font-size:13px;">${st}</div>`).join("")}
          </div>
        </div>
      `;
      detailPaneHtml = `
        <div>
          <div class="creator-badge-row">
            <span class="platform-pill plat-xhs">PRO 自定义信源 · ${card.sourceLabel}</span>
            <span class="season-match-tag">${w.city} · ${w.season} ${w.temp}°C</span>
          </div>
          <h2 class="card-headline">${card.title}</h2>
          <p class="card-desc" style="margin-top:10px;">${card.desc}</p>
          <div class="tag-cloud">${(card.tags || []).map(t => `<span class="hash-tag">${t}</span>`).join("")}</div>
        </div>
        <button class="btn btn-primary" onclick="UPSELF.addCardToCustomShort('${card.menuId}')">+ 在本频道继续添加新行动卡片</button>
      `;
    } else if (card.channel === "longterm") {
      const m = card.moduleRef;
      const isEmotion = m.id === "emotion";
      const lessonTitle = isEmotion ? m.dimLessons[state.emotionDim].title : m.todayMicroLesson.title;
      const points = isEmotion ? m.dimLessons[state.emotionDim].points : m.todayMicroLesson.keyPoints;

      visualPaneHtml = `
        <div style="display:flex;flex-direction:column;gap:12px;height:100%;justify-content:space-between;">
          <div>
            <div style="font-size:11.5px;color:var(--dy-cyan-text);font-weight:800;margin-bottom:6px;">📚 AI 自动编排课程总纲 · ${m.courseTitle}</div>
            <div style="display:flex;flex-direction:column;gap:6px;">
              ${m.stages.map((st, idx) => `
                <div style="font-size:12px;padding:7px 10px;border-radius:8px;background:${idx === 1 ? "rgba(37,244,238,0.14)" : "var(--bg-subbox)"};border:1px solid ${idx === 1 ? "var(--border-active)" : "var(--border-subtle)"};">
                  ${idx === 1 ? "▶ 当前进度 · " : ""}${st}
                </div>
              `).join("")}
            </div>
          </div>

          <div style="background:rgba(16,185,129,0.1);border:1px solid rgba(16,185,129,0.35);border-radius:12px;padding:13px;">
            <div style="font-size:12px;font-weight:800;color:var(--accent-emerald);margin-bottom:8px;">🎯 今日 15-20 分钟打卡微课核心拆解</div>
            ${points.map(p => `<div style="font-size:12.5px;color:var(--text-primary);margin-bottom:6px;line-height:1.5;">• ${p}</div>`).join("")}
          </div>
        </div>
      `;

      detailPaneHtml = `
        <div>
          <div class="creator-badge-row">
            ${platBadgeHtml(creator)}
            <span class="season-match-tag">${m.needMonthlyMedia ? "📢 需每月输出1篇自媒体总结" : "🔒 私密打卡成长模块"}</span>
          </div>
          <h2 class="card-headline">${lessonTitle}</h2>
          <p class="card-desc" style="margin-top:8px;">信源语言：<b>${m.defaultLang}</b>（可在上方或右侧工作台基于 B站/抖音/小红书博主或自定义资料重新生成专属课程表）。</p>
        </div>

        <div class="spec-box">
          <div class="spec-label">✍️ 记录今日学习心得 / 费曼输出素材（月末自动汇总成自媒体初稿）</div>
          <textarea id="quickNoteInput" class="textarea-field" rows="2" style="margin-top:6px;" placeholder="写下一句话收获或实操行动，点击下方打卡立即沉淀..."></textarea>
          <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap;">
            <button class="btn btn-primary" onclick="UPSELF.submitLongTermCheckIn('${m.id}')">✅ 完成今日微课打卡 (+1天连胜)</button>
            ${m.needMonthlyMedia ? `<button class="btn btn-cyan" onclick="UPSELF.jumpToMedia('${m.id}')">📝 一键合成【${m.name}】本月自媒体总结稿</button>` : ""}
          </div>
        </div>
      `;
    }

    const likeCount = (card.likes || 980) + (isLiked ? 1 : 0);

    viewport.innerHTML = `
      <div class="feed-slide ${state.slideDir === "up" ? "dir-up" : ""}">
        <div class="card-visual-pane">${visualPaneHtml}</div>
        <div class="card-detail-pane">${detailPaneHtml}</div>
      </div>

      <div class="action-rail">
        <div class="rail-avatar" title="信任博主: @${creator.name} (${creator.platform})" onclick="UPSELF.openModal('creatorModal')">
          ${creator.avatar}
          <span class="rail-follow-dot">✓</span>
        </div>

        <div class="rail-btn ${isLiked ? "liked" : ""}" onclick="UPSELF.toggleLike('${card.id}')">
          <div class="rail-icon-circle">${isLiked ? "❤️" : "🤍"}</div>
          <span class="rail-label">${likeCount}</span>
        </div>

        <div class="rail-btn ${isSaved ? "saved" : ""}" onclick="UPSELF.toggleSave('${card.id}')">
          <div class="rail-icon-circle">⭐</div>
          <span class="rail-label">${isSaved ? "已收入" : "收藏"}</span>
        </div>

        <div class="rail-btn ${isChecked ? "checked" : ""}" onclick="UPSELF.quickCheckCard('${card.id}')">
          <div class="rail-icon-circle">${isChecked ? "✅" : "☑️"}</div>
          <span class="rail-label">${isChecked ? "已打卡" : "打卡"}</span>
        </div>

        <div class="feed-nav-controls">
          <button class="nav-arrow-btn" title="上一条 (↑)" onclick="UPSELF.stepFeed(-1)">▲</button>
          <div style="font-size:10.5px;text-align:center;color:var(--text-secondary);font-weight:700;">${state.feedIndex + 1}/${cards.length}</div>
          <button class="nav-arrow-btn" title="下一条 (↓)" onclick="UPSELF.stepFeed(1)">▼</button>
        </div>
      </div>
    `;

    if (card.channel === "creator_video") {
      const bgThemes = [
        "linear-gradient(135deg, #1e293b 0%, #0f172a 45%, #31102f 100%)",
        "linear-gradient(135deg, #0f2027 0%, #203a43 50%, #2c5364 100%)",
        "linear-gradient(135deg, #1a1c29 0%, #2d1f3d 52%, #1f2937 100%)",
        "linear-gradient(135deg, #132a13 0%, #1b4332 50%, #081c15 100%)",
        "linear-gradient(135deg, #3b1d14 0%, #1f242d 55%, #0f172a 100%)"
      ];
      const coverBg = bgThemes[(state.feedIndex) % bgThemes.length];
      const highlights = card.highlights || ["01:00 核心干货拆解"];
      const curCaption = highlights[state.videoActiveHighlightIdx % highlights.length] || highlights[0];

      visualPaneHtml = `
        <div class="dy-video-box" style="background:${coverBg};" onclick="UPSELF.toggleVideoPlay()">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <div style="display:flex;align-items:center;gap:6px;">
              ${platBadgeHtml(creator)}
              <span class="canvas-badge" style="background:rgba(0,0,0,0.5);color:#fff;border-color:rgba(255,255,255,0.2);">🕒 ${card.ago}更新</span>
            </div>
            <span class="canvas-badge" style="background:rgba(254,44,85,0.22);color:#fda4af;border-color:rgba(254,44,85,0.45);">
              【${creator.domain}】最近第 ${state.feedIndex + 1} / ${cards.length} 条视频
            </span>
          </div>

          <div class="dy-video-center-play" title="点击播放/暂停">
            ${state.videoPlaying ? "❚❚" : "▶"}
          </div>

          <div style="display:flex;flex-direction:column;gap:8px;" onclick="event.stopPropagation()">
            <div class="dy-video-subtitle">
              💬 AI 实时字幕要点：${curCaption}
            </div>
            <div class="dy-progress-track" onclick="UPSELF.scrubVideo(event, this)">
              <div id="dyVideoProgressFill" class="dy-progress-fill" style="width:${state.videoProgress}%;"></div>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;color:#cbd5e1;">
              <span>${state.videoPlaying ? "🟢 正在播放" : "⏸️ 已暂停"} · 播放量 ${card.views}</span>
              <div style="display:flex;align-items:center;gap:8px;">
                <span style="padding:2px 7px;border-radius:5px;background:rgba(255,255,255,0.14);cursor:pointer;font-weight:700;" onclick="UPSELF.cycleVideoSpeed()">
                  倍速 ${state.videoSpeed}x
                </span>
                <span>总时长 ${card.duration}</span>
              </div>
            </div>
          </div>
        </div>
      `;

      detailPaneHtml = `
        <div>
          <div class="creator-badge-row">
            <span class="nav-badge hot">分类：${creator.domain}</span>
            <span class="season-match-tag">📡 已订阅博主动态 · Top ${cards.length}</span>
          </div>
          <h2 class="card-headline">${card.title}</h2>
        </div>

        <div class="spec-box">
          <div class="spec-label" style="font-weight:700;color:var(--dy-cyan-text);margin-bottom:6px;">⏱️ 视频核心高光章节（点击直接跳转视频节点）</div>
          <div style="display:flex;flex-direction:column;gap:6px;">
            ${highlights.map((hl, hIdx) => `
              <div class="video-five-item ${state.videoActiveHighlightIdx === hIdx ? "playing" : ""}" onclick="UPSELF.jumpVideoHighlight(${hIdx})">
                <span>🎯 ${hl}</span>
                <span style="font-size:11px;color:var(--dy-cyan-text);">跳播 ›</span>
              </div>
            `).join("")}
          </div>
        </div>

        <div class="spec-box">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <span class="spec-label" style="font-weight:800;color:var(--text-primary);margin:0;">
              📺 ${state.recommendCreatorId === "ALL" ? `【${state.recommendDomainFilter}】订阅池最近 5 个视频` : `@${creator.name} 的最近 5 个视频`}
            </span>
            <span style="font-size:11px;color:var(--text-muted);">点击或滚轮切换</span>
          </div>
          <div class="video-five-list">
            ${cards.map((vc, vIdx) => {
              const vcCreator = getCreator(vc.creatorId);
              return `
                <div class="video-five-item ${vIdx === state.feedIndex ? "playing" : ""}" onclick="UPSELF.selectFeedCardIndex(${vIdx})">
                  <div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;">
                    <span style="color:var(--dy-red);font-weight:800;margin-right:4px;">0${vIdx + 1}</span>
                    ${state.recommendCreatorId === "ALL" ? `<small style="color:var(--dy-cyan-text);">[${vcCreator.domain}·@${vcCreator.name}]</small> ` : ""}
                    ${vc.title}
                  </div>
                  <span style="font-size:11px;color:var(--text-muted);flex-shrink:0;">${vc.ago}</span>
                </div>
              `;
            }).join("")}
          </div>
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn btn-primary" onclick="UPSELF.switchChannel('${card.targetChannel || "outfit"}')">
            ⚡ 提取视频干货去【${creator.domain}】频道实践 →
          </button>
        </div>
      `;
    } else if (card.channel === "outfit") {
      const canvasEl = document.getElementById("outfit3dCanvas");
      const gConfig = Object.assign({}, card.garment3D);
      const sw = (card.swatches || [])[state.activeSwatchIdx];
      if (sw) {
        gConfig.outerColor = sw.outer;
        gConfig.midColor = sw.mid;
        gConfig.pantsColor = sw.pants;
      }
      if (state.customGarmentOverride) {
        Object.assign(gConfig, state.customGarmentOverride);
      }
      window.UpselfAvatar3D.attach(canvasEl, state.body, gConfig);
    }
  }

  // PRO 自定义「个人数字资产」页面渲染
  function renderCustomAssetStage(container, menuObj) {
    const items = menuObj.items || [];
    container.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
        <div>
          <h2 style="font-size:20px;font-weight:800;">${menuObj.icon} ${menuObj.label} <span class="nav-badge pro-tag">PRO 自定义个人资产库</span></h2>
          <p style="font-size:13px;color:var(--text-secondary);margin-top:4px;">${menuObj.desc || "记录、复盘与管理您的专属长期个人资产清单"}</p>
        </div>
        <button class="btn btn-primary" onclick="UPSELF.promptAddCustomAssetItem('${menuObj.id}')">+ 新增一条资产记录</button>
      </div>

      <div class="wardrobe-grid">
        ${items.map(it => `
          <div class="wardrobe-item">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span class="nav-badge hot">${it.tag}</span>
              <span style="font-size:11px;color:var(--text-muted);">${it.date}</span>
            </div>
            <div style="font-size:14.5px;font-weight:800;margin-top:2px;">${it.title}</div>
            <div style="font-size:12.5px;color:var(--text-desc);line-height:1.5;">${it.note}</div>
          </div>
        `).join("")}
      </div>
    `;
  }

  // 🛡️ 管理员界面：临时令牌 / 长期令牌签发与付费订阅管理后台
  function renderAdminConsoleStage(container) {
    const tokens = api.online ? api.summary?.tokens || [] : DATA.adminTokens;
    const totalCount = tokens.length;
    const activeCount = tokens.filter(t => t.status === "active").length;
    const unusedCount = tokens.filter(t => t.status === "unused").length;
    const revenue = api.summary?.totalRevenue ?? tokens.filter(t => t.status !== "revoked").reduce((s, t) => s + (Number(t.price) || 0), 0);

    container.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
        <div>
          <h2 style="font-size:20px;font-weight:800;">🛡️ UPSELF 管理员后台 · 订阅令牌签发与用户权限中心</h2>
          <p style="font-size:13px;color:var(--text-secondary);margin-top:4px;">
            商业闭环机制：用户线下/私域付款后，管理员在此签发【临时令牌】或【长期令牌】发给用户；用户前端核销后立即解锁 <b>自定义背景图 (VIP/PRO)</b> 与 <b>三大分组菜单自定义添加 (PRO)</b>。
          </p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          ${api.online ? `<button class="btn btn-ghost" onclick="UPSELF.loginAdmin()">${api.summary ? "🔐 已认证 (切换密钥)" : "🔑 管理员登录"}</button>` : ""}
          <a href="./admin.html" target="_blank" style="text-decoration:none;">
            <button class="btn btn-ghost">↗ 新窗口打开独立后台 (admin.html)</button>
          </a>
          <button class="btn btn-cyan" onclick="UPSELF.openModal('redeemTokenModal')">🔑 打开用户侧「令牌核销弹窗」</button>
        </div>
      </div>

      ${api.online && !api.summary ? `
        <div class="spec-box" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
          <input id="appInlineAdminKey" type="password" class="input-field" aria-label="管理员密钥 X-Admin-Key"
            placeholder="输入管理员密钥 X-Admin-Key（默认部署：upself_admin_2026）"
            onkeydown="if(event.key==='Enter')UPSELF.submitInlineAdminKey()" />
          <button type="button" class="btn btn-cyan" onclick="UPSELF.submitInlineAdminKey()">🔓 验证并加载台账</button>
        </div>
      ` : ""}
      <div class="admin-stats-grid">
        <div class="admin-stat-card">
          <div class="spec-label">已签发总令牌数</div>
          <div style="font-size:22px;font-weight:900;margin-top:4px;">${totalCount} <small style="font-size:12px;font-weight:500;color:var(--text-secondary);">枚</small></div>
        </div>
        <div class="admin-stat-card">
          <div class="spec-label">待发放 / 待核销库存</div>
          <div style="font-size:22px;font-weight:900;margin-top:4px;color:var(--accent-blue);">${unusedCount} <small style="font-size:12px;">枚可用</small></div>
        </div>
        <div class="admin-stat-card">
          <div class="spec-label">当前已激活订阅用户</div>
          <div style="font-size:22px;font-weight:900;margin-top:4px;color:var(--accent-emerald);">${activeCount} <small style="font-size:12px;">人在线</small></div>
        </div>
        <div class="admin-stat-card">
          <div class="spec-label">台账累计订阅收款</div>
          <div style="font-size:22px;font-weight:900;margin-top:4px;color:var(--accent-amber);">¥ ${revenue.toFixed(1)}</div>
        </div>
      </div>

      <!-- 令牌签发器表单 -->
      <div class="spec-box" style="padding:16px;border-color:rgba(139,92,246,0.4);">
        <div style="font-size:13.5px;font-weight:800;margin-bottom:10px;color:var(--accent-purple);">⚡ 一键签发新订阅令牌（支持临时体验/月卡 & 长期年卡/永久卡）</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;align-items:end;">
          <div>
            <div class="spec-label">1. 令牌周期类型</div>
            <select id="adminTokenDuration" class="select-field" onchange="UPSELF.onAdminDurationChange(this.value)">
              <option value="TMP|7天 (体验周卡)|VIP|9.9">临时令牌 · 7天体验周卡 (默认VIP)</option>
              <option value="TMP|30天 (月度订阅)|VIP|19.9">临时令牌 · 30天月度卡 (默认VIP)</option>
              <option value="TMP|90天 (季度订阅)|PRO|58">临时令牌 · 90天季度卡 (PRO)</option>
              <option value="LONG|365天 (年度长期卡)|PRO|128" selected>长期令牌 · 365天年度卡 (PRO)</option>
              <option value="LONG|永久有效 (终身长期卡)|PRO|299">长期令牌 · 永久终身卡 (PRO)</option>
            </select>
          </div>
          <div>
            <div class="spec-label">2. 授予会员权益等级</div>
            <select id="adminTokenTier" class="select-field">
              <option value="VIP">💎 VIP会员 (支持自定义背景图)</option>
              <option value="PRO" selected>👑 PRO专业版 (背景图 + 三大菜单自定义添加)</option>
            </select>
          </div>
          <div>
            <div class="spec-label">3. 收款金额 (¥)</div>
            <input id="adminTokenPrice" type="number" class="input-field" value="128" />
          </div>
          <div>
            <div class="spec-label">4. 订阅用户备注 / 发放渠道</div>
            <input id="adminTokenNote" type="text" class="input-field" placeholder="如：微信收款-小红书用户@阿泽" />
          </div>
          <div>
            <button class="btn btn-primary" style="width:100%;padding:9px 14px;" onclick="UPSELF.issueNewAdminToken()">🔑 立即生成订阅令牌</button>
          </div>
        </div>
      </div>

      <!-- 令牌管理台账表 -->
      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead>
            <tr>
              <th>订阅令牌码 (点击可全选)</th>
              <th>令牌分类</th>
              <th>有效期</th>
              <th>权益等级</th>
              <th>状态</th>
              <th>客户渠道备注</th>
              <th>管理操作（支持一键代入测试）</th>
            </tr>
          </thead>
          <tbody>
            ${tokens.map(t => {
              const isCurrent = state.membership.tokenCode === t.code;
              const stClass = t.status === "active" ? "st-active" : t.status === "revoked" ? "st-revoked" : "st-unused";
              const stText = t.status === "active" ? (isCurrent ? "当前账号使用中" : "已核销生效") : t.status === "revoked" ? "已吊销/过期" : "待核销发放";
              return `
                <tr>
                  <td><span class="token-code">${t.code}</span></td>
                  <td><b>${t.kind}</b></td>
                  <td>${t.durationLabel}</td>
                  <td><span class="nav-badge ${t.tier === "PRO" ? "pro-tag" : "hot"}">${t.tier}</span></td>
                  <td><span class="status-dot ${stClass}">${stText}</span></td>
                  <td style="color:var(--text-secondary);max-width:210px;">${t.note}</td>
                  <td>
                    <div style="display:flex;gap:6px;flex-wrap:wrap;">
                      <button class="btn btn-ghost" style="padding:4px 8px;font-size:11.5px;" onclick="UPSELF.copyTokenCode('${t.code}')">📋 复制</button>
                      ${t.status !== "revoked" ? `
                        <button class="btn btn-cyan" style="padding:4px 9px;font-size:11.5px;" onclick="UPSELF.redeemTokenByCode('${t.code}')">
                          ⚡ ${isCurrent ? "已激活" : "代入当前用户激活"}
                        </button>
                        <button class="btn btn-ghost" style="padding:4px 8px;font-size:11.5px;color:#ef4444;" onclick="UPSELF.revokeAdminToken('${t.code}')">🚫 吊销</button>
                      ` : `<span style="font-size:11px;color:var(--text-muted);">已失效</span>`}
                    </div>
                  </td>
                </tr>
              `;
            }).join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  function renderWardrobeStage(container) {
    const w = getWeather();
    const matched = DATA.wardrobe.filter(item => item.seasons.includes(w.season));
    const pickedOuter = matched.find(i => i.category === "外套");
    const pickedMid = matched.find(i => i.category === "中层");
    const pickedInner = matched.find(i => i.category === "内搭") || DATA.wardrobe[2];
    const pickedPants = matched.find(i => i.category === "下装") || DATA.wardrobe[3];
    const pickedIds = new Set([pickedOuter?.id, pickedMid?.id, pickedInner?.id, pickedPants?.id].filter(Boolean));

    container.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
        <div>
          <h2 style="font-size:20px;font-weight:800;">🧥 我的个人数字衣橱 · 智能季节 OOTD 引擎</h2>
          <p style="font-size:13px;color:var(--text-secondary);margin-top:4px;">当前气象锚点：<b style="color:var(--dy-cyan-text);">${w.city} · ${w.season} ${w.temp}°C (${w.condition})</b> — ${w.dressLayerHint}</p>
        </div>
        <div style="display:flex;gap:10px;">
          <button class="btn btn-cyan" onclick="UPSELF.previewWardrobeOn3D()">🧍 将今日衣橱推荐投射到 3D 数字分身试穿</button>
          <button class="btn btn-primary" onclick="UPSELF.openModal('addClothModal')">+ 录入我的新衣服</button>
        </div>
      </div>

      <div style="background:linear-gradient(90deg,rgba(37,244,238,0.12),rgba(59,130,246,0.1));border:1px solid var(--border-active);border-radius:14px;padding:14px 18px;">
        <div style="font-size:12px;color:var(--dy-cyan-text);font-weight:800;">✨ 今日衣橱存量自动生成方案（高亮边框单品）</div>
        <div style="font-size:14px;font-weight:700;margin-top:4px;">
          ${[pickedOuter, pickedMid, pickedInner, pickedPants].filter(Boolean).map(x => `【${x.category}】${x.name}`).join("  +  ")}
        </div>
        <div style="font-size:12px;color:#d97706;font-weight:600;margin-top:6px;">
          💡 信任博主补齐建议（源自 小红书@OldMoney质感衣橱笔记）：若添置一条「卡其色重磅灯芯绒高腰直筒裤」，可与您现有上衣额外解锁 4 套秋冬老钱风组合。
        </div>
      </div>

      <div class="wardrobe-grid">
        ${DATA.wardrobe.map(item => `
          <div class="wardrobe-item ${pickedIds.has(item.id) ? "ootd-picked" : ""}">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span style="font-size:11px;padding:2px 8px;border-radius:6px;background:var(--bg-subbox);color:var(--text-secondary);font-weight:700;">${item.category} · ${item.brand}</span>
              <span style="width:18px;height:18px;border-radius:50%;background:${item.color};border:1.5px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,0.3);" title="${item.colorName}"></span>
            </div>
            <div style="font-size:14px;font-weight:700;margin-top:2px;">${item.name}</div>
            <div style="font-size:12px;color:var(--text-secondary);">材质：${item.fabric} | 风格：${item.style}</div>
            <div style="font-size:11.5px;font-weight:600;color:${item.seasons.includes(w.season) ? "var(--dy-cyan-text)" : "var(--text-muted)"};">
              适用季节：${item.seasons.join(" / ")} ${ pickedIds.has(item.id) ? " · ✅今日推荐" : "" }
            </div>
          </div>
        `).join("")}
      </div>
    `;
  }

  function renderMediaWorkbenchStage(container) {
    const mediaMods = Object.keys(DATA.longTermModules).filter(k => DATA.longTermModules[k].needMonthlyMedia);
    if (!DATA.longTermModules[state.mediaSelectedModule]) {
      state.mediaSelectedModule = "cognition";
    }
    const curMod = DATA.longTermModules[state.mediaSelectedModule];
    const notes = curMod.sampleNotes;
    const creator = getCreator(curMod.creatorId);
    const pubLink = state.mediaPublishedLinks[curMod.id] || "";
    const cleanModTitle = curMod.name.replace(/^\d+\.\s*/, "");

    let draftText = "";
    if (state.mediaDraftFormat === "xhs") {
      draftText = `🔥 独自成长 UPSELF 月度复盘｜死磕【${cleanModTitle}】30天，这3个收获彻底刷新了我！\n\n` +
        `以前刷到干货只会点收藏吃灰，这个月跟着 ${creator.platform}@${creator.name} 的体系每天打卡15分钟，月底复盘真的肉眼可见在蜕变👇\n\n` +
        notes.map((n, i) => `✅ 核心沉淀 ${i + 1}：${n}`).join("\n\n") +
        `\n\n💡 下个月行动目标：继续保持日更微课输入，用公开输出倒逼自己拿到真实结果！\n#自我提升 #独自成长 #UPSELF #长期主义 #费曼学习法 #${cleanModTitle}`;
    } else if (state.mediaDraftFormat === "douyin") {
      draftText = `【抖音 / B站 90秒口播分镜脚本】\n` +
        `[00:00-00:08 黄金前3秒钩子]（镜头切近景）如果你收藏夹里躺了上百个${cleanModTitle}视频却从来没看完过，先别划走！这是我连续微课打卡30天后的真实复盘。\n\n` +
        `[00:08-00:55 核心干货输出]\n` +
        notes.map((n, i) => `• 分镜 ${i + 1}（配打卡热力图画面）：${n}`).join("\n") +
        `\n\n[00:55-01:20 结尾升华与互动] 只输入不输出只是焦虑幻觉，每月一篇作品沉淀才是真正的复利。同频成长的伙伴评论区打个“UPSELF”一起打卡监督！`;
    } else {
      draftText = `# 月度深度复盘：我在「${cleanModTitle}」领域的 30 天刻意练习与系统总结\n\n` +
        `> 本文由 UPSELF（独自成长）月度工作台基于本人当月 ${(state.checkInDaysByModule[curMod.id] || []).length} 次微课打卡笔记聚合扩写。\n\n` +
        `## 一、 本月输入信源与课程主线\n围绕《${curMod.courseTitle}》（核心参考源：${creator.platform} @${creator.name}）完成了系统化拆解。\n\n` +
        `## 二、 本月关键实战洞察\n` +
        notes.map((n, i) => `${i + 1}. **实战记录**：${n}`).join("\n") +
        `\n\n## 三、 下月迭代计划\n将理论进一步转化为可量化的作品产出，维持每月至少一篇高质量公开总结。`;
    }

    container.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
        <div>
          <h2 style="font-size:20px;font-weight:800;">📝 月度自媒体输出工作台（费曼输出倒逼输入闭环）</h2>
          <p style="font-size:13px;color:var(--text-secondary);margin-top:4px;">覆盖所有开启「月度自媒体输出要求」的长期学习模块（含 PRO 用户自定义新增的月更学习频道）</p>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:10px;">
        ${mediaMods.map(k => {
          const m = DATA.longTermModules[k];
          const done = !!state.mediaPublishedLinks[k];
          const daysCount = (state.checkInDaysByModule[k] || []).length;
          return `
            <div onclick="UPSELF.selectMediaModule('${k}')"
                 style="cursor:pointer;padding:12px;border-radius:12px;background:${state.mediaSelectedModule === k ? "rgba(37,244,238,0.15)" : "var(--bg-card)"};border:1px solid ${state.mediaSelectedModule === k ? "var(--dy-cyan-text)" : "var(--border-subtle)"};">
              <div style="display:flex;justify-content:space-between;font-size:12px;">
                <span style="font-weight:800;">${m.name}</span>
                <span style="color:${done ? "#10b981" : "#f59e0b"};font-weight:700;">${done ? "🏅 本月已发" : "⏳ 待输出"}</span>
              </div>
              <div style="font-size:11.5px;color:var(--text-secondary);margin-top:5px;">本月已打卡 ${daysCount} 天 · 沉淀 ${m.sampleNotes.length} 条笔记</div>
            </div>
          `;
        }).join("")}
      </div>

      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        <span style="font-size:12.5px;color:var(--text-secondary);">选择目标自媒体平台排版格式：</span>
        <span class="chip ${state.mediaDraftFormat === "xhs" ? "active" : ""}" onclick="UPSELF.setMediaFormat('xhs')">📕 小红书爆款图文版</span>
        <span class="chip ${state.mediaDraftFormat === "douyin" ? "active" : ""}" onclick="UPSELF.setMediaFormat('douyin')">🎬 抖音 / B站口播分镜脚本</span>
        <span class="chip ${state.mediaDraftFormat === "mp" ? "active" : ""}" onclick="UPSELF.setMediaFormat('mp')">📰 公众号 / 知乎深度长文</span>
      </div>

      <textarea id="generatedMediaDraft" class="textarea-field" rows="10" style="font-size:13px;line-height:1.65;">${draftText}</textarea>

      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;background:var(--bg-card);padding:12px 14px;border-radius:12px;border:1px solid var(--border-subtle);">
        <button class="btn btn-cyan" onclick="UPSELF.copyMediaDraft()">📋 一键复制排版全文</button>
        <input id="pubLinkInput" class="input-field" style="flex:1;min-width:220px;" value="${pubLink}" placeholder="发布到小红书/抖音/B站后，在此粘贴作品链接完成本月打卡闭环..." />
        <button class="btn btn-primary" onclick="UPSELF.confirmMediaPublish()">🏅 回填发布链接 · 点亮月度徽章</button>
      </div>
    `;
    if (api.online) {
      const editor = document.getElementById("generatedMediaDraft");
      const initial = editor.value;
      api.request("core/media/generate-draft", { moduleKey: curMod.id, draftFormat: state.mediaDraftFormat }).then(result => {
        if (result && editor.isConnected && editor.value === initial) editor.value = result.draft;
      });
    }
  }

  function renderRightDrawer() {
    const drawer = document.getElementById("rightDrawer");
    drawer.classList.toggle("closed", !state.drawerOpen);
    if (!state.drawerOpen) return;

    const titleEl = document.getElementById("drawerTitle");
    const bodyEl = document.getElementById("drawerBody");
    const ch = state.activeChannel;
    const b = state.body;

    if (DATA.longTermModules[ch]) {
      const m = DATA.longTermModules[ch];
      const daysDone = new Set(state.checkInDaysByModule[ch] || []);
      titleEl.textContent = `🎯 ${m.name} · 打卡热力图与笔记`;

      let cellsHtml = "";
      for (let d = 1; d <= 30; d++) {
        const cls = daysDone.has(d) ? "done" : (d === today() ? "today" : "");
        cellsHtml += `<div class="heat-cell ${cls}">D${d}</div>`;
      }

      bodyEl.innerHTML = `
        <div class="spec-box">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <span style="font-size:12px;font-weight:700;">📅 本月 30 天学习打卡计划</span>
            <span style="font-size:11.5px;color:#10b981;font-weight:800;">已完成 ${daysDone.size}/30 天</span>
          </div>
          <div class="heatmap-grid">${cellsHtml}</div>
        </div>

        <div class="spec-box">
          <div class="spec-label" style="font-weight:700;color:var(--text-primary);margin-bottom:6px;">📒 已沉淀打卡随笔（月末自动喂给自媒体草稿）</div>
          <div style="display:flex;flex-direction:column;gap:6px;">
            ${m.sampleNotes.map(n => `<div style="font-size:12px;color:var(--text-desc);background:var(--bg-subbox);padding:7px 9px;border-radius:6px;border:1px solid var(--border-subtle);">${n}</div>`).join("")}
          </div>
        </div>

        <button class="btn btn-cyan" onclick="UPSELF.openCourseModal('${ch}')">✨ 更换语言 / 导入自定义资料生成新课程</button>
      `;
      return;
    }

    titleEl.textContent = "🧍 身体分身 · 会员权限速览";
    const meta = calcMetabolism();
    bodyEl.innerHTML = `
      <div class="spec-box" style="border-color:${isPro() ? "rgba(245,158,11,0.5)" : isVipOrPro() ? "rgba(59,130,246,0.45)" : "var(--border-subtle)"};">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <div>
            <div style="font-size:11px;color:var(--text-secondary);">当前订阅等级</div>
            <div style="font-size:13.5px;font-weight:800;margin-top:2px;">
              ${state.membership.tier === "PRO" ? "👑 PRO 专业版会员" : state.membership.tier === "VIP" ? "💎 VIP 订阅会员" : "🔓 免费基础用户"}
            </div>
          </div>
          <button class="btn ${isPro() ? "btn-ghost" : "btn-amber"}" style="padding:5px 10px;font-size:11.5px;" onclick="UPSELF.openModal('redeemTokenModal')">
            ${isPro() ? "切换令牌" : "🔑 激活令牌"}
          </button>
        </div>
        <div style="font-size:11px;color:var(--text-secondary);margin-top:6px;">
          • 自定义背景图：${isVipOrPro() ? "<b style='color:#10b981;'>已解锁 ✓</b>" : "需 VIP/PRO 令牌"}<br/>
          • 左侧三分组自定义加菜单：${isPro() ? "<b style='color:#10b981;'>已解锁 ✓</b>" : "需 PRO 令牌"}
        </div>
      </div>

      <div class="spec-box">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <span style="font-size:12px;font-weight:700;color:var(--dy-cyan-text);">性别与三维参数实时联动</span>
          <div style="display:flex;gap:5px;">
            <span class="chip ${b.gender === "女" ? "active" : ""}" style="padding:3px 10px;font-size:11.5px;" onclick="UPSELF.switchGender('女')">♀ 女</span>
            <span class="chip ${b.gender === "男" ? "active" : ""}" style="padding:3px 10px;font-size:11.5px;" onclick="UPSELF.switchGender('男')">♂ 男</span>
          </div>
        </div>

        <div style="display:flex;flex-direction:column;gap:8px;">
          <div class="slider-row">
            <label><span>身高 (Height)</span><b>${b.height} cm</b></label>
            <input type="range" min="150" max="195" value="${b.height}" oninput="UPSELF.updateBody('height', this.value)" />
          </div>
          <div class="slider-row">
            <label><span>体重 (Weight)</span><b>${b.weight} kg (BMI ${meta.bmi})</b></label>
            <input type="range" min="40" max="110" value="${b.weight}" oninput="UPSELF.updateBody('weight', this.value)" />
          </div>
          <div class="slider-row">
            <label><span>胸围 (Chest)</span><b>${b.chest} cm</b></label>
            <input type="range" min="74" max="122" value="${b.chest}" oninput="UPSELF.updateBody('chest', this.value)" />
          </div>
          <div class="slider-row">
            <label><span>腰围 (Waist)</span><b>${b.waist} cm</b></label>
            <input type="range" min="56" max="108" value="${b.waist}" oninput="UPSELF.updateBody('waist', this.value)" />
          </div>
          <div class="slider-row">
            <label><span>臀围 (Hip)</span><b>${b.hip} cm</b></label>
            <input type="range" min="78" max="116" value="${b.hip}" oninput="UPSELF.updateBody('hip', this.value)" />
          </div>
        </div>
      </div>

      <div class="spec-box">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <span style="font-size:12px;font-weight:700;">📡 信任博主推荐池</span>
          <button class="btn btn-ghost" style="padding:3px 8px;font-size:11px;" onclick="UPSELF.openModal('creatorModal')">+ 导入链接</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:5px;max-height:165px;overflow-y:auto;">
          ${DATA.creators.slice(0, 5).map(c => `
            <div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;padding:5px 7px;background:var(--bg-subbox);border-radius:7px;">
              <span><b>[${c.platform}]</b> @${c.name}</span>
              <input type="checkbox" ${c.trusted ? "checked" : ""} onchange="UPSELF.toggleCreatorTrust('${c.id}')" style="accent-color:#fe2c55;cursor:pointer;" />
            </div>
          `).join("")}
        </div>
      </div>
    `;
  }

  function renderAll() {
    applyThemeAndWallpaperDOM();
    renderTopbar();
    renderSidebar();
    renderFilterBar();
    renderCenterStage();
    renderRightDrawer();
  }

  window.UPSELF = {
    init() {
      syncLoadTokens();
      restoreWeatherCache();
      window.addEventListener("storage", e => {
        if (!api.online && e.key === TOKEN_STORAGE_KEY) {
          syncLoadTokens();
          if (state.membership.tokenCode) {
            const cur = DATA.adminTokens.find(t => t.code === state.membership.tokenCode);
            if (!cur || cur.status === "revoked") {
              state.membership = { tier: "FREE", tokenCode: null, kind: "免费基础版", durationLabel: "未订阅" };
              state.wallpaper.enabled = false;
              showToast("⚠️ 管理员已在后台吊销您的令牌，会员特权已实时收回");
            }
          }
          renderAll();
        }
      });
      renderAll();
      this.startVideoTicker();
      connect();

      let wheelLock = false;
      const vp = document.getElementById("feedViewport");
      vp.addEventListener("wheel", e => {
        const nonFeed = ["wardrobe", "mediahub", "admin"].includes(state.activeChannel) ||
          state.customMenus.some(m => m.id === state.activeChannel && m.group === "asset");
        if (nonFeed) return;
        if (Math.abs(e.deltaY) < 28 || wheelLock) return;
        wheelLock = true;
        this.stepFeed(e.deltaY > 0 ? 1 : -1);
        setTimeout(() => { wheelLock = false; }, 420);
      }, { passive: true });

      window.addEventListener("keydown", e => {
        if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
        if (e.key === "ArrowDown") { e.preventDefault(); this.stepFeed(1); }
        else if (e.key === "ArrowUp") { e.preventDefault(); this.stepFeed(-1); }
      });
    },

    // 1. 深黑 / 白天双模式换肤
    toggleTheme() {
      state.theme = state.theme === "dark" ? "light" : "dark";
      scheduleSave("profile");
      applyThemeAndWallpaperDOM();
      showToast(state.theme === "light" ? "☀️ 已切换为「纯净白天模式」" : "🌙 已切换为「深黑曜石模式」");
    },

    // 2. 会员自定义背景图管理（含非会员令牌权限拦截）
    openWallpaperEntry() {
      if (!isVipOrPro()) {
        showToast("🔒 自定义背景图为订阅会员（VIP / PRO）专属权益，请先输入或体验激活订阅令牌！");
        this.openModal("redeemTokenModal");
        return;
      }
      this.renderWallpaperModalContent();
      this.openModal("wallpaperModal");
    },

    renderWallpaperModalContent() {
      const grid = document.getElementById("wpPresetGrid");
      if (grid) {
        grid.innerHTML = DATA.wallpaperPresets.map(wp => `
          <div class="wp-thumb ${state.wallpaper.cssBg === wp.cssBg && state.wallpaper.enabled ? "active" : ""}"
               style="background-image:${wp.cssBg};"
               onclick="UPSELF.selectPresetWallpaper('${wp.id}')">
            ${wp.name}
          </div>
        `).join("");
      }
      const opLabel = document.getElementById("wpOpacityVal");
      if (opLabel) opLabel.textContent = Math.round(state.wallpaper.opacity * 100) + "%";
    },

    selectPresetWallpaper(wpId) {
      const wp = DATA.wallpaperPresets.find(x => x.id === wpId);
      if (!wp) return;
      state.wallpaper.enabled = true;
      state.wallpaper.mode = "preset";
      state.wallpaper.cssBg = wp.cssBg;
      scheduleSave("wallpaper");
      applyThemeAndWallpaperDOM();
      this.renderWallpaperModalContent();
      showToast(`🖼️ 已应用会员专属背景：「${wp.name}」`);
    },

    onLocalWallpaperFile(inputEl) {
      const file = inputEl.files && inputEl.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = e => {
        state.wallpaper.enabled = true;
        state.wallpaper.mode = "upload";
        state.wallpaper.imageUrl = e.target.result;
        scheduleSave("wallpaper");
        applyThemeAndWallpaperDOM();
        showToast(`🖼️ 已成功加载本地自定义背景图：${file.name}`);
      };
      reader.readAsDataURL(file);
    },

    applyUrlWallpaper() {
      const url = document.getElementById("wpCustomUrlInput").value.trim();
      if (!url) {
        showToast("请输入有效的图片 URL 地址");
        return;
      }
      state.wallpaper.enabled = true;
      state.wallpaper.mode = "upload";
      state.wallpaper.imageUrl = url;
      scheduleSave("wallpaper");
      applyThemeAndWallpaperDOM();
      showToast("🖼️ 已应用网络自定义背景图！");
    },

    updateWallpaperOpacity(val) {
      state.wallpaper.opacity = Number(val) / 100;
      scheduleSave("wallpaper");
      const opLabel = document.getElementById("wpOpacityVal");
      if (opLabel) opLabel.textContent = val + "%";
      applyThemeAndWallpaperDOM();
    },

    clearWallpaper() {
      state.wallpaper.enabled = false;
      scheduleSave("wallpaper");
      applyThemeAndWallpaperDOM();
      this.renderWallpaperModalContent();
      showToast("已恢复默认纯净纯色背景");
    },

    // 3. 管理员后台签发、核销、吊销临时令牌与长期令牌
    onAdminDurationChange(raw) {
      const parts = raw.split("|");
      const tierSel = document.getElementById("adminTokenTier");
      const priceInp = document.getElementById("adminTokenPrice");
      if (tierSel && parts[2]) tierSel.value = parts[2];
      if (priceInp && parts[3]) priceInp.value = parts[3];
    },

    async loginAdmin() {
      if (!await api.loadAdmin(true)) showToast(api.lastError || "管理员登录失败");
      renderCenterStage();
    },

    async submitInlineAdminKey() {
      api.setAdminKey(document.getElementById("appInlineAdminKey").value);
      const summary = await api.loadAdmin(false);
      showToast(summary ? "管理员已登录" : api.lastError || "管理员密钥无效");
      renderCenterStage();
    },

    async issueNewAdminToken() {
      const durVal = document.getElementById("adminTokenDuration").value.split("|");
      const isLong = durVal[0] === "LONG";
      const durationLabel = durVal[1];
      const tier = document.getElementById("adminTokenTier").value;
      const price = Number(document.getElementById("adminTokenPrice").value) || 0;
      const note = document.getElementById("adminTokenNote").value.trim() || "管理员后台手动签发订阅客户";
      if (await api.ready) {
        const inlineKey = document.getElementById("appInlineAdminKey")?.value.trim();
        if (inlineKey) api.setAdminKey(inlineKey);
        const issued = await api.issue(durVal, tier, price, note);
        showToast(issued ? `已签发 ${issued.code}` : api.lastError || "签发失败，请先完成管理员密钥验证");
        return renderCenterStage();
      }

      const rand = Math.random().toString(36).substring(2, 8).toUpperCase();
      const prefix = isLong ? "UP-LONG" : "UP-TMP";
      const code = `${prefix}-${tier}-${rand}`;

      const now = new Date();
      const timeStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")} ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

      DATA.adminTokens.unshift({
        code,
        kind: isLong ? "长期令牌" : "临时令牌",
        durationLabel,
        tier,
        price,
        status: "unused",
        note,
        createdAt: timeStr
      });
      syncSaveTokens();

      document.getElementById("adminTokenNote").value = "";
      showToast(`🔑 已成功签发${isLong ? "长期" : "临时"}令牌：${code}（可复制发给付费用户或点击一键代入测试）`);
      renderCenterStage();
    },

    copyTokenCode(code) {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(code).catch(() => {});
      }
      showToast(`📋 已复制令牌码 ${code}，可发送给订阅用户进行核销！`);
    },

    async redeemTokenFromModal() {
      const code = document.getElementById("userRedeemInput").value.trim().toUpperCase();
      if (!code) {
        showToast("请粘贴管理员提供的临时令牌或长期令牌码");
        return;
      }
      const ok = await this.redeemTokenByCode(code);
      if (ok) {
        document.getElementById("userRedeemInput").value = "";
        this.closeModal("redeemTokenModal");
      }
    },

    async redeemTokenByCode(code) {
      if (await api.ready) {
        const record = await api.redeem(code);
        if (!record) { showToast("核销失败，请确认令牌未过期、未使用且未吊销"); return false; }
        if (api.summary) await api.loadAdmin();
        await restoreMembership(true);
        showToast(`已激活 ${record.tier}`);
        return true;
      }
      syncLoadTokens();
      const record = DATA.adminTokens.find(t => t.code.toUpperCase() === code.toUpperCase());
      if (!record) {
        showToast("❌ 令牌无效或不存在，请核对管理员发放的令牌码");
        return false;
      }
      if (record.status === "revoked") {
        showToast("🚫 该令牌已过期或已被管理员吊销，无法激活");
        return false;
      }

      // 将之前占用的令牌恢复或保持，激活当前新令牌
      record.status = "active";
      syncSaveTokens();
      state.membership = {
        tier: record.tier,
        tokenCode: record.code,
        kind: record.kind,
        durationLabel: record.durationLabel
      };

      const unlockMsg = record.tier === "PRO"
        ? "已解锁【自定义背景图 + 左侧三大菜单分组自定义添加】全部特权！"
        : "已解锁【会员自定义背景图】特权！（升级 PRO 令牌可解锁自定义添加菜单）";

      showToast(`🎉 令牌核销成功！当前身份：${record.tier}（${record.kind} · ${record.durationLabel}），${unlockMsg}`);
      renderAll();
      return true;
    },

    async revokeAdminToken(code) {
      if (await api.ready) {
        if (!await api.revoke(code)) {
          showToast(api.lastError || "吊销失败，请确认管理员登录");
          return renderCenterStage();
        }
        await restoreMembership();
        return renderAll();
      }
      const record = DATA.adminTokens.find(t => t.code === code);
      if (!record) return;
      record.status = "revoked";
      syncSaveTokens();

      if (state.membership.tokenCode === code) {
        state.membership = { tier: "FREE", tokenCode: null, kind: "免费基础版", durationLabel: "未订阅" };
        state.wallpaper.enabled = false;
        showToast(`⚠️ 令牌 ${code} 已被吊销，当前账号已实时降级回免费基础版，背景特权已自动收回`);
      } else {
        showToast(`🚫 已吊销作废令牌：${code}`);
      }
      renderAll();
    },

    // 4. PRO 用户专属：碎片化 / 长期 / 个人资产三大分组自定义添加菜单
    requestAddCustomMenu(groupKey) {
      if (!isPro()) {
        const reason = state.membership.tier === "VIP"
          ? "您当前为 VIP 会员，自定义添加「碎片化 / 长期 / 个人资产」菜单为 PRO 专业版专属功能，请激活长期/PRO 令牌升级！"
          : "自定义添加「碎片化 / 长期 / 个人资产」专属菜单为 PRO 令牌用户特权，请先输入 PRO 订阅令牌激活！";
        showToast("👑 " + reason);
        this.openModal("redeemTokenModal");
        return;
      }
      document.getElementById("customMenuGroupSelect").value = groupKey;
      this.onCustomMenuGroupChange(groupKey);
      this.openModal("addCustomMenuModal");
    },

    onCustomMenuGroupChange(groupKey) {
      const mediaOptRow = document.getElementById("customMenuMediaRow");
      if (mediaOptRow) {
        mediaOptRow.style.display = groupKey === "long" ? "flex" : "none";
      }
    },

    async confirmCreateCustomMenu() {
      if (!isPro()) return;
      const group = document.getElementById("customMenuGroupSelect").value;
      const icon = document.getElementById("customMenuIconSelect").value;
      const name = document.getElementById("customMenuNameInput").value.trim();
      const source = document.getElementById("customMenuSourceInput").value.trim() || "自选小红书/B站信任博主精选";
      const desc = document.getElementById("customMenuDescInput").value.trim() || "围绕个人核心目标定制的专属进化模块";
      const needMedia = document.getElementById("customMenuNeedMedia").checked;

      if (!name) {
        showToast("请输入自定义菜单频道的名称");
        return;
      }

      const newId = "pro_" + Date.now();

      if (group === "short") {
        state.customMenus.push({
          id: newId,
          group: "short",
          icon,
          label: name,
          badge: "PRO",
          badgeCls: "pro-tag",
          isCustom: true,
          cards: [
            {
              id: "cs_" + Date.now(),
              menuId: newId,
              channel: "custom_short",
              icon,
              title: `【${name}】${desc}`,
              sourceLabel: source,
              creatorId: "c1",
              likes: 520,
              desc: `由 PRO 自定义频道引擎结合今日实时气象与您信任的「${source}」生成的高效碎片化执行卡。`,
              tags: [`#${name}`, "#PRO专属定制", `#${source.slice(0, 10)}`],
              steps: [
                `1. 场景触发：结合今日日程与当前季节状态，3分钟快速检查【${name}】核心要点`,
                `2. 参考标准：严格遵循信任信源（${source}）提炼的极简高口碑清单执行`,
                `3. 复盘沉淀：右侧一键打卡记录今日体感，持续迭代个人最佳方案`
              ]
            }
          ]
        });
      } else if (group === "long") {
        // 动态注册进长期学习引擎，并可选无缝接入「月度自媒体工作台」！
        DATA.longTermModules[newId] = {
          id: newId,
          num: 11 + state.customMenus.length,
          name: name,
          needMonthlyMedia: needMedia,
          defaultLang: "中文实战 + 一手精选资料",
          langOptions: ["中文深度实战信源", "英文一手原版资料", "中英双语混合"],
          creatorId: "c7",
          courseTitle: `PRO 专属定制：《${name} — 基于 ${source.slice(0, 14)} 的 30 天系统进阶课》`,
          stages: [
            `阶段一 (Day 1-10)：建立【${name}】底层框架与最小每日行动习惯`,
            `阶段二 (Day 11-20)：围绕「${desc.slice(0, 18)}」开展刻意练习与案例拆解`,
            `阶段三 (Day 21-30)：完成阶段性实战检验${needMedia ? "并输出本月自媒体深度复盘总结" : "与个人体系沉淀"}`
          ],
          todayMicroLesson: {
            day: 15,
            duration: "20 分钟",
            title: `Day 15 微课：【${name}】核心方法论拆解与今日 15 分钟落地微行动`,
            keyPoints: [
              `核心原则（源自 ${source}）：${desc}`,
              `避坑指南：拒绝一上来追求完美主义囤积资料，每天完成 1 个最小可验证闭环。`,
              `今日打卡任务：完成今日 15 分钟专项练习，并在右侧写下 1 句实战复盘笔记。`
            ]
          },
          sampleNotes: [
            `Day 01：通过 PRO 自定义菜单创建了【${name}】专属 30 天学习计划。`,
            `Day 08：按 ${source} 的框架完成了第一周核心概念实操，渐入佳境。`
          ]
        };
        state.checkInDaysByModule[newId] = [1, 3, 5, 8, 11, 14];
        state.customMenus.push({
          id: newId,
          group: "long",
          icon,
          label: name,
          badge: needMedia ? "月更" : "PRO",
          badgeCls: needMedia ? "media" : "pro-tag",
          isCustom: true
        });
      } else {
        state.customMenus.push({
          id: newId,
          group: "asset",
          icon,
          label: name,
          badge: "PRO",
          badgeCls: "pro-tag",
          isCustom: true,
          desc,
          items: [
            { title: `${name} · 核心精选条目 #1`, tag: source.slice(0, 8), date: "2026-12-14", note: desc },
            { title: `${name} · 进阶配置/清单 #2`, tag: "长期复利资产", date: "2026-12-14", note: "PRO 用户可随时点击右上角按钮在此资产库沉淀新条目。" }
          ]
        });
      }

      const menu = state.customMenus.at(-1);
      Object.assign(menu, { sourceLabel: source, desc });
      if (api.online && !await api.saveMenu(menu, DATA.longTermModules[newId])) {
        state.customMenus = state.customMenus.filter(item => item.id !== newId);
        delete DATA.longTermModules[newId];
        return showToast("频道未保存，请检查 PRO 权限");
      }
      if (api.online && group === "long") {
        state.checkInDaysByModule[newId] = [];
        DATA.longTermModules[newId].sampleNotes = [];
      }
      document.getElementById("customMenuNameInput").value = "";
      document.getElementById("customMenuDescInput").value = "";
      this.closeModal("addCustomMenuModal");
      state.activeChannel = newId;
      state.feedIndex = 0;
      showToast(`👑 已在左侧导航成功创建 PRO 专属频道：「${icon} ${name}」！`);
      renderAll();
    },

    async deleteCustomMenu(menuId) {
      if (api.online && !await api.request(`core/custom-menus/${encodeURIComponent(menuId)}`, undefined, "DELETE")) return showToast("删除失败");
      state.customMenus = state.customMenus.filter(m => m.id !== menuId);
      if (DATA.longTermModules[menuId]) {
        delete DATA.longTermModules[menuId];
      }
      if (state.activeChannel === menuId) {
        state.activeChannel = "recommend";
      }
      showToast("已移除该自定义频道");
      renderAll();
    },

    addCardToCustomShort(menuId) {
      const menu = state.customMenus.find(m => m.id === menuId);
      if (!menu) return;
      const idx = menu.cards.length + 1;
      menu.cards.unshift({
        id: "cs_" + Date.now(),
        menuId,
        channel: "custom_short",
        icon: menu.icon,
        title: `【${menu.label}】进阶碎片化执行卡 #${idx}（滚轮上下滑动切换）`,
        sourceLabel: "PRO 自定义扩展源",
        creatorId: "c2",
        likes: 128,
        desc: "在碎片化时间 3 分钟快速对齐执行标准，保持全天候高能量状态。",
        tags: [`#${menu.label}`, `#第${idx}张灵感卡`],
        steps: [
          "1. 快速检视当前状态与目标差距",
          "2. 执行今日最关键的 1 个微动作并完成右侧打卡连胜"
        ]
      });
      state.feedIndex = 0;
      showToast(`✅ 已为「${menu.label}」新增第 ${idx} 张抖音式滑动卡片！`);
      if (api.online) api.saveMenu(menu);
      renderCenterStage();
    },

    promptAddCustomAssetItem(menuId) {
      const menu = state.customMenus.find(m => m.id === menuId);
      if (!menu) return;
      const n = menu.items.length + 1;
      menu.items.unshift({
        title: `${menu.label} · 新增资产记录 #${n}`,
        tag: "PRO 新增归档",
        date: "2026-12-14",
        note: "通过个人数字资产中心沉淀的高价值条目，随时复盘查阅。"
      });
      showToast(`✅ 已向「${menu.label}」新增一条个人资产记录！`);
      if (api.online) api.saveMenu(menu);
      renderCenterStage();
    },

    // 原有核心频道方法
    switchChannel(ch) {
      state.activeChannel = ch;
      state.feedIndex = 0;
      state.activeSwatchIdx = 0;
      state.customGarmentOverride = null;
      renderAll();
    },

    setRecommendDomain(domain) {
      state.recommendDomainFilter = domain;
      state.recommendCreatorId = "ALL";
      state.feedIndex = 0;
      state.videoProgress = 22;
      state.videoActiveHighlightIdx = 0;
      renderAll();
    },

    selectRecommendCreator(cid) {
      state.recommendCreatorId = cid;
      state.feedIndex = 0;
      state.videoProgress = 18;
      state.videoActiveHighlightIdx = 0;
      if (cid !== "ALL") {
        const c = getCreator(cid);
        showToast(`📺 已切换展示【${c.platform} @${c.name} (${c.domain})】最近发布的 5 个视频`);
      }
      renderAll();
    },

    selectFeedCardIndex(idx) {
      state.slideDir = idx >= state.feedIndex ? "down" : "up";
      state.feedIndex = idx;
      state.videoProgress = 15;
      state.videoActiveHighlightIdx = 0;
      state.videoPlaying = true;
      renderCenterStage();
    },

    toggleVideoPlay() {
      state.videoPlaying = !state.videoPlaying;
      renderCenterStage();
    },

    cycleVideoSpeed() {
      const speeds = [1.0, 1.25, 1.5, 2.0];
      const next = speeds[(speeds.indexOf(state.videoSpeed) + 1) % speeds.length];
      state.videoSpeed = next;
      showToast(`⏩ 视频播放倍速已切换为 ${next}x`);
      renderCenterStage();
    },

    jumpVideoHighlight(hIdx) {
      state.videoActiveHighlightIdx = hIdx;
      state.videoProgress = Math.min(92, 18 + hIdx * 32);
      state.videoPlaying = true;
      renderCenterStage();
    },

    scrubVideo(evt, trackEl) {
      const rect = trackEl.getBoundingClientRect();
      const pct = Math.max(2, Math.min(98, Math.round(((evt.clientX - rect.left) / rect.width) * 100)));
      state.videoProgress = pct;
      state.videoActiveHighlightIdx = pct < 35 ? 0 : pct < 70 ? 1 : 2;
      renderCenterStage();
    },

    startVideoTicker() {
      clearInterval(state.videoTickTimer);
      state.videoTickTimer = setInterval(() => {
        if (state.activeChannel !== "recommend" || !state.videoPlaying) return;
        state.videoProgress = (state.videoProgress + 1.5 * state.videoSpeed);
        if (state.videoProgress >= 100) state.videoProgress = 5;
        const bar = document.getElementById("dyVideoProgressFill");
        if (bar) bar.style.width = state.videoProgress + "%";
      }, 800);
    },

    switchGender(g) {
      scheduleSave("profile");
      const preset = DATA.genderPresets[g];
      if (preset) {
        state.body = Object.assign({}, preset);
      } else {
        state.body.gender = g;
      }
      window.UpselfAvatar3D.updateConfig(state.body, null);
      this.syncBodyModalInputs();
      showToast(`⚧ 已切换为【${g}生数字分身】预设三维与代谢公式，3D 试衣体态与热量配比已同步更新！`);
      renderAll();
    },

    refreshAutoWeather,

    async changeWeather(weatherId) {
      const prevId = state.weatherId;
      const select = document.getElementById("weatherSelect");
      if (weatherId === "custom_city") {
        const input = (prompt("请输入城市名称获取当地实时天气（如：武汉、长沙、西安）：") || "").trim();
        if (!input || new TextEncoder().encode(input).length > 80 || input.toLowerCase() === "auto") {
          select.value = prevId;
          if (input) showToast("请输入不超过 80 字节的有效城市名称");
          return;
        }
        weatherId = "city:" + input;
      }

      ++weatherRequest;
      weatherLoading = false;
      weatherFetchFailed = false;
      state.weatherId = weatherId;
      state.feedIndex = 0;
      state.customGarmentOverride = null;
      if (weatherId === "auto_live") state.liveWeather = state.autoCityWeather;
      else if (weatherId !== prevId) state.liveWeather = null;
      saveWeatherCache();
      if (weatherId === "auto_live" || weatherId.startsWith("city:")) {
        const live = await refreshAutoWeather();
        if (live === undefined) return;
        if (!live) return showToast("暂时无法获取所选城市的天气");
      } else {
        renderAll();
      }
      const w = getWeather();
      const condition = w.source === "seasonal" ? `${w.condition}·季节估算` : w.condition;
      showToast(`🌤️ 已切换至【${w.city} · ${w.season} ${w.temp}°C ${condition}】，全站穿搭/衣橱/护肤/健身已自动重算！`);
    },

    onSearch(val) {
      state.searchQuery = val;
      state.feedIndex = 0;
      renderCenterStage();
    },

    setFilter(key, val) {
      state[key] = val;
      state.feedIndex = 0;
      state.activeSwatchIdx = 0;
      if (key === "fitnessStyleFilter") {
        showToast(`🏋️ 健身与饮食目标已同步切换为：${val}`);
      }
      renderAll();
    },

    resetFilters() {
      state.searchQuery = "";
      state.outfitStyleFilter = "全部";
      state.outfitBrandFilter = "全部";
      state.skincareTierFilter = "全部";
      state.fitnessStyleFilter = "力量塑形";
      const sInput = document.getElementById("globalSearchInput");
      if (sInput) sInput.value = "";
      renderAll();
    },

    stepFeed(delta) {
      const cards = getFeedCards();
      if (cards.length <= 1) {
        showToast("当前筛选条件下共 1 张精选卡片，可切换频道或新增卡片查看更多");
        return;
      }
      state.slideDir = delta > 0 ? "down" : "up";
      state.feedIndex = (state.feedIndex + delta + cards.length) % cards.length;
      state.activeSwatchIdx = 0;
      state.customGarmentOverride = null;
      renderCenterStage();
    },

    selectSwatch(idx) {
      state.activeSwatchIdx = idx;
      state.customGarmentOverride = null;
      renderCenterStage();
    },

    toggleSpin() {
      const spinning = window.UpselfAvatar3D.toggleAutoSpin();
      showToast(spinning ? "🔄 已开启 3D 模型自动旋转展示" : "⏸️ 已暂停自动旋转，可鼠标拖拽查看细节");
    },

    updateBody(field, val) {
      state.body[field] = Number(val);
      scheduleSave("profile");
      window.UpselfAvatar3D.updateConfig(state.body, null);
      renderTopbar();
      renderRightDrawer();
      const modalOpen = document.getElementById("bodyModal").classList.contains("open");
      if (modalOpen) this.syncBodyModalInputs();
      if (state.activeChannel === "diet") renderCenterStage();
    },

    syncBodyModalInputs() {
      const b = state.body;
      ["height", "weight", "chest", "waist", "hip", "age"].forEach(k => {
        const el = document.getElementById("lbl_" + k);
        if (el) el.textContent = b[k];
        const inp = document.getElementById("inp_" + k);
        if (inp) inp.value = b[k];
      });
      const btnF = document.getElementById("modalGenderF");
      const btnM = document.getElementById("modalGenderM");
      if (btnF && btnM) {
        btnF.classList.toggle("active", b.gender === "女");
        btnM.classList.toggle("active", b.gender === "男");
      }
    },

    toggleLike(id) {
      state.likedIds[id] = !state.likedIds[id];
      if (api.online && state.likedIds[id]) api.request("interact/action", { targetId: id, action: "like" });
      if (state.likedIds[id]) showToast("❤️ 已标记喜欢，Go 推荐流将为您加权同风格内容");
      renderCenterStage();
    },

    toggleSave(id) {
      state.savedIds[id] = !state.savedIds[id];
      if (api.online && state.savedIds[id]) api.request("interact/action", { targetId: id, action: "save" });
      showToast(state.savedIds[id] ? "⭐ 已收入个人精选清单" : "已取消收藏");
      renderCenterStage();
    },

    quickCheckCard(id) {
      if (!state.checkedIds[id]) {
        state.checkedIds[id] = true;
        state.streakDays += 1;
        showToast(`✅ 今日进化打卡成功！连续打卡连胜升至 ${state.streakDays} 天 🔥`);
      } else {
        state.checkedIds[id] = false;
        state.streakDays -= 1;
      }
      renderTopbar();
      renderCenterStage();
    },

    saveCardToWardrobe(cardId) {
      const card = DATA.outfitCards.find(c => c.id === cardId);
      if (!card) return;
      const newName = `${card.brand} ${card.style}${card.fabric}主打款`;
      if (!DATA.wardrobe.some(w => w.name === newName)) {
        DATA.wardrobe.unshift({
          id: "w_" + Date.now(),
          name: newName,
          category: card.garment3D.hasOuter ? "外套" : "中层",
          brand: card.brand,
          fabric: card.fabric,
          style: card.style,
          seasons: [card.season, "春季"],
          color: card.garment3D.outerColor,
          colorName: "博主同款色"
        });
        if (api.online) api.request("core/wardrobe", DATA.wardrobe[0]);
      }
      state.savedIds[cardId] = true;
      showToast(`🧥 已将「${newName}」存入个人数字衣橱！`);
      renderCenterStage();
    },

    previewWardrobeOn3D() {
      const w = getWeather();
      const matched = DATA.wardrobe.filter(item => item.seasons.includes(w.season));
      const outer = matched.find(i => i.category === "外套");
      const mid = matched.find(i => i.category === "中层");
      const inner = matched.find(i => i.category === "内搭") || DATA.wardrobe[2];
      const pants = matched.find(i => i.category === "下装") || DATA.wardrobe[3];

      state.activeChannel = "outfit";
      state.feedIndex = 0;
      state.customGarmentOverride = {
        hasOuter: !!outer,
        hasMid: !!mid,
        outerColor: outer ? outer.color : "#2b303a",
        midColor: mid ? mid.color : inner.color,
        innerColor: inner.color,
        pantsColor: pants.color
      };
      showToast(`🧍 已将您个人衣橱的【${w.season}今日搭配】实时穿上 3D 数字分身！`);
      renderAll();
    },

    addCustomCloth() {
      const name = document.getElementById("newClothName").value.trim();
      const cat = document.getElementById("newClothCat").value;
      const brand = document.getElementById("newClothBrand").value.trim() || "优衣库";
      const fabric = document.getElementById("newClothFabric").value;
      const season = document.getElementById("newClothSeason").value;
      const color = document.getElementById("newClothColor").value;

      if (!name) {
        showToast("请输入衣物名称");
        return;
      }
      DATA.wardrobe.unshift({
        id: "w_" + Date.now(),
        name,
        category: cat,
        brand,
        fabric,
        style: "Clean Fit",
        seasons: [season, "秋季"],
        color,
        colorName: "自定义色"
      });
      if (api.online) api.request("core/wardrobe", DATA.wardrobe[0]);
      this.closeModal("addClothModal");
      showToast(`✅ 已成功将「${name}」加入个人衣橱并参与今日天气 OOTD 计算！`);
      renderAll();
    },

    startRestTimer(sec) {
      clearInterval(state.timerInterval);
      state.completedSets += 1;
      state.timerRemaining = sec;
      showToast(`💪 第 ${state.completedSets} 组完成！开始 ${sec} 秒组间恢复倒计时`);
      renderCenterStage();

      state.timerInterval = setInterval(() => {
        state.timerRemaining -= 1;
        const el = document.getElementById("fitnessTimerReadout");
        if (state.timerRemaining <= 0) {
          clearInterval(state.timerInterval);
          state.timerRemaining = 0;
          if (el) el.textContent = "🔔 休息结束！请开始下一组";
          showToast("🔔 组间休息结束，准备下一组发力！");
        } else if (el) {
          el.textContent = `${state.timerRemaining}s 休息恢复中...`;
        }
      }, 1000);
    },

    async submitLongTermCheckIn(modKey) {
      const m = DATA.longTermModules[modKey];
      const noteEl = document.getElementById("quickNoteInput");
      const noteVal = noteEl ? noteEl.value.trim() : "";
      if (!state.checkInDaysByModule[modKey]) state.checkInDaysByModule[modKey] = [];
      const arr = state.checkInDaysByModule[modKey];
      const day = today();
      if (api.online) {
        const saved = await api.request(`core/courses/${modKey}/checkin`, { dayNum: day, note: noteVal });
        if (!saved) return showToast("打卡保存失败，请重试");
        applyCourse(saved);
        const action = await api.request("interact/action", { targetId: modKey, action: "checkin" });
        if (action) state.streakDays = action.streak;
      } else if (!arr.includes(day)) {
        arr.push(day);
        state.streakDays += 1;
      }
      if (!api.online && noteVal) {
        m.sampleNotes.unshift(`Day ${day}：${noteVal}`);
      }
      state.checkedIds["lt_" + modKey] = true;
      showToast(`🎉 【${m.name}】Day ${day} 打卡成功！`);
      renderAll();
    },

    openCourseModal(modKey) {
      const m = DATA.longTermModules[modKey];
      if (!m) return;
      document.getElementById("courseTargetModKey").value = modKey;
      document.getElementById("courseModalTitle").textContent = `✨ AI 自动生成学习课程与打卡计划 — ${m.name}`;
      const langSel = document.getElementById("courseLangSelect");
      langSel.innerHTML = m.langOptions.map(l => `<option value="${l}">${l}</option>`).join("");
      this.openModal("courseModal");
    },

    async generateAICourse() {
      const modKey = document.getElementById("courseTargetModKey").value;
      const lang = document.getElementById("courseLangSelect").value;
      const customSource = document.getElementById("courseCustomInput").value.trim() || "自选 B站/小红书信任博主精选合集";
      const m = DATA.longTermModules[modKey];
      if (!m) return;

      if (api.online) {
        const course = await api.request("core/courses/generate", { moduleKey: modKey, lang, source: customSource });
        if (!course) return showToast("建课失败，请重试");
        applyCourse(course);
        this.closeModal("courseModal");
        return renderAll();
      }
      m.defaultLang = lang;
      m.courseTitle = `基于「${customSource.slice(0, 18)}」定制的 30 天渐进式微课`;
      if (m.todayMicroLesson) {
        m.todayMicroLesson.title = `Day 15 定制微课（${lang}）：提炼自《${customSource.slice(0, 16)}》的核心框架与行动清单`;
      }
      this.closeModal("courseModal");
      showToast(`🤖 AI 已基于【${lang} + ${customSource.slice(0, 12)}】重新生成 30 天课程大纲与打卡表！`);
      renderAll();
    },

    jumpToMedia(modKey) {
      state.mediaSelectedModule = modKey;
      state.activeChannel = "mediahub";
      renderAll();
    },

    selectMediaModule(modKey) {
      state.mediaSelectedModule = modKey;
      renderCenterStage();
    },

    setMediaFormat(fmt) {
      state.mediaDraftFormat = fmt;
      renderCenterStage();
    },

    copyMediaDraft() {
      const el = document.getElementById("generatedMediaDraft");
      if (el && navigator.clipboard) {
        navigator.clipboard.writeText(el.value).catch(() => {});
      }
      showToast("📋 已复制完整排版文稿！可直接前往小红书 / 抖音 / 公众号粘贴发布");
    },

    async confirmMediaPublish() {
      const link = document.getElementById("pubLinkInput").value.trim() || "https://www.xiaohongshu.com/explore/upself-month-note";
      if (api.online && !await api.request("core/media/publish-link", { moduleKey: state.mediaSelectedModule, draftFormat: state.mediaDraftFormat, publishedUrl: link })) return showToast("请检查发布链接");
      state.mediaPublishedLinks[state.mediaSelectedModule] = link;
      showToast("🏅 恭喜完成本月费曼输出闭环！「知行合一」月度金章已点亮！");
      renderAll();
    },

    toggleCreatorTrust(cid) {
      const c = DATA.creators.find(x => x.id === cid);
      if (c) {
        c.trusted = !c.trusted;
        showToast(`${c.trusted ? "✅ 已启用" : "⏸️ 已暂停"} ${c.platform}@${c.name} 的推荐权重`);
        renderAll();
        this.renderCreatorModalList();
      }
    },

    async importCreatorUrl() {
      const url = document.getElementById("creatorUrlInput").value.trim();
      const name = document.getElementById("creatorNameInput").value.trim();
      const domain = document.getElementById("creatorDomainSelect").value;
      if (!url && !name) {
        showToast("请粘贴抖音 / B站 / 小红书博主链接或名称");
        return;
      }
      if (api.online) {
        const result = await api.request("crawler/parse-creator", { url, name, domain });
        if (!result) return showToast("请输入支持的抖音、B站或小红书主页链接");
        DATA.creators = [result.creator, ...DATA.creators.filter(item => item.id !== result.creator.id)];
        DATA.creatorVideosMap[result.creator.id] = result.videos;
        this.renderCreatorModalList();
        showToast("已导入博主及 5 条示例视频");
        return renderAll();
      }
      let platform = "小红书";
      let platCode = "xhs";
      if (url.includes("bilibili") || url.includes("b23.tv")) { platform = "B站"; platCode = "bilibili"; }
      else if (url.includes("douyin")) { platform = "抖音"; platCode = "douyin"; }

      const finalName = name || (platform + "新导入精选博主");
      const newCid = "c_" + Date.now();
      DATA.creators.unshift({
        id: newCid,
        name: finalName,
        platform,
        platCode,
        domain,
        avatar: finalName[0],
        trusted: true,
        desc: "由 Go 并发解析池实时提取主页元数据入库"
      });
      // 自动同步拉取该新订阅博主最近 5 个视频入库！
      DATA.creatorVideosMap[newCid] = [1, 2, 3, 4, 5].map(n => ({
        vid: `v_${newCid}_${n}`,
        title: `【${domain}精选 #${n}】@${finalName} 最新高赞实战干货拆解与避坑指南`,
        ago: n === 1 ? "刚刚更新" : `${n}天前`,
        sortMin: n * 40,
        duration: `0${5 + n}:30`,
        views: `${(16 - n * 2).toFixed(1)}万`,
        targetChannel: "outfit",
        highlights: ["00:50 核心方法论总览", "03:20 实操落地步骤拆解"]
      }));
      document.getElementById("creatorUrlInput").value = "";
      document.getElementById("creatorNameInput").value = "";
      showToast(`🚀 Go 协程解析成功！已将【${platform} @${finalName}】加入「${domain}」信任源`);
      this.renderCreatorModalList();
      renderAll();
    },

    renderCreatorModalList() {
      const box = document.getElementById("creatorModalList");
      if (!box) return;
      box.innerHTML = DATA.creators.map(c => `
        <div style="display:flex;justify-content:space-between;align-items:center;padding:9px 12px;background:var(--bg-subbox);border-radius:9px;border:1px solid var(--border-subtle);">
          <div>
            <div style="font-size:13px;font-weight:700;">[${c.platform}] @${c.name} <span class="nav-badge hot">${c.domain}</span></div>
            <div style="font-size:11.5px;color:var(--text-secondary);margin-top:2px;">${c.desc}</div>
          </div>
          <input type="checkbox" ${c.trusted ? "checked" : ""} onchange="UPSELF.toggleCreatorTrust('${c.id}')" style="width:17px;height:17px;accent-color:#fe2c55;cursor:pointer;" />
        </div>
      `).join("");
    },

    toggleDrawer() {
      state.drawerOpen = !state.drawerOpen;
      renderFilterBar();
      renderRightDrawer();
    },

    openModal(id) {
      if (id === "creatorModal") this.renderCreatorModalList();
      if (id === "bodyModal") this.syncBodyModalInputs();
      document.getElementById(id).classList.add("open");
    },

    closeModal(id) {
      document.getElementById(id).classList.remove("open");
    }
  };

  window.addEventListener("DOMContentLoaded", () => window.UPSELF.init());
})();
