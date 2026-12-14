// UPSELF (独自成长) — 零依赖参数化 3D 人体（支持男/女双性别体态切换）与分层穿搭实时渲染引擎
(function () {
  function hexToRgb(hex) {
    const clean = (hex || "#334155").replace("#", "");
    const num = parseInt(clean.length === 3 ? clean.split("").map(c => c + c).join("") : clean, 16);
    return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
  }

  function shadeColor(rgb, light, sheenType) {
    let spec = 0;
    if (sheenType === "poly") spec = Math.pow(Math.max(0, light), 8) * 58;
    else if (sheenType === "wool") spec = Math.pow(Math.max(0, light), 3) * 18;
    else spec = Math.pow(Math.max(0, light), 5) * 26;

    const factor = 0.36 + 0.68 * Math.max(0, light);
    const r = Math.min(255, Math.round(rgb.r * factor + spec));
    const g = Math.min(255, Math.round(rgb.g * factor + spec));
    const b = Math.min(255, Math.round(rgb.b * factor + spec));
    return `rgb(${r},${g},${b})`;
  }

  function buildLoftMesh(rings, colorHex, sheen, openFrontAngle) {
    const faces = [];
    const segs = 20;
    const rgb = hexToRgb(colorHex);

    for (let i = 0; i < rings.length - 1; i++) {
      const r1 = rings[i];
      const r2 = rings[i + 1];
      for (let s = 0; s < segs; s++) {
        const a1 = (s / segs) * Math.PI * 2;
        const a2 = ((s + 1) / segs) * Math.PI * 2;
        const midA = (a1 + a2) * 0.5;

        if (openFrontAngle) {
          const distFromFront = Math.abs(Math.atan2(Math.cos(midA), Math.sin(midA)));
          if (distFromFront < openFrontAngle) continue;
        }

        const p1 = {
          x: (r1.cx || 0) + Math.cos(a1) * r1.rx,
          y: r1.y,
          z: (r1.cz || 0) + Math.sin(a1) * r1.rz
        };
        const p2 = {
          x: (r1.cx || 0) + Math.cos(a2) * r1.rx,
          y: r1.y,
          z: (r1.cz || 0) + Math.sin(a2) * r1.rz
        };
        const p3 = {
          x: (r2.cx || 0) + Math.cos(a2) * r2.rx,
          y: r2.y,
          z: (r2.cz || 0) + Math.sin(a2) * r2.rz
        };
        const p4 = {
          x: (r2.cx || 0) + Math.cos(a1) * r2.rx,
          y: r2.y,
          z: (r2.cz || 0) + Math.sin(a1) * r2.rz
        };

        faces.push({ verts: [p1, p2, p3, p4], rgb, sheen: sheen || "matte" });
      }
    }
    return faces;
  }

  class Avatar3DRenderer {
    constructor() {
      this.canvas = null;
      this.ctx = null;
      this.yaw = 0.36;
      this.pitch = 0.08;
      this.autoSpin = true;
      this.isDragging = false;
      this.lastX = 0;
      this.lastY = 0;
      this.rafId = null;

      this.body = { gender: "男", height: 176, weight: 72, chest: 96, waist: 82, hip: 95 };
      this.garment = {
        outerColor: "#2b303a",
        midColor: "#c2b29f",
        innerColor: "#f8fafc",
        pantsColor: "#1e2430",
        hasOuter: true,
        hasMid: true,
        fabricSheen: "matte"
      };
    }

    attach(canvasEl, bodyProfile, garmentConfig) {
      if (!canvasEl) return;
      this.canvas = canvasEl;
      this.ctx = canvasEl.getContext("2d");
      if (bodyProfile) this.body = Object.assign({}, this.body, bodyProfile);
      if (garmentConfig) this.garment = Object.assign({}, this.garment, garmentConfig);

      this.bindEvents();
      if (!this.rafId) this.loop();
    }

    updateConfig(bodyProfile, garmentConfig) {
      if (bodyProfile) this.body = Object.assign({}, this.body, bodyProfile);
      if (garmentConfig) this.garment = Object.assign({}, this.garment, garmentConfig);
    }

    toggleAutoSpin() {
      this.autoSpin = !this.autoSpin;
      return this.autoSpin;
    }

    bindEvents() {
      const c = this.canvas;
      if (c._upselfBound) return;
      c._upselfBound = true;

      c.addEventListener("mousedown", e => {
        this.isDragging = true;
        this.autoSpin = false;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
      });

      window.addEventListener("mousemove", e => {
        if (!this.isDragging) return;
        const dx = e.clientX - this.lastX;
        const dy = e.clientY - this.lastY;
        this.yaw += dx * 0.012;
        this.pitch = Math.max(-0.35, Math.min(0.45, this.pitch + dy * 0.008));
        this.lastX = e.clientX;
        this.lastY = e.clientY;
      });

      window.addEventListener("mouseup", () => {
        this.isDragging = false;
      });

      c.addEventListener("touchstart", e => {
        if (e.touches.length === 1) {
          this.isDragging = true;
          this.autoSpin = false;
          this.lastX = e.touches[0].clientX;
          this.lastY = e.touches[0].clientY;
        }
      }, { passive: true });

      c.addEventListener("touchmove", e => {
        if (!this.isDragging || e.touches.length !== 1) return;
        const dx = e.touches[0].clientX - this.lastX;
        this.yaw += dx * 0.014;
        this.lastX = e.touches[0].clientX;
      }, { passive: true });

      c.addEventListener("touchend", () => { this.isDragging = false; });
    }

    buildParametricModel() {
      const b = this.body;
      const g = this.garment;
      const isFemale = b.gender === "女";

      // 参数化比例映射：同时兼容女性曲线比例与男性骨架比例
      const baseH = isFemale ? 166 : 176;
      const hScale = b.height / 172;
      const wFactor = (b.weight - (isFemale ? 54 : 70)) / 42;

      const chestR = (b.chest / (isFemale ? 90 : 96)) * (isFemale ? 0.215 : 0.235) + wFactor * 0.016;
      const waistR = (b.waist / (isFemale ? 68 : 82)) * (isFemale ? 0.158 : 0.195) + wFactor * 0.022;
      const hipR = (b.hip / (isFemale ? 92 : 95)) * (isFemale ? 0.228 : 0.22) + wFactor * 0.02;
      const shoulderX = isFemale ? chestR * 1.16 : chestR * 1.32;

      let allFaces = [];
      const skinHex = isFemale ? "#e4b99f" : "#d6a78a";
      const hairHex = isFemale ? "#231c18" : "#1a1d24";

      // 1. 头部与发型（区分清爽短发与柔顺中长层次发）
      allFaces.push(...buildLoftMesh([
        { y: 1.56 * hScale, rx: 0.084, rz: 0.094 },
        { y: 1.66 * hScale, rx: 0.101, rz: 0.111 },
        { y: 1.75 * hScale, rx: 0.093, rz: 0.104 },
        { y: 1.80 * hScale, rx: 0.048, rz: 0.052 }
      ], skinHex, "matte"));

      if (isFemale) {
        // 女性自然垂肩层次发（背面与两侧包裹，露出正脸）
        allFaces.push(...buildLoftMesh([
          { y: 1.39 * hScale, rx: 0.125, rz: 0.118, cz: -0.022 },
          { y: 1.56 * hScale, rx: 0.118, rz: 0.118, cz: -0.018 },
          { y: 1.72 * hScale, rx: 0.110, rz: 0.118, cz: -0.01 },
          { y: 1.82 * hScale, rx: 0.05, rz: 0.055 }
        ], hairHex, "wool", 0.62));
      } else {
        allFaces.push(...buildLoftMesh([
          { y: 1.70 * hScale, rx: 0.106, rz: 0.116, cz: -0.008 },
          { y: 1.78 * hScale, rx: 0.100, rz: 0.112, cz: -0.006 },
          { y: 1.83 * hScale, rx: 0.045, rz: 0.05 }
        ], hairHex, "matte"));
      }

      // 颈部 + 领口内搭层次
      allFaces.push(...buildLoftMesh([
        { y: 1.44 * hScale, rx: isFemale ? 0.064 : 0.076, rz: isFemale ? 0.064 : 0.074 },
        { y: 1.56 * hScale, rx: isFemale ? 0.058 : 0.068, rz: isFemale ? 0.058 : 0.068 }
      ], skinHex, "matte"));

      allFaces.push(...buildLoftMesh([
        { y: 1.40 * hScale, rx: 0.102, rz: 0.09 },
        { y: 1.46 * hScale, rx: 0.082, rz: 0.08 }
      ], g.innerColor || "#f8fafc", "matte"));

      // 2. 躯干上衣（自动呈现收腰高腰线或挺括廓形）
      const waistY = isFemale ? 1.07 * hScale : 1.04 * hScale;
      const baseTopColor = g.hasMid ? g.midColor : g.innerColor;
      const torsoSheen = g.fabricSheen || "matte";
      allFaces.push(...buildLoftMesh([
        { y: 0.87 * hScale, rx: hipR * 1.01, rz: hipR * 0.78 },
        { y: waistY, rx: waistR * 1.02, rz: waistR * 0.78 },
        { y: 1.25 * hScale, rx: chestR * 1.04, rz: chestR * (isFemale ? 0.85 : 0.78) },
        { y: 1.40 * hScale, rx: shoulderX * 0.94, rz: chestR * 0.66 },
        { y: 1.44 * hScale, rx: 0.105, rz: 0.092 }
      ], baseTopColor, torsoSheen));

      // 3. 外套层（风衣大衣 / 短夹克敞开叠穿）
      if (g.hasOuter) {
        const coatBottomY = g.fabricSheen === "poly" ? 0.83 * hScale : 0.54 * hScale;
        allFaces.push(...buildLoftMesh([
          { y: coatBottomY, rx: hipR * 1.18, rz: hipR * 0.92 },
          { y: waistY, rx: waistR * 1.16, rz: waistR * 0.90 },
          { y: 1.25 * hScale, rx: chestR * 1.13, rz: chestR * 0.89 },
          { y: 1.41 * hScale, rx: shoulderX * 1.04, rz: chestR * 0.74 },
          { y: 1.44 * hScale, rx: 0.122, rz: 0.105 }
        ], g.outerColor, torsoSheen, 0.44));
      }

      // 4. 手臂与衣袖
      const sleeveColor = g.hasOuter ? g.outerColor : baseTopColor;
      const isShortSleeve = !g.hasOuter && !g.hasMid;
      const armSlim = isFemale ? 0.86 : 1.0;
      [-1, 1].forEach(dir => {
        const sx = dir * (shoulderX * 0.96);
        const ex = dir * (shoulderX * 1.12);
        const wx = dir * (shoulderX * 1.16);

        if (isShortSleeve) {
          allFaces.push(...buildLoftMesh([
            { y: 1.16 * hScale, rx: 0.078 * armSlim, rz: 0.078 * armSlim, cx: ex },
            { y: 1.39 * hScale, rx: 0.088 * armSlim, rz: 0.088 * armSlim, cx: sx }
          ], sleeveColor, torsoSheen));
          allFaces.push(...buildLoftMesh([
            { y: 0.82 * hScale, rx: 0.044 * armSlim, rz: 0.044 * armSlim, cx: wx },
            { y: 1.16 * hScale, rx: 0.060 * armSlim, rz: 0.060 * armSlim, cx: ex }
          ], skinHex, "matte"));
        } else {
          allFaces.push(...buildLoftMesh([
            { y: 0.84 * hScale, rx: 0.060 * armSlim, rz: 0.060 * armSlim, cx: wx },
            { y: 1.12 * hScale, rx: 0.074 * armSlim, rz: 0.074 * armSlim, cx: ex },
            { y: 1.39 * hScale, rx: 0.088 * armSlim, rz: 0.088 * armSlim, cx: sx }
          ], sleeveColor, torsoSheen));
          allFaces.push(...buildLoftMesh([
            { y: 0.75 * hScale, rx: 0.042 * armSlim, rz: 0.034 * armSlim, cx: wx },
            { y: 0.84 * hScale, rx: 0.045 * armSlim, rz: 0.042 * armSlim, cx: wx }
          ], skinHex, "matte"));
        }
      });

      // 5. 下装与鞋履
      const legOffset = hipR * 0.47;
      const thighR = hipR * (isFemale ? 0.46 : 0.49);
      allFaces.push(...buildLoftMesh([
        { y: 0.74 * hScale, rx: hipR * 0.98, rz: hipR * 0.76 },
        { y: 0.88 * hScale, rx: hipR * 1.0, rz: hipR * 0.77 }
      ], g.pantsColor, torsoSheen));

      [-1, 1].forEach(dir => {
        const lx = dir * legOffset;
        allFaces.push(...buildLoftMesh([
          { y: 0.10 * hScale, rx: thighR * 0.72, rz: thighR * 0.74, cx: lx * 1.03 },
          { y: 0.45 * hScale, rx: thighR * 0.82, rz: thighR * 0.82, cx: lx * 1.02 },
          { y: 0.76 * hScale, rx: thighR * 0.98, rz: thighR * 0.95, cx: lx }
        ], g.pantsColor, torsoSheen));

        allFaces.push(...buildLoftMesh([
          { y: 0.0, rx: 0.064, rz: 0.128, cx: lx * 1.04, cz: 0.032 },
          { y: 0.09 * hScale, rx: 0.060, rz: 0.092, cx: lx * 1.03, cz: 0.01 }
        ], "#e2e8f0", "matte"));
      });

      return allFaces;
    }

    project(pt, w, h, cosY, sinY, cosP, sinP) {
      const cy = pt.y - 0.93 * (this.body.height / 172);
      const x1 = pt.x * cosY - pt.z * sinY;
      const z1 = pt.x * sinY + pt.z * cosY;
      const y2 = cy * cosP - z1 * sinP;
      const z2 = cy * sinP + z1 * cosP;

      const fov = Math.min(w, h) * 1.18;
      const camDist = 2.65;
      const scale = fov / (camDist - z2);
      return {
        sx: w * 0.5 + x1 * scale,
        sy: h * 0.52 - y2 * scale,
        z: z2,
        rx: x1,
        ry: y2,
        rz: z2
      };
    }

    drawFrame() {
      const c = this.canvas;
      if (!c || !c.isConnected) return;

      const dpr = window.devicePixelRatio || 1;
      const rect = c.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;

      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);
      if (c.width !== targetW || c.height !== targetH) {
        c.width = targetW;
        c.height = targetH;
      }

      const ctx = this.ctx;
      ctx.save();
      ctx.scale(dpr, dpr);
      const w = rect.width;
      const h = rect.height;
      ctx.clearRect(0, 0, w, h);

      if (this.autoSpin && !this.isDragging) {
        this.yaw += 0.008;
      }

      const cosY = Math.cos(this.yaw);
      const sinY = Math.sin(this.yaw);
      const cosP = Math.cos(this.pitch);
      const sinP = Math.sin(this.pitch);

      // 底部全息 3D 转盘光环
      ctx.save();
      ctx.strokeStyle = "rgba(37, 244, 238, 0.32)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i <= 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        const gp = this.project({ x: Math.cos(a) * 0.52, y: 0, z: Math.sin(a) * 0.52 }, w, h, cosY, sinY, cosP, sinP);
        if (i === 0) ctx.moveTo(gp.sx, gp.sy);
        else ctx.lineTo(gp.sx, gp.sy);
      }
      ctx.stroke();

      ctx.strokeStyle = "rgba(254, 44, 85, 0.25)";
      ctx.beginPath();
      for (let i = 0; i <= 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        const gp = this.project({ x: Math.cos(a) * 0.36, y: 0, z: Math.sin(a) * 0.36 }, w, h, cosY, sinY, cosP, sinP);
        if (i === 0) ctx.moveTo(gp.sx, gp.sy);
        else ctx.lineTo(gp.sx, gp.sy);
      }
      ctx.stroke();
      ctx.restore();

      const rawFaces = this.buildParametricModel();
      const lightDir = { x: 0.48, y: 0.55, z: 0.68 };
      const projectedFaces = [];

      for (let i = 0; i < rawFaces.length; i++) {
        const f = rawFaces[i];
        const pv = f.verts.map(v => this.project(v, w, h, cosY, sinY, cosP, sinP));
        const ux = pv[1].rx - pv[0].rx;
        const uy = pv[1].ry - pv[0].ry;
        const uz = pv[1].rz - pv[0].rz;
        const vx = pv[3].rx - pv[0].rx;
        const vy = pv[3].ry - pv[0].ry;
        const vz = pv[3].rz - pv[0].rz;

        let nx = uy * vz - uz * vy;
        let ny = uz * vx - ux * vz;
        let nz = ux * vy - uy * vx;
        const len = Math.hypot(nx, ny, nz) || 1;
        nx /= len; ny /= len; nz /= len;

        if (nz < 0) {
          nx = -nx; ny = -ny; nz = -nz;
        }

        const dot = nx * lightDir.x + ny * lightDir.y + nz * lightDir.z;
        const avgZ = (pv[0].z + pv[1].z + pv[2].z + pv[3].z) * 0.25;

        projectedFaces.push({
          pv,
          avgZ,
          fill: shadeColor(f.rgb, dot, f.sheen)
        });
      }

      projectedFaces.sort((a, b) => a.avgZ - b.avgZ);

      for (let i = 0; i < projectedFaces.length; i++) {
        const pf = projectedFaces[i];
        ctx.fillStyle = pf.fill;
        ctx.strokeStyle = pf.fill;
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.moveTo(pf.pv[0].sx, pf.pv[0].sy);
        ctx.lineTo(pf.pv[1].sx, pf.pv[1].sy);
        ctx.lineTo(pf.pv[2].sx, pf.pv[2].sy);
        ctx.lineTo(pf.pv[3].sx, pf.pv[3].sy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // 性别自适应体型诊断 HUD
      const waistHipRatio = (this.body.waist / this.body.hip).toFixed(2);
      const chestWaist = (this.body.chest / this.body.waist).toFixed(2);
      let bodyShape = "标准匀称身形";
      if (this.body.gender === "女") {
        if (waistHipRatio <= 0.74 && chestWaist >= 1.25) bodyShape = "X型沙漏曲线身形";
        else if (waistHipRatio <= 0.78) bodyShape = "高腰匀称修长型";
        else bodyShape = "H型直筒利落身形（宜高腰叠穿）";
      } else {
        if (chestWaist >= 1.22) bodyShape = "倒三角挺拔身形";
        else if (waistHipRatio >= 0.91) bodyShape = "H型匀称身形（宜挺括叠穿）";
      }

      const isLight = document.documentElement.getAttribute("data-theme") === "light";
      ctx.fillStyle = isLight ? "rgba(15, 23, 42, 0.78)" : "rgba(203, 213, 225, 0.85)";
      ctx.font = "600 11px -apple-system, PingFang SC, sans-serif";
      ctx.fillText(`当前 3D 分身 [${this.body.gender}] · ${bodyShape} (腰臀比 ${waistHipRatio})`, 14, h - 42);

      ctx.restore();
    }

    loop() {
      this.drawFrame();
      this.rafId = requestAnimationFrame(() => this.loop());
    }
  }

  window.UpselfAvatar3D = new Avatar3DRenderer();
})();
