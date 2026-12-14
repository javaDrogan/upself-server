// UPSELF (独自成长) — 全量可交互原型数据集 (男女通用全性别自适应 · 10大业务模块 + 城市实时天气 + 信任博主池 + 个人数字衣橱)
window.RP_DATA = {
  weatherPresets: {
    shanghai_winter: {
      id: "shanghai_winter",
      city: "上海",
      season: "冬季",
      temp: 6,
      humidity: "45% 偏干",
      uv: "弱 (UV 2)",
      condition: "阴冷微风",
      dressLayerHint: "三层叠穿：亲肤保暖内搭 + 羊毛/针织中层 + 防风呢大衣/羽绒",
      skincareHint: "干冷季：早间温和洁面+保湿防晒，晚间加强神经酰胺封闭面霜",
      fitnessHint: "低温血管收缩：训练前必须增加 8-10 分钟肩髋关节动态热身"
    },
    beijing_autumn: {
      id: "beijing_autumn",
      city: "北京",
      season: "秋季",
      temp: 15,
      humidity: "32% 干燥",
      uv: "中等 (UV 4)",
      condition: "晴朗温差大",
      dressLayerHint: "早晚温差叠穿：纯棉打底T恤 + 牛津纺衬衫/针织开衫 + 混纺风衣/夹克",
      skincareHint: "换季干燥敏感：暂停高频猛药刷酸，晚间主打B5/积雪草修护屏障",
      fitnessHint: "黄金训练季：适合进阶力量塑形或户外有氧耐力提升"
    },
    shenzhen_summer: {
      id: "shenzhen_summer",
      city: "深圳",
      season: "夏季",
      temp: 30,
      humidity: "78% 湿热",
      uv: "极强 (UV 9)",
      condition: "多云炎热",
      dressLayerHint: "清爽透气单层：重磅纯棉/凉感混纺T恤或衬衫 + 垂感涤纶西裤/阔腿裤",
      skincareHint: "高油高UV：早间控油抗氧化+SPF50+成膜防晒，晚间温和酸类疏通毛孔",
      fitnessHint: "高温高湿：注重电解质补充，建议室内塑形训练+控心率有氧燃脂"
    },
    chengdu_spring: {
      id: "chengdu_spring",
      city: "成都",
      season: "春季",
      temp: 19,
      humidity: "64% 舒适",
      uv: "中等 (UV 5)",
      condition: "微风多云",
      dressLayerHint: "轻盈层次感：华夫格长袖/衬衫 + 轻薄廓形西装或针织马甲",
      skincareHint: "春季花粉与UV回升：早间维C提亮+防晒，晚间温和抗初老",
      fitnessHint: "体态雕刻期：强化肩背线条与核心稳定性，提升穿衣挺拔感"
    }
  },

  // 男女双套智能默认身体档案（切换性别时一键切换合理默认三维，亦支持任意自定义滑块调节）
  genderPresets: {
    "男": { gender: "男", age: 26, height: 176, weight: 72, chest: 96, waist: 82, hip: 95 },
    "女": { gender: "女", age: 25, height: 165, weight: 52, chest: 86, waist: 64, hip: 90 }
  },

  defaultBodyProfile: {
    gender: "男",
    age: 26,
    height: 176,
    weight: 72,
    chest: 96,
    waist: 82,
    hip: 95
  },

  // 跨平台信任博主源（抖音 / B站 / 小红书，男女皆宜的高口碑无软广测评源）
  creators: [
    { id: "c1", name: "CleanFit极简穿搭研究所", platform: "B站", platCode: "bilibili", domain: "穿搭", avatar: "简", trusted: true, desc: "专注亚洲身形优衣库/COS基础款与混纺面料比例修饰（男女通识）" },
    { id: "c2", name: "OldMoney质感衣橱笔记", platform: "小红书", platCode: "xhs", domain: "穿搭", avatar: "质", trusted: true, desc: "老钱风低饱和色彩美学与羊毛/灯芯绒/风衣叠穿公式" },
    { id: "c3", name: "配方师聊成分护肤", platform: "抖音", platCode: "douyin", domain: "护肤", avatar: "配", trusted: true, desc: "成分党硬核早C晚A、屏障修护与精简早晚分时护肤" },
    { id: "c4", name: "科学塑形与体态实验室", platform: "B站", platCode: "bilibili", domain: "健身", avatar: "塑", trusted: true, desc: "自然力量塑形、肩背核心体态矫正与关节无痛热身" },
    { id: "c5", name: "极简备餐小凯", platform: "小红书", platCode: "xhs", domain: "饮食", avatar: "凯", trusted: true, desc: "上班族15分钟高蛋白训食联动备餐与便利店轻食平替" },
    { id: "c6", name: "Coach地道口语听力营", platform: "B站", platCode: "bilibili", domain: "学外语", avatar: "语", trusted: true, desc: "连读弱读听力重塑与每日职场/生活口语影子跟读" },
    { id: "c7", name: "硅谷认知思维模型", platform: "抖音", platCode: "douyin", domain: "提高认知", avatar: "思", trusted: true, desc: "多元思维模型、个人杠杆构建与反直觉商业底层逻辑" },
    { id: "c8", name: "独立变现与一人公司周刊", platform: "小红书", platCode: "xhs", domain: "副业", avatar: "副", trusted: true, desc: "下班后从0到1跑通AI工具、数字产品与自媒体变现SOP" },
    { id: "c9", name: "全栈架构与职场进阶指南", platform: "B站", platCode: "bilibili", domain: "工作技能", avatar: "技", trusted: true, desc: "高并发系统设计实战、AI提效工作流与结构化汇报表达" },
    { id: "c10", name: "光影摄影与生活美学志", platform: "小红书", platCode: "xhs", domain: "兴趣", avatar: "影", trusted: true, desc: "周末街头光影摄影构图、调色参数与手冲咖啡审美" },
    { id: "c11", name: "高情商沟通与关系心理学", platform: "抖音", platCode: "douyin", domain: "情感学习", avatar: "心", trusted: true, desc: "职场人情世故分寸、亲密关系健康吸引、挚友维护与原生家庭边界" }
  ],

  // 个人数字衣橱初始单品库（男女皆宜的无性别极简经典基础款）
  wardrobe: [
    { id: "w1", name: "优衣库 U系列羊毛混纺廓形大衣", category: "外套", brand: "优衣库", fabric: "混纺", style: "Clean Fit", seasons: ["冬季", "秋季"], color: "#2c3440", colorName: "炭灰黑" },
    { id: "w2", name: "优衣库 精纺美利奴羊毛半拉链针织衫", category: "中层", brand: "优衣库", fabric: "美利奴羊毛", style: "老钱风", seasons: ["冬季", "秋季", "春季"], color: "#8c7a6b", colorName: "燕麦驼" },
    { id: "w3", name: "MUJI 重磅有机棉打底白T恤", category: "内搭", brand: "MUJI", fabric: "重磅纯棉", style: "Clean Fit", seasons: ["春季", "夏季", "秋季", "冬季"], color: "#f1f5f9", colorName: "象牙白" },
    { id: "w4", name: "COS 高腰垂感涤纶混纺直筒阔腿西裤", category: "下装", brand: "COS", fabric: "涤纶混纺", style: "Clean Fit", seasons: ["春季", "夏季", "秋季", "冬季"], color: "#1e293b", colorName: "深藏青" },
    { id: "w5", name: "优衣库 涤纶防风防水机能连帽外套", category: "外套", brand: "优衣库", fabric: "涤纶", style: "Gorpcore", seasons: ["春季", "秋季"], color: "#3f4f44", colorName: "山系森绿" },
    { id: "w6", name: "经典牛津纺细条纹宽松衬衫", category: "中层", brand: "优衣库", fabric: "纯棉混纺", style: "老钱风", seasons: ["春季", "秋季", "夏季"], color: "#64748b", colorName: "雾霾蓝" }
  ],

  // 碎片化频道 1：穿搭推荐信息流
  outfitCards: [
    {
      id: "out_1",
      channel: "outfit",
      title: "冬日高级感显瘦叠穿公式：炭灰混纺大衣 + 燕麦色针织高腰线法则",
      season: "冬季",
      style: "Clean Fit",
      brand: "优衣库",
      fabric: "混纺",
      creatorId: "c1",
      likes: 1842,
      desc: "利用挺括羊毛涤纶混纺大衣纵向拉长身形线条，内搭浅燕麦色提亮肤色并拉高视觉腰线，高腰垂感直筒西裤修饰腿型，6°C 通勤保暖且利落。",
      tags: ["#CleanFit", "#优衣库同款", "#混纺挺括抗皱", "#高腰比例优化"],
      garment3D: {
        outerColor: "#2b303a",
        midColor: "#c2b29f",
        innerColor: "#f8fafc",
        pantsColor: "#1e2430",
        hasOuter: true,
        hasMid: true,
        fabricSheen: "matte",
        fitNote: "微落肩廓形兼容内搭厚度，高腰垂坠裤型拉长下半身视觉比例"
      },
      swatches: [
        { label: "炭灰+燕麦", outer: "#2b303a", mid: "#c2b29f", pants: "#1e2430" },
        { label: "焦糖驼+藏青", outer: "#8b5e3c", mid: "#1e293b", pants: "#27272a" },
        { label: "静谧蓝+奶白", outer: "#1e3a5f", mid: "#e2e8f0", pants: "#18181b" }
      ]
    },
    {
      id: "out_2",
      channel: "outfit",
      title: "松弛贵气感老钱风（Old Money）：半拉链美利奴羊毛衫 + 白T露边层次",
      season: "秋季",
      style: "老钱风",
      brand: "COS / 优衣库",
      fabric: "羊毛混纺",
      creatorId: "c2",
      likes: 2390,
      desc: "摒弃浮夸Logo，领口微拉露出2cm纯白打底领边增加呼吸感，下搭混纺垂坠感奶油白直筒裤，兼顾职场专业度与日常约会松弛感。",
      tags: ["#老钱风OldMoney", "#低饱和大地色", "#羊毛混纺", "#通勤约会皆宜"],
      garment3D: {
        outerColor: "#6b5b4d",
        midColor: "#7c6a58",
        innerColor: "#ffffff",
        pantsColor: "#d6cfc7",
        hasOuter: false,
        hasMid: true,
        fabricSheen: "wool",
        fitNote: "合身微余量剪裁，修饰肩颈线条并强化腰臀比自然美感"
      },
      swatches: [
        { label: "摩卡棕+奶油白", outer: "#6b5b4d", mid: "#7c6a58", pants: "#d6cfc7" },
        { label: "复古森绿+炭灰", outer: "#2d4a3e", mid: "#2d4a3e", pants: "#334155" }
      ]
    },
    {
      id: "out_3",
      channel: "outfit",
      title: "城市机能 Gorpcore 全天候套组：防风涤纶短宽硬壳 + 立体工装裤",
      season: "春季",
      style: "City Boy",
      brand: "优衣库",
      fabric: "涤纶",
      creatorId: "c1",
      likes: 1560,
      desc: "高密度涤纶防泼水面料轻松应对换季阵雨与大风，短宽下摆收口设计利落干练，城市通勤与周末户外露营无缝切换。",
      tags: ["#Gorpcore城市机能", "#高密涤纶防风", "#优衣库王牌单品", "#换季百搭"],
      garment3D: {
        outerColor: "#3a4d41",
        midColor: "#cbd5e1",
        innerColor: "#f1f5f9",
        pantsColor: "#1f2937",
        hasOuter: true,
        hasMid: false,
        fabricSheen: "poly",
        fitNote: "短宽夹克下摆精准卡在黄金腰臀分界处，显著拉长腿部比例"
      },
      swatches: [
        { label: "山系森绿+曜石黑", outer: "#3a4d41", mid: "#cbd5e1", pants: "#1f2937" },
        { label: "雾霾灰蓝+卡其", outer: "#475569", mid: "#f8fafc", pants: "#85755e" }
      ]
    },
    {
      id: "out_4",
      channel: "outfit",
      title: "30°C 盛夏清爽呼吸感：AIRism凉感混纺短袖 + 冰感垂坠阔腿裤",
      season: "夏季",
      style: "Clean Fit",
      brand: "优衣库",
      fabric: "混纺",
      creatorId: "c1",
      likes: 3120,
      desc: "外层棉质哑光高级感、内层AIRism涤纶速干排汗混纺，彻底告别盛夏闷汗粘身尴尬，视觉清冷干净。",
      tags: ["#夏季清冷感CleanFit", "#优衣库AIRism混纺", "#透气不粘腻"],
      garment3D: {
        outerColor: "#e2e8f0",
        midColor: "#e2e8f0",
        innerColor: "#e2e8f0",
        pantsColor: "#1e293b",
        hasOuter: false,
        hasMid: false,
        fabricSheen: "matte",
        fitNote: "微落肩袖口修饰大臂线条，上浅下深视觉降温 5°C"
      },
      swatches: [
        { label: "冰川白+深藏青", outer: "#e2e8f0", mid: "#e2e8f0", pants: "#1e293b" },
        { label: "鼠尾草绿+浅卡其", outer: "#84a59d", mid: "#84a59d", pants: "#cbb9a3" }
      ]
    }
  ],

  // 碎片化频道 2：护肤早晚双清单数据
  skincareRoutines: [
    {
      id: "skin_1",
      channel: "skincare",
      title: "高性价比进阶「早C抗氧防晒 · 晚B5抗初老」分时双方案",
      season: "冬季",
      tier: "进阶性价比 (¥100-300)",
      creatorId: "c3",
      likes: 2150,
      desc: "针对冬春干冷及空调房外油内干肤质，早间抗氧化提亮拒绝暗沉黄气，晚间温和修护皮脂膜+低浓度A醇细腻毛孔抗初老。",
      tags: ["#早C晚A温和版", "#高性价比进阶", "#成分无冲突", "#精简护肤三步法"],
      amSteps: [
        { step: "1. 晨间洁面", item: "氨基酸慕斯洁面 (¥79)", note: "按压即出绵密泡沫，保护晨间皮脂膜不过度清洁" },
        { step: "2. 抗氧提亮", item: "10%原型维C/麦角硫因精华乳 (¥168)", note: "中和自由基改善熬夜暗沉，兼顾冬日保湿" },
        { step: "3. 防护成膜", item: "轻薄养肤通勤防晒乳 SPF35+ (¥109)", note: "水润成膜不搓泥，后续跟妆或素颜皆自然" }
      ],
      pmSteps: [
        { step: "1. 晚间卸洗", item: "洗卸合一温和氨基酸洁面膏 (¥79)", note: "洗净通勤防晒与全天灰尘油脂" },
        { step: "2. 功效进阶", item: "0.1%超分子缓释A醇精华 (¥198)", note: "促生胶原细腻肤质（新手前两周隔天晚间使用）" },
        { step: "3. 封闭修护", item: "神经酰胺B5屏障修护面霜 (¥139)", note: "缓冲A醇干燥感，整夜锁水强韧屏障" }
      ],
      conflictWarning: "⚠️ 成分安全锁：晚间使用 A 醇期间，请勿叠加水杨酸/果酸类去角质产品，且次日早间必须做好防晒！"
    },
    {
      id: "skin_2",
      channel: "skincare",
      title: "百元内学生党/极简派「夏季控油净痘 · 早晚清爽流」",
      season: "夏季",
      tier: "平价入门 (¥100以内)",
      creatorId: "c3",
      likes: 2890,
      desc: "专为夏季高温出油、闭口黑头困扰定制，全套总价不到 260 元，早晚 3 分钟保持全天清透干净肤质。",
      tags: ["#平价高口碑", "#夏季控油去闭口", "#油痘肌友好"],
      amSteps: [
        { step: "1. 晨间洁面", item: "APG葡糖苷温和控油洁面 (¥49)", note: "洗去夜间多余油脂，水润不紧绷" },
        { step: "2. 控油补水", item: "PCA锌清爽控油保湿凝露 (¥69)", note: "平衡水油抑制T区泛油" },
        { step: "3. 高倍防晒", item: "摇摇乐清透防晒乳 SPF50+ PA++++ (¥89)", note: "盛夏强紫外线硬核防晒伤防光老化" }
      ],
      pmSteps: [
        { step: "1. 晚间清洁", item: "清透卸妆水/氨基酸复配洁面 (¥49)", note: "彻底清洁高倍防水防晒避免闷痘" },
        { step: "2. 疏通毛孔", item: "2%水杨酸局部擦拭棉片 (¥59)", note: "每周3次晚间轻拭T区与下巴疏通黑头闭口" },
        { step: "3. 舒缓修护", item: "积雪草无油舒缓修护凝乳 (¥65)", note: "无油配方补水退红，湿热夜晚零负担" }
      ],
      conflictWarning: "✅ 成分校验通过：水杨酸仅限晚间使用，避免与高浓度维C或维A酸同晚叠涂。"
    },
    {
      id: "skin_3",
      channel: "skincare",
      title: "轻熟龄高压职场人「旗舰紧致抗老 · 早防御晚充盈方案」",
      season: "秋季",
      tier: "高端旗舰 (¥300+)",
      creatorId: "c3",
      likes: 1320,
      desc: "针对高频熬夜、轮廓松弛与换季干纹敏感，采用玻色因+蓝铜胜肽黄金温和抗老体系，敏肌免建立耐受即可稳定充盈。",
      tags: ["#轻熟龄紧致抗老", "#玻色因胜肽", "#敏肌友好免耐受"],
      amSteps: [
        { step: "1. 温和唤醒", item: "氨基酸保湿精华洁面露 (¥280)", note: "温和留住天然保湿因子" },
        { step: "2. 抗氧御龄", item: "左旋VC+阿魏酸高阶抗氧精华 (¥680)", note: "全天抵御氧化暗沉与光损伤" },
        { step: "3. 防护隔离", item: "菁纯级养肤防晒隔离乳 SPF50 (¥360)", note: "自然提亮肤色，隐匿细微毛孔" }
      ],
      pmSteps: [
        { step: "1. 净澈卸洗", item: "养肤卸妆膏+氨基酸洁面 (¥280)", note: "温和乳化净澈毛孔" },
        { step: "2. 胶原充盈", item: "蓝铜胜肽/高浓玻色因修护精华 (¥790)", note: "淡化熬夜干纹与法令纹" },
        { step: "3. 紧致封层", item: "30%高浓玻色因修护面霜 (¥980)", note: "掌心乳化按压上脸，紧致下颌轮廓" }
      ],
      conflictWarning: "⚠️ 注意：蓝铜胜肽切勿与原型维C同次混用（早VC、晚胜肽分时使用完全安全且协同增效）。"
    }
  ],

  // 碎片化频道 3：健身推荐流（男女皆宜的力量塑形 / 刷脂 / 体态矫正）
  fitnessCards: [
    {
      id: "fit_1",
      channel: "fitness",
      title: "穿衣挺拔第一优先级：直角肩与紧致背部臀腿「上下肢分化塑形」课表",
      season: "冬季",
      fitStyle: "力量塑形",
      creatorId: "c4",
      likes: 3410,
      restSeconds: 75,
      desc: "想把大衣、针织衫和西裤穿出衣架子气场，核心在于雕刻舒展的肩背线条与紧致臀腿比例，拉高基础代谢打造易瘦体质。",
      tags: ["#直角肩薄背塑形", "#臀腿紧致线条", "#穿衣衣架子必练"],
      warmup: "🔥 冬季防伤必做：弹力带肩袖外旋 15次×2组 + 猫驼式胸椎与髋关节动态激活 12次",
      exercises: [
        "动作 1：高位下拉（沉肩收胛，雕刻紧致背部线条） — 4组 × 10-12次",
        "动作 2：哑铃罗马尼亚硬拉（强化臀腿后侧链，提臀显腿长） — 4组 × 10-12次",
        "动作 3：哑铃侧平举（肘微屈不耸肩，打造立体肩线） — 4组 × 15次",
        "动作 4：绳索面拉（强化肩后束，彻底改善圆肩扣肩） — 4组 × 15次"
      ]
    },
    {
      id: "fit_2",
      channel: "fitness",
      title: "夏季高效减脂塑形：全身复合抗阻保代谢 + 坡度快走控心率燃脂流",
      season: "夏季",
      fitStyle: "减脂燃脂",
      creatorId: "c4",
      likes: 2760,
      restSeconds: 45,
      desc: "拒绝节食和盲目狂跑导致皮肤松弛！25分钟全身复合抗阻锁住紧致线条，接25分钟跑步机爬坡有氧精准消耗脂肪。",
      tags: ["#夏季紧致刷脂", "#保肌减脂不松垮", "#黄金燃脂心率"],
      warmup: "🔥 动态开髋拉伸 + 徒手深蹲激活 20 次",
      exercises: [
        "动作 1：高脚杯哑铃深蹲 — 4组 × 12次（调动全身最大肌群拉高燃脂效率）",
        "动作 2：俯身哑铃划船 — 4组 × 12次（紧致后背拒绝虎背熊腰）",
        "动作 3：死虫式核心抗伸展 — 4组 × 16次（收紧深层腹横肌平坦小腹）",
        "动作 4：跑步机坡度 10-12 快走（不扶把手） — 连续 25 分钟"
      ]
    },
    {
      id: "fit_3",
      channel: "fitness",
      title: "久坐办公体态急救：每天15分钟告别探颈、圆肩驼背与假胯宽骨盆前倾",
      season: "四季通用",
      fitStyle: "体态普拉提",
      creatorId: "c4",
      likes: 4120,
      restSeconds: 30,
      desc: "体态舒展挺拔能让气质与视觉身高立刻提升一个台阶！无需器械，居家一张瑜伽垫即可完成胸椎打开与深层核心唤醒。",
      tags: ["#天鹅颈挺拔体态", "#改善圆肩骨盆前倾", "#居家15分钟跟练"],
      warmup: "🔥 泡沫轴胸椎伸展与腹式呼吸激活 90 秒",
      exercises: [
        "动作 1：靠墙天使滑动（后脑/肩胛/尾骨贴墙开肩） — 4组 × 12次",
        "动作 2：收下巴颈深屈肌对抗保持（改善手机探颈） — 4组 × 20秒",
        "动作 3：蚌式开合 + 臀桥顶髋（激活臀中肌改善假胯宽与塌腰） — 4组 × 15次"
      ]
    }
  ],

  // 碎片化频道 4：饮食推荐流（根据性别+身高体重年龄精准计算 BMR/TDEE 并联动健身风格）
  dietCards: [
    {
      id: "diet_1",
      channel: "diet",
      title: "冬季力量塑形日「温热高蛋白充能三餐」：告别冰冷草料，暖胃长线条",
      season: "冬季",
      fitStyle: "力量塑形",
      calorieOffset: 180,
      macroRatio: { c: 0.46, p: 0.29, f: 0.25 },
      creatorId: "c5",
      likes: 1980,
      desc: "联动您的「力量塑形」目标与当前性别身体代谢档案自动计算克数！用温热番茄炖牛腩、杂粮饭与菌菇汤滋养肌肉修复。",
      tags: ["#冬季温热塑形餐", "#TDEE精准动态配比", "#便利店外卖可平替"],
      meals: [
        "🥣 早餐：全麦欧包/吐司 + 水波蛋2颗 + 温热无糖豆浆或燕麦拿铁 350ml",
        "🍛 午餐：黑椒牛柳或去皮香煎鸡腿肉 160g + 糙米杂粮饭 160g + 蒜蓉西兰花彩椒",
        "🍌 训前/训后加餐：小香蕉1根或蓝莓酸奶1杯（补充糖原与优质蛋白修复）",
        "🍲 晚餐：番茄慢炖瘦牛腩/鲜虾豆腐煲 + 蒸贝贝南瓜 150g + 菌菇菠菜汤",
        "🏪 外卖/超商平替公式：便利店微波卤牛肉杂粮饭 + 即食温泉蛋 + 无糖乌龙茶"
      ]
    },
    {
      id: "diet_2",
      channel: "diet",
      title: "清爽控卡减脂日「高饱腹抗炎低GI三餐」：不挨饿不暴食稳步掉秤",
      season: "夏季",
      fitStyle: "减脂燃脂",
      calorieOffset: -360,
      macroRatio: { c: 0.38, p: 0.35, f: 0.27 },
      creatorId: "c5",
      likes: 2640,
      desc: "联动「减脂燃脂」目标自动定制温和热量缺口，高蛋白+丰富膳食纤维稳定血糖不犯困，轻松维持好皮肤与好状态。",
      tags: ["#科学热量缺口-360", "#抗炎低GI好气色", "#上班族轻食平替"],
      meals: [
        "🥣 早餐：冰美式/无糖豆浆 + 纯燕麦片40g + 水煮蛋2颗 + 蓝莓/圣女果一把",
        "🥗 午餐：香煎虾仁/鸡胸肉 160g + 甜玉米半根 + 凉拌木耳黄瓜菠菜（油醋汁）",
        "🥩 晚餐：清蒸鲈鱼或菌菇瘦肉汤 150g + 荞麦面小份 + 白灼生菜",
        "🏪 外卖平替公式：赛百味全麦6寸烤鸡胸/金枪鱼三明治（选油醋汁或红酒醋，不加沙拉酱）"
      ]
    }
  ],

  // 长期主义学习频道（模块 5 ~ 10，全性别通用个人成长体系）
  longTermModules: {
    lang: {
      id: "lang",
      num: 5,
      name: "5. 学外语",
      needMonthlyMedia: false,
      defaultLang: "英语 (职场&生活流利口语)",
      langOptions: ["英语 (美式实战口语)", "日语 (文化与旅行交流)", "法语/西班牙语 (零基础入门)", "德语 (专业文献阅读)"],
      creatorId: "c6",
      courseTitle: "30天影子跟读（Shadowing）与高频连读听力突围课",
      stages: [
        "阶段一 (Day 1-10)：重塑语感 — 核心连读、弱读与语调韵律肌肉记忆训练",
        "阶段二 (Day 11-20)：高频母语块 — 跨国会议、咖啡社交与海外自由行地道表达",
        "阶段三 (Day 21-30)：盲听脱稿复述 — 每天3分钟无字幕原声自信开口打卡"
      ],
      todayMicroLesson: {
        day: 15,
        duration: "18 分钟",
        title: "Day 15 微课：如何用母语者思维自然表达“我换个角度补充一点”而不用生硬的 Actually",
        keyPoints: [
          "核心句块 1：\"Building on what you just said...\"（顺着对方观点自然延伸，极具亲和力的职场高情商表达）",
          "核心句块 2：\"Here's how I'm looking at it...\"（温和清晰地提出不同建议，避免对抗感）",
          "今日开口打卡动作：跟读原博主示范音频 8 遍，并用手机录下自己结合日常场景造的 2 个例句。"
        ]
      },
      sampleNotes: [
        "Day 12：掌握了日常口语弱读节奏，听播客不再逐词翻译而是按意群抓重点。",
        "Day 14：盲听原声访谈3分钟片段，核心信息抓取率提升到85%。"
      ]
    },
    cognition: {
      id: "cognition",
      num: 6,
      name: "6. 提高认知",
      needMonthlyMedia: true,
      defaultLang: "中英双语一手信源",
      langOptions: ["中文深度商业与哲学拆解", "英文一手原版信源 (English)", "中英双语对照信源"],
      creatorId: "c7",
      courseTitle: "多元思维模型与个人复利杠杆破局 30 讲",
      stages: [
        "阶段一 (Day 1-10)：反脆弱与第一性原理 — 识别决策中的沉没成本与情绪内耗",
        "阶段二 (Day 11-20)：个人杠杆构建 — 内容复利、数字化工具与零边际成本作品",
        "阶段三 (Day 21-30)：系统论与二阶思维 — 撰写并发布本月认知升级深度总结"
      ],
      todayMicroLesson: {
        day: 15,
        duration: "20 分钟",
        title: "Day 15 微课：纳瓦尔「专长知识 + 零边际成本杠杆」— 如何把日常自我提升变成长期复利资产？",
        keyPoints: [
          "洞察 1：纯靠出卖单份时间存在天花板，而「数字化工具/代码」与「自媒体公开作品」是每个人无需他人许可的新杠杆。",
          "洞察 2：把你解决自身痛点、持续变好变强的真实过程记录下来（Build in Public），就是最有说服力的个人名片。",
          "今日反思打卡提问：盘点过去一周花精力的事，哪一件具有长期复利属性？哪一件只是低效精神内耗？"
        ]
      },
      sampleNotes: [
        "Day 05：逆向思维练习——先列出哪3个坏习惯最消耗我的能量，逐一设物理隔离。",
        "Day 11：注意力比时间更稀缺，主动清理了制造碎片焦虑的无效信息流。",
        "Day 14：精读原版章节，理解了清晰表达与独立判断力在AI时代的稀缺溢价。"
      ]
    },
    sidehustle: {
      id: "sidehustle",
      num: 7,
      name: "7. 副业实战",
      needMonthlyMedia: true,
      defaultLang: "中文实战 SOP + 全球一人公司案例",
      langOptions: ["中文实战变现 SOP", "英文 IndieHackers / Creator 案例", "中英混合信源"],
      creatorId: "c8",
      courseTitle: "下班后 2 小时：从细分痛点挖掘、最小 MVP 到首单闭环 30 天行动营",
      stages: [
        "阶段一 (Day 1-10)：需求雷达 — 从小红书/抖音评论区挖掘高付费意愿真实微痛点",
        "阶段二 (Day 11-20)：极速最小闭环 — 用最低成本上线验证页/模板包测试真实转化",
        "阶段三 (Day 21-30)：种子冷启动与复盘 — 跑通首批正反馈用户并输出月度副业实操复盘"
      ],
      todayMicroLesson: {
        day: 15,
        duration: "25 分钟",
        title: "Day 15 微课：副业防坑第一铁律 — 没验证 10 个真实目标用户的需求意愿前，绝不盲目投入重成本开发或囤货",
        keyPoints: [
          "实操公式：在小红书搜索「求推荐...模板/工具」「有没有办法解决...」，收集高频真实痛点原话。",
          "低成本验证：先做一页高颜值演示方案或试读样章发帖测试收藏与私信咨询率。",
          "今日行动打卡：收集 5 条目标领域的真实用户痛点评论，提炼出 1 句高共鸣选题标题。"
        ]
      },
      sampleNotes: [
        "Day 04：拆解了3个高复购一人副业案例，共同点是精准切入细分痛点而非贪大求全。",
        "Day 09：锁定本阶段副业方向：AI提效知识产品/垂直小工具 + 自媒体内容获客。",
        "Day 13：发出第一篇验证笔记，收获首批自然搜索收藏与私信反馈。"
      ]
    },
    workskill: {
      id: "workskill",
      num: 8,
      name: "8. 工作技能",
      needMonthlyMedia: true,
      defaultLang: "中文核心专业实战 + 官方英文一手资料",
      langOptions: ["中文大厂实战与职场方法论", "英文官方文档与前沿报告", "中英双语"],
      creatorId: "c9",
      courseTitle: "核心硬技能架构升级、AI 提效工作流与结构化向上汇报 30 讲",
      stages: [
        "阶段一 (Day 1-10)：专业壁垒深耕 — 高并发系统架构 / 复杂项目拆解与瓶颈定位",
        "阶段二 (Day 11-20)：AI 10倍提效流 — 将重复性文档、数据分析与代码审查自动化",
        "阶段三 (Day 21-30)：职场专业影响力 — 提炼实战方法论输出月度干货总结文章"
      ],
      todayMicroLesson: {
        day: 15,
        duration: "22 分钟",
        title: "Day 15 微课：如何把复杂专业工作做出高可见度？「金字塔结论先行 + 量化业务结果」表达框架",
        keyPoints: [
          "专业洞察：不仅要把底层架构或业务方案做扎实（如 Go 扛高并发流量 + Java 守复杂业务事务），更要用对方听得懂的结果语言呈现价值。",
          "汇报三段式：当前核心瓶颈指标 → 关键解法与权衡取舍 → 已验证的量化收益。",
          "今日实操打卡：用金字塔结构重构本周最重要的一项工作进展总结。"
        ]
      },
      sampleNotes: [
        "Day 06：梳理了核心业务与高并发流量分层治理方案，系统边界清晰度大幅提升。",
        "Day 10：搭建了个人常用 AI 提示词与自动化脚本库，日常琐碎耗时减少 40%。",
        "Day 14：用结论先行+数据对比重写了项目复盘文档，跨团队对齐一次通过。"
      ]
    },
    hobby: {
      id: "hobby",
      num: 9,
      name: "9. 兴趣审美",
      needMonthlyMedia: true,
      defaultLang: "中文生活美学与视觉教程",
      langOptions: ["中文摄影与生活美学教程", "英文国际视觉审美杂志/视频"],
      creatorId: "c10",
      courseTitle: "重塑日常审美感知力：街头光影摄影构图与手冲咖啡生活美学",
      stages: [
        "阶段一 (Day 1-10)：告别随手乱拍 — 留白构图、冷暖色彩对比与晨昏黄金一小时用光",
        "阶段二 (Day 11-20)：日常故事感抓拍与自然电影感后期影调调色拆解",
        "阶段三 (Day 21-30)：整理本月最满意的 9 张光影与生活记录发布月度美学作品集"
      ],
      todayMicroLesson: {
        day: 15,
        duration: "15 分钟",
        title: "Day 15 微课：手机如何拍出干净高级的电影故事感？学会“克制留白”与“拉低曝光补偿 -0.7EV”",
        keyPoints: [
          "构图心法：在日常街道寻找几何框架（窗影、树影明暗交界线），适当压暗暗部让光影层次自然浮现。",
          "生活治愈时刻：周末早起亲手冲一杯花果香手冲咖啡，带着发现美的眼睛散步 40 分钟。",
          "今日练习打卡：下班途中利用夕阳或街灯拍 1 张有明暗层次感的光影照片。"
        ]
      },
      sampleNotes: [
        "Day 07：学会手机点击亮部锁定曝光并微调小太阳，夜晚灯光氛围感立竿见影。",
        "Day 12：掌握了手冲咖啡 1:15 粉水比与闷蒸水流控制，风味层次清晰了非常多。"
      ]
    },
    emotion: {
      id: "emotion",
      num: 10,
      name: "10. 情感与人情世故",
      needMonthlyMedia: false,
      defaultLang: "中文人际沟通与关系心理学",
      langOptions: ["中文社交分寸与情感心理学", "英文亲密关系与依恋理论原著"],
      creatorId: "c11",
      subDimensions: ["人情世故", "爱情吸引", "友情维护", "亲情沟通"],
      courseTitle: "温和而有力量的人际必修课：友情、爱情、亲情与社会人情世故四维修炼",
      stages: [
        "阶段一 (Day 1-8 · 人情世故)：职场请教协作闭环、社交礼仪分寸与温和坚定拒绝艺术",
        "阶段二 (Day 9-16 · 爱情吸引)：摆脱讨好或回避内耗，建立舒展自信吸引力与高质量共情沟通",
        "阶段三 (Day 17-24 · 友情维护)：成年人同频挚友圈用心经营与双向滋养法则",
        "阶段四 (Day 25-30 · 亲情沟通)：与原生家庭温和课题分离，接住关心情绪并守住独立边界"
      ],
      dimLessons: {
        "人情世故": {
          title: "【人情世故】请前辈或跨团队伙伴帮忙的黄金三步闭环：事前给选择题、事中及时同步、事后真诚回响",
          points: [
            "底层逻辑：高级的人情世故从不是圆滑讨好，而是“事事有回音、让人舒服且放心”的确定性靠谱感。",
            "表达升级：不说让人有压力的“你周六有空吗？”，改成“关于XX问题想请教你10分钟，你看周四下午或周五中午我请你喝杯咖啡方便吗？”",
            "私密复盘打卡（仅自己可见）：回顾最近一次受人帮助或协助他人，我是否做好了事后反馈与感谢闭环？"
          ]
        },
        "爱情吸引": {
          title: "【爱情吸引】健康的亲密关系源于“舒展的自我内核”：停止患得患失的过度讨好，建立双向流动的情绪价值",
          points: [
            "核心底层：真正的持久吸引力来自“干净得体的外在状态 + 专注热爱自身生活的生命力 + 懂倾听有边界的真诚分享”。",
            "相处心法：把机械乏味的“在干嘛/吃了没”式盘问，升级为分享今天遇到的一个有趣瞬间并自然开启话题。",
            "私密复盘打卡：记录一次让自己感到舒展不内耗的高质量沟通表达。"
          ]
        },
        "友情维护": {
          title: "【友情维护】成年人的高质量友情：做减法远离消耗型社交，用“微小而具体的惦记”滋养同频挚友",
          points: [
            "社交减法：把珍贵的业余心力留给3-5位能聊成长、能彼此真诚托底的同频好友。",
            "行动技巧：读到好友关注领域的好内容或遇到一份合适的小礼物，随手发一句“刚看到这个第一时间就想到了你”。",
            "私密复盘打卡：今天给一位久未联系却珍视的老朋友发一条无功利目的的真诚问候。"
          ]
        },
        "亲情沟通": {
          title: "【亲情沟通】与父母长辈相处的“课题分离”智慧：先共情接住长辈的牵挂情绪，再温和坚定守住个人边界",
          points: [
            "心理拆解：长辈的唠叨或催促背后往往是用错了方式的担心与衰老失控感。",
            "沟通公式：先情绪认同（“爸/妈，我知道你们是心疼我怕我太辛苦”）→ 分享生活积极面给予安全感，不在情绪头上争输赢。",
            "私密复盘打卡：本周主动和家人打个10分钟温暖电话，分享一件生活里值得开心的小事。"
          ]
        }
      },
      sampleNotes: [
        "Day 06 [人情世故]：请跨部门伙伴协助后，第二天主动带了手冲挂耳致谢并在项目总结里公开致谢了对方。",
        "Day 11 [爱情吸引]：用主动分享今日趣事代替试探性追问，聊天氛围立刻变得轻松自然。"
      ]
    }
  },

  // 10. 会员自定义背景壁纸预设（离线高清 SVG 艺术渐变壁纸，同时支持上传任意本地图片）
  wallpaperPresets: [
    {
      id: "wp_aurora",
      name: "极光暗夜紫青",
      cssBg: "radial-gradient(circle at 18% 22%, rgba(37, 244, 238, 0.42) 0%, transparent 45%), radial-gradient(circle at 82% 75%, rgba(254, 44, 85, 0.38) 0%, transparent 48%), linear-gradient(135deg, #090d16 0%, #1a103c 52%, #0f172a 100%)"
    },
    {
      id: "wp_forest",
      name: "迷雾雪松森林",
      cssBg: "radial-gradient(circle at 75% 20%, rgba(16, 185, 129, 0.38) 0%, transparent 50%), radial-gradient(circle at 20% 80%, rgba(14, 116, 144, 0.40) 0%, transparent 50%), linear-gradient(160deg, #071917 0%, #132e29 55%, #0f172a 100%)"
    },
    {
      id: "wp_sunset",
      name: "落日琥珀金砂",
      cssBg: "radial-gradient(circle at 80% 25%, rgba(245, 158, 11, 0.45) 0%, transparent 48%), radial-gradient(circle at 22% 75%, rgba(225, 29, 72, 0.35) 0%, transparent 52%), linear-gradient(135deg, #1c1018 0%, #2e1a12 55%, #111827 100%)"
    },
    {
      id: "wp_glacier",
      name: "冰川晴空晨曦 (宜白天)",
      cssBg: "radial-gradient(circle at 20% 20%, rgba(56, 189, 248, 0.45) 0%, transparent 50%), radial-gradient(circle at 82% 78%, rgba(167, 139, 250, 0.42) 0%, transparent 50%), linear-gradient(135deg, #dbeafe 0%, #f1f5f9 50%, #ede9fe 100%)"
    }
  ],

  // 11. 各分类订阅博主「最近 5 个视频」动态库（支持按 10 大分类筛选不同订阅博主，查看每人最近 5 条视频）
  creatorVideosMap: {
    c1: [
      { vid: "v_c1_1", title: "优衣库秋冬混纺大衣红黑榜：这3件百元单品穿出千元Clean Fit质感", ago: "35分钟前", sortMin: 35, duration: "08:24", views: "12.4万", targetChannel: "outfit", highlights: ["00:45 混纺克重怎么看才不显廉价", "03:18 H型与梨形身材大衣衣长公式", "06:10 一衣三穿内搭色彩呼应"] },
      { vid: "v_c1_2", title: "告别臃肿！6°C 降温三层叠穿保暖又显瘦的黄金法则", ago: "昨天 20:15", sortMin: 1200, duration: "06:50", views: "9.8万", targetChannel: "outfit", highlights: ["01:05 领口露白2cm层次技巧", "04:12 高腰垂感涤纶西裤遮腿型实测"] },
      { vid: "v_c1_3", title: "COS 与 MUJI 基础款打底衫横评：水洗 10 次后谁领口不变形？", ago: "3天前", sortMin: 4320, duration: "10:12", views: "18.2万", targetChannel: "outfit", highlights: ["02:10 240g重磅纯棉vs混纺透气度", "07:40 胶囊衣橱最值得留的4件打底"] },
      { vid: "v_c1_4", title: "通勤胶囊衣橱极简改造：只用 8 件基础单品搭出两周不重样 OOTD", ago: "5天前", sortMin: 7200, duration: "11:05", views: "22.1万", targetChannel: "wardrobe", highlights: ["01:30 四季底色盘建立", "08:15 缺失单品低成本补齐思路"] },
      { vid: "v_c1_5", title: "涤纶防风硬壳怎么选不踩雷？城市机能 Gorpcore 入门避坑指南", ago: "1周前", sortMin: 10080, duration: "07:38", views: "8.5万", targetChannel: "outfit", highlights: ["01:50 防泼水指数与透气拉链细节", "05:20 短宽夹克拉长腿部比例实拍"] }
    ],
    c2: [
      { vid: "v_c2_1", title: "老钱风 Old Money 核心不是贵，而是「低饱和大地色 + 美利奴羊毛肌理」", ago: "1小时前", sortMin: 60, duration: "07:45", views: "15.6万", targetChannel: "outfit", highlights: ["00:55 燕麦驼+深藏青高级配色公式", "04:20 半拉链针织衫松弛感穿法"] },
      { vid: "v_c2_2", title: "秋冬灯芯绒与法兰绒面料全解析：如何穿出复古知识分子松弛感", ago: "2天前", sortMin: 2880, duration: "09:10", views: "11.3万", targetChannel: "outfit", highlights: ["02:00 坑条粗细对视觉显瘦的影响", "06:30 通勤与约会鞋履搭配细节"] },
      { vid: "v_c2_3", title: "风衣与廓形大衣肩线挑选指南：溜肩/窄肩也能撑起利落气场", ago: "4天前", sortMin: 5760, duration: "08:02", views: "14.0万", targetChannel: "outfit", highlights: ["01:40 插肩袖vs正肩袖实测对比", "05:50 腰带系法抬高腰线技巧"] },
      { vid: "v_c2_4", title: "不露Logo的高级感：5个千元内质感小众配饰与皮带点睛法则", ago: "6天前", sortMin: 8640, duration: "06:18", views: "7.9万", targetChannel: "outfit", highlights: ["01:20 哑光五金与皮质挑选", "04:10 全身色彩不超过三种原则"] },
      { vid: "v_c2_5", title: "换季衣橱断舍离：果断扔掉这 4 类廉价感单品，衣品立升一个台阶", ago: "9天前", sortMin: 12960, duration: "08:55", views: "26.4万", targetChannel: "wardrobe", highlights: ["02:15 易起球化纤混纺识别法", "06:45 长期主义经典款投资建议"] }
    ],
    c3: [
      { vid: "v_c3_1", title: "早C晚A翻车烂脸？配方师手把手教你「早防护·晚修护」零刺激分时公式", ago: "48分钟前", sortMin: 48, duration: "09:30", views: "19.5万", targetChannel: "skincare", highlights: ["01:10 原型维C与衍生物按肤质选法", "04:45 A醇新手隔天建立耐受时间表", "07:20 绝对不能同晚叠涂的猛药清单"] },
      { vid: "v_c3_2", title: "冬季空调房外油内干急救：百元级神经酰胺 B5 面霜真实成分横评", ago: "昨天 19:00", sortMin: 1320, duration: "08:15", views: "13.2万", targetChannel: "skincare", highlights: ["02:05 封闭剂与仿生脂质配比拆解", "05:50 薄涂vs厚敷掌心乳化手法"] },
      { vid: "v_c3_3", title: "通勤防晒到底要不要卸妆？实测 6 款热门清爽防晒洗面奶清洁力", ago: "3天前", sortMin: 4400, duration: "07:22", views: "16.8万", targetChannel: "skincare", highlights: ["01:35 物化结合防晒成膜原理", "05:10 氨基酸洁面一次洗净判断标准"] },
      { vid: "v_c3_4", title: "黑头闭口反复长？2%水杨酸与壬二酸局部点涂的正确打开方式", ago: "6天前", sortMin: 8700, duration: "06:45", views: "21.0万", targetChannel: "skincare", highlights: ["01:15 严禁全脸高频猛刷误区", "04:30 刷酸后无油积雪草退红搭配"] },
      { vid: "v_c3_5", title: "200元搞定全套早晚精简护肤：学生党与极简派闭眼入高性价比清单", ago: "8天前", sortMin: 11520, duration: "10:04", views: "31.2万", targetChannel: "skincare", highlights: ["02:30 洁面+控油抗氧+防晒三步封神", "07:50 省下智商税爽肤水预算"] }
    ],
    c4: [
      { vid: "v_c4_1", title: "穿衣挺拔第一课：4个动作雕刻直角肩与紧致背部，彻底告别圆肩驼背", ago: "1.5小时前", sortMin: 90, duration: "11:20", views: "24.6万", targetChannel: "fitness", highlights: ["01:00 冬季肩袖关节无痛热身必做", "04:15 哑铃侧平举不耸肩发力细节", "08:30 绳索面拉强化肩后束实操"] },
      { vid: "v_c4_2", title: "为什么狂跑步却瘦不下来？「全身复合抗阻+坡度快走」保肌刷脂全解", ago: "2天前", sortMin: 2950, duration: "09:48", views: "17.3万", targetChannel: "fitness", highlights: ["02:10 力量训练拉高全天静息代谢", "06:40 跑步机坡度12速度4.5黄金心率"] },
      { vid: "v_c4_3", title: "每天久坐10小时体态自救：15分钟无器械改善手机探颈与骨盆前倾", ago: "4天前", sortMin: 5800, duration: "15:10", views: "38.9万", targetChannel: "fitness", highlights: ["01:45 靠墙天使胸椎灵活性打开", "09:20 臀桥与死虫式唤醒深层核心"] },
      { vid: "v_c4_4", title: "深蹲与罗马尼亚硬拉下背酸痛？一招找到髋铰链（Hip Hinge）臀腿发力感", ago: "6天前", sortMin: 8800, duration: "08:36", views: "14.2万", targetChannel: "fitness", highlights: ["01:55 核心腹内压呼吸锁紧技巧", "05:30 提臀显腿长的后侧链动作轨迹"] },
      { vid: "v_c4_5", title: "自然塑形组间休息多久最科学？75秒 vs 45秒容量与泵感实测", ago: "10天前", sortMin: 14400, duration: "07:15", views: "9.4万", targetChannel: "fitness", highlights: ["02:00 复合动作与孤立动作间歇差异", "05:10 训练容量渐进超负荷记录法"] }
    ],
    c5: [
      { vid: "v_c5_1", title: "拒绝冷冰冰水煮菜！冬季温热高蛋白番茄炖牛腩，15分钟搞定3天备餐", ago: "2小时前", sortMin: 120, duration: "06:55", views: "16.1万", targetChannel: "diet", highlights: ["00:50 按TDEE动态换算碳蛋脂克数", "03:30 高压锅零失败软烂牛腩配方"] },
      { vid: "v_c5_2", title: "外食族与便利店减脂封神榜：罗森/711/赛百味怎么搭够35g蛋白质？", ago: "昨天 12:30", sortMin: 1600, duration: "08:12", views: "29.7万", targetChannel: "diet", highlights: ["01:25 避开沙拉酱隐形油脂刺客", "05:40 20元以内高饱腹便利店三餐公式"] },
      { vid: "v_c5_3", title: "训练日高碳水 vs 休息日控糖：碳水循环法让你掉秤不掉精力", ago: "3天前", sortMin: 4500, duration: "09:05", views: "12.8万", targetChannel: "diet", highlights: ["02:10 训前快碳香蕉与训后修复窗口", "06:20 低GI杂粮饭防午后犯困实测"] },
      { vid: "v_c5_4", title: "5款早八人3分钟快手高蛋白早餐：稳住全天血糖不暴食", ago: "5天前", sortMin: 7400, duration: "05:48", views: "18.5万", targetChannel: "diet", highlights: ["01:10 隔夜燕麦杯vs全麦欧包滑蛋", "04:05 抗炎莓果与优质脂肪搭配"] },
      { vid: "v_c5_5", title: "聚餐火锅烧烤防胖指南：掌握进食顺序与隔日轻断食补救法", ago: "8天前", sortMin: 11600, duration: "07:30", views: "22.3万", targetChannel: "diet", highlights: ["01:50 清汤锅底+海鲜瘦牛肉优先法则", "05:15 次日高钾排钠消水肿食谱"] }
    ],
    c6: [
      { vid: "v_c6_1", title: "为什么单词都认识连起来却听不懂？15分钟攻克美语核心弱读与吞音", ago: "3小时前", sortMin: 180, duration: "14:20", views: "11.9万", targetChannel: "lang", highlights: ["01:30 功能词 to / for / of 真实弱读音变", "08:45 影子跟读 Shadowing 三遍盲听法"] },
      { vid: "v_c6_2", title: "别再满嘴 Actually 和 I think！跨国职场高情商补充观点地道句块", ago: "2天前", sortMin: 3000, duration: "10:15", views: "15.4万", targetChannel: "lang", highlights: ["02:05 Building on what you said 用法", "06:30 温和反对且显得专业的表达"] },
      { vid: "v_c6_3", title: "每天通勤15分钟无痛练成母语语感：播客精听与3分钟脱稿复述SOP", ago: "4天前", sortMin: 5900, duration: "09:40", views: "9.6万", targetChannel: "lang", highlights: ["01:50 按意群断句而非逐词脑内翻译", "07:10 手机录音自检语调升降"] },
      { vid: "v_c6_4", title: "咖啡馆闲聊与海外自由行破冰Small Talk：自然开启话题的12个万能句", ago: "7天前", sortMin: 10100, duration: "11:50", views: "13.1万", targetChannel: "lang", highlights: ["02:20 告别教科书式 Fine thank you", "08:00 用开放式细节提问延续对话"] },
      { vid: "v_c6_5", title: "技术文档与英文一手原著极速阅读法：如何戒掉回读习惯提升2倍阅读速度", ago: "11天前", sortMin: 15800, duration: "08:55", views: "8.2万", targetChannel: "lang", highlights: ["01:40 抓主谓宾骨架忽略修饰从句", "06:00 建立个人高频动词搭配库"] }
    ],
    c7: [
      { vid: "v_c7_1", title: "深度拆解《纳瓦尔宝典》：普通人如何利用代码与自媒体构建无需许可的杠杆", ago: "25分钟前", sortMin: 25, duration: "16:40", views: "32.5万", targetChannel: "cognition", highlights: ["01:20 为什么纯出卖时间无法积累财富复利", "07:35 专长知识+公开写作=超级个人品牌", "13:10 每月一篇深度总结的费曼倒逼效应"] },
      { vid: "v_c7_2", title: "查理·芒格逆向思维模型：想知道如何过好这一年，先列出什么会毁掉这一年", ago: "昨天 21:40", sortMin: 1100, duration: "12:18", views: "21.8万", targetChannel: "cognition", highlights: ["02:15 砍掉碎片化多巴胺成瘾源", "08:20 建立每日高能量微习惯系统"] },
      { vid: "v_c7_3", title: "破除「收藏即学会」心理陷阱：用费曼输出法重构你的知识消化闭环", ago: "3天前", sortMin: 4600, duration: "10:50", views: "27.4万", targetChannel: "cognition", highlights: ["01:50 输入与输出的1:1黄金投入比", "06:45 如何把30天随手笔记变成爆款长文"] },
      { vid: "v_c7_4", title: "第一性原理与沉没成本切割：高认知者在关键决策时的3个反直觉习惯", ago: "6天前", sortMin: 8900, duration: "13:05", views: "14.9万", targetChannel: "cognition", highlights: ["02:40 假设今天重新开始我还会选它吗", "09:15 二阶思维看3年后的复利收益"] },
      { vid: "v_c7_5", title: "精力管理大于时间管理：如何设计每天下班后2小时的心流专注暗室", ago: "9天前", sortMin: 13100, duration: "11:12", views: "19.3万", targetChannel: "cognition", highlights: ["01:30 物理隔离手机通知干扰", "07:20 用15分钟微启动击碎拖延症"] }
    ],
    c8: [
      { vid: "v_c8_1", title: "一人公司副业冷启动SOP：如何从评论区挖出月入过万的细分微痛点？", ago: "55分钟前", sortMin: 55, duration: "13:25", views: "25.1万", targetChannel: "sidehustle", highlights: ["01:15 搜索关键词「求推荐/有没有工具」实操", "06:10 48小时上线最小验证页测转化率", "10:40 首批100个精准种子用户引流路径"] },
      { vid: "v_c8_2", title: "无需支付牌照也能跑通订阅变现！详解「私域收款+管理员令牌核销」轻量模式", ago: "2天前", sortMin: 2700, duration: "09:50", views: "18.7万", targetChannel: "sidehustle", highlights: ["01:40 临时体验令牌与长期PRO令牌定价锚点", "06:25 零手续费高信任私域交付闭环"] },
      { vid: "v_c8_3", title: "Build in Public 公开构建实战：为什么每月发一篇副业复盘贴是最好的免费获客？", ago: "4天前", sortMin: 5600, duration: "11:08", views: "14.3万", targetChannel: "sidehustle", highlights: ["02:00 真实踩坑数据比吹嘘更有转化力", "07:50 一稿三发（小红书/抖音/公众号）模板"] },
      { vid: "v_c8_4", title: "独立开发者防坑铁律：没找到10个真实付费意愿用户前，绝不写废代码", ago: "7天前", sortMin: 10200, duration: "10:30", views: "20.6万", targetChannel: "sidehustle", highlights: ["01:55 用可点击RP原型做假门需求测试", "07:15 砍掉80%自嗨伪需求功能"] },
      { vid: "v_c8_5", title: "AI工作流加持下的数字产品变现：把你的专业经验封装成高复购模板与微课", ago: "10天前", sortMin: 14500, duration: "12:42", views: "16.9万", targetChannel: "sidehustle", highlights: ["02:30 从解决自己痛点出发打磨产品", "09:00 阶梯式会员权益设计法则"] }
    ],
    c9: [
      { vid: "v_c9_1", title: "大厂混合架构实战：为什么用 Go 扛高并发网关与Feed流，用 Java 守核心业务？", ago: "4小时前", sortMin: 240, duration: "18:15", views: "17.8万", targetChannel: "workskill", highlights: ["01:50 Go协程池并发抓取与Redis毫秒级鉴权", "08:30 Spring Boot 3 + AI 复杂领域编排优势", "14:20 跨语言网关路由与无感容灾方案"] },
      { vid: "v_c9_2", title: "Redis BitMap 与 Sorted Set 实战：极低内存实现千万级打卡热力图与最新5条动态流", ago: "2天前", sortMin: 3100, duration: "14:05", views: "13.6万", targetChannel: "workskill", highlights: ["02:15 ZREVRANGE 毫秒级读取订阅博主Top5视频", "09:40 BitMap 统计连续打卡连胜天数算法"] },
      { vid: "v_c9_3", title: "AI 10倍提效工程流：如何用架构师思维编写工程级 PRD 与 Gherkin 验收标准", ago: "5天前", sortMin: 7100, duration: "12:30", views: "19.2万", targetChannel: "workskill", highlights: ["01:45 用用户结果切片代替拍脑袋排期", "08:10 Given-When-Then消除前后端联调扯皮"] },
      { vid: "v_c9_4", title: "晋升述职与向上汇报必杀技：金字塔结论先行 + 业务量化指标呈现法", ago: "7天前", sortMin: 10300, duration: "10:48", views: "23.4万", targetChannel: "workskill", highlights: ["01:30 30秒电梯演讲讲清项目业务价值", "06:55 技术重构如何换算成业务收益语言"] },
      { vid: "v_c9_5", title: "线上高并发慢查询雪崩复盘：超时熔断、读写分离与异步批量刷盘最佳实践", ago: "12天前", sortMin: 17200, duration: "15:50", views: "11.5万", targetChannel: "workskill", highlights: ["03:10 下游爬虫超时隔离防止拖垮主线程池", "11:00 高频点赞计数内存聚合落库"] }
    ],
    c10: [
      { vid: "v_c10_1", title: "手机也能拍出电影故事感！掌握「克制留白 + 压低曝光 -0.7EV」街头光影秘诀", ago: "2.5小时前", sortMin: 150, duration: "08:40", views: "21.3万", targetChannel: "hobby", highlights: ["01:05 寻找晨昏黄金一小时明暗交界线", "04:50 锁焦下拉小太阳拍出干净夜景高级感"] },
      { vid: "v_c10_2", title: "周末治愈仪式感：零基础手冲咖啡 1:15 黄金粉水比与三段式注水全演示", ago: "3天前", sortMin: 4200, duration: "09:15", views: "12.7万", targetChannel: "hobby", highlights: ["01:40 浅烘花果香豆水温91°C控制", "06:00 30秒闷蒸释放二氧化碳细节"] },
      { vid: "v_c10_3", title: "告别僵硬游客照：利用橱窗前景、建筑几何引导线拍出松弛自然人像", ago: "5天前", sortMin: 7300, duration: "07:50", views: "18.9万", targetChannel: "hobby", highlights: ["01:25 不看镜头抓拍行走动态瞬间", "05:10 三分法构图与人物视线留白"] },
      { vid: "v_c10_4", title: "Lightroom / 手机自带调色通用公式：5步调出冷暖对比胶片青橙色调", ago: "8天前", sortMin: 11400, duration: "10:22", views: "25.0万", targetChannel: "hobby", highlights: ["02:10 S型曲线提拉暗部胶片灰质感", "07:05 阴影加青色、高光加暖黄参数拆解"] },
      { vid: "v_c10_5", title: "如何整理输出你的第一份月度摄影作品集？九宫格叙事排版心法", ago: "11天前", sortMin: 15900, duration: "06:58", views: "9.8万", targetChannel: "mediahub", highlights: ["01:15 远景-中景-特写节奏穿插排版", "04:40 统一色调色温打造个人审美标签"] }
    ],
    c11: [
      { vid: "v_c11_1", title: "高级的人情世故不是讨好，而是「事前给选择题、事中同步、事后有回响」", ago: "1小时前", sortMin: 65, duration: "10:35", views: "36.8万", targetChannel: "emotion", highlights: ["01:10 请前辈帮忙如何开口让人零压力答应", "05:40 事成之后建立长期贵人信任的闭环细节"] },
      { vid: "v_c11_2", title: "亲密关系吸引力法则：戒掉患得患失的查户口追问，用“分享生命力”开启双向奔赴", ago: "昨天 22:10", sortMin: 1050, duration: "12:05", views: "28.4万", targetChannel: "emotion", highlights: ["02:00 为什么过度讨好反而丧失吸引力", "07:30 高质量约会动线设计与松弛感倾听"] },
      { vid: "v_c11_3", title: "成年人的友情减法：远离消耗型社交，用“微小而具体的惦记”经营3-5位挚友", ago: "4天前", sortMin: 5500, duration: "08:50", views: "15.2万", targetChannel: "emotion", highlights: ["01:45 识别单向索取情绪黑洞关系", "05:55 无功利日常问候与价值互惠"] },
      { vid: "v_c11_4", title: "与父母长辈温和“课题分离”：接住牵挂情绪、守住人生边界的沟通三步法", ago: "6天前", sortMin: 8500, duration: "11:30", views: "22.9万", targetChannel: "emotion", highlights: ["02:20 先共情父母焦虑而非讲道理争输赢", "08:00 主动报喜给予确定性安心感"] },
      { vid: "v_c11_5", title: "职场体面拒绝艺术：既不当老好人背锅，又不伤和气的高情商话术模板", ago: "9天前", sortMin: 13000, duration: "09:18", views: "19.7万", targetChannel: "emotion", highlights: ["01:35 先亮明手头优先级排期再给替代建议", "06:10 守住边界反而赢得专业尊重"] }
    ]
  },

  // 12. 管理员订阅令牌初始台账（支持签发「临时令牌」与「长期令牌」驱动用户付费订阅）
  adminTokens: [
    {
      code: "UP-LONG-PERM-PRO888",
      kind: "长期令牌",
      durationLabel: "永久有效",
      tier: "PRO",
      price: 299,
      status: "unused",
      note: "创始种子客户永久PRO卡（含自定义背景+三大菜单自定义扩展）",
      createdAt: "2026-12-14 10:00"
    },
    {
      code: "UP-LONG-365D-K9M24X",
      kind: "长期令牌",
      durationLabel: "365天 (年卡)",
      tier: "PRO",
      price: 128,
      status: "unused",
      note: "小红书年卡订阅待发放（解锁全部 PRO 自定义菜单功能）",
      createdAt: "2026-12-14 11:20"
    },
    {
      code: "UP-TMP-30D-V7P31A",
      kind: "临时令牌",
      durationLabel: "30天 (月卡)",
      tier: "VIP",
      price: 19.9,
      status: "unused",
      note: "微信月度订阅客户（解锁会员自定义背景图）",
      createdAt: "2026-12-14 13:15"
    },
    {
      code: "UP-TMP-7D-T5R19B",
      kind: "临时令牌",
      durationLabel: "7天 (体验周卡)",
      tier: "VIP",
      price: 6.9,
      status: "unused",
      note: "新用户7天临时体验令牌",
      createdAt: "2026-12-14 14:05"
    },
    {
      code: "UP-TMP-3D-OLD001",
      kind: "临时令牌",
      durationLabel: "3天 (已到期)",
      tier: "VIP",
      price: 0,
      status: "revoked",
      note: "早期引流测试过期吊销记录",
      createdAt: "2026-12-01 09:30"
    }
  ]
};

