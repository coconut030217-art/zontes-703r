(() => {
  gsap.registerPlugin(ScrollTrigger);

  const TOTAL_FRAMES = 200;
  const FRAME_PATH = (index) =>
    `./frames/frame_${String(index).padStart(4, "0")}.webp?v=3`;

  const canvas = document.getElementById("hero-canvas");
  const ctx = canvas.getContext("2d", { alpha: false });

  const preloader = document.getElementById("preloader");
  const preloaderBar = document.getElementById("preloader-bar");
  const preloaderPercent = document.getElementById("preloader-percent");
  const preloaderCount = document.getElementById("preloader-count");
  const telemetryFill = document.getElementById("telemetry-fill");
  const telemetryFrame = document.getElementById("telemetry-frame");
  const telemetryPhase = document.getElementById("telemetry-phase");

  const images = new Array(TOTAL_FRAMES);
  const state = { frame: 0 };
  let lastRenderedFrame = -1;

  // =========================================================
  // 1. 高清屏适配 (devicePixelRatio) + object-fit: cover 自适应绘制
  // =========================================================
  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    lastRenderedFrame = -1;
    renderFrame(Math.round(state.frame));
  }

  function renderFrame(index) {
    const clamped = Math.max(0, Math.min(TOTAL_FRAMES - 1, index));
    if (clamped === lastRenderedFrame) return;
    const img = images[clamped];
    if (!img || !img.complete || img.naturalWidth === 0) return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;

    // 保持 object-fit: cover 效果并居中偏下微调以完整呈现拉法红车身
    const scale = Math.max(vw / iw, vh / ih);
    const drawW = iw * scale;
    const drawH = ih * scale;
    const offsetX = (vw - drawW) * 0.5;
    const offsetY = (vh - drawH) * 0.54;

    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, vw, vh);
    ctx.drawImage(img, offsetX, offsetY, drawW, drawH);

    lastRenderedFrame = clamped;
    telemetryFrame.textContent = `F ${String(clamped + 1).padStart(3, "0")}`;
  }

  // =========================================================
  // 2. 预加载全部 200 帧后解锁滚动（并发预加载拉花实车图）
  // =========================================================
  function preloadAllFrames() {
    let loaded = 0;
    [
      "./assets/livery_black_gold.jpg",
      "./assets/livery_racing_tri.jpg",
      "./assets/livery_crimson_stealth.jpg",
    ].forEach((src) => {
      const p = new Image();
      p.src = src;
    });

    return new Promise((resolve) => {
      for (let i = 1; i <= TOTAL_FRAMES; i++) {
        const img = new Image();
        img.decoding = "async";
        img.src = FRAME_PATH(i);

        const onDone = () => {
          loaded++;
          const pct = Math.round((loaded / TOTAL_FRAMES) * 100);
          preloaderBar.style.width = `${pct}%`;
          preloaderPercent.textContent = `${pct}%`;
          preloaderCount.textContent = `${String(loaded).padStart(3, "0")} / ${TOTAL_FRAMES}`;
          if (loaded === TOTAL_FRAMES) resolve();
        };

        img.onload = onDone;
        img.onerror = onDone;
        images[i - 1] = img;
      }
    });
  }

  // =========================================================
  // 3. GSAP ScrollTrigger 驱动序列帧与 4 段文案浮现
  // =========================================================
  function initScrollStory() {
    const beats = document.querySelectorAll(".story-beat");

    // 严格对应 0%-15%, 25%-45%, 55%-75%, 85%-100%
    const ranges = [
      { el: beats[0], start: 0.0, peakIn: 0.0, peakOut: 0.11, end: 0.16, yFrom: 0, yTo: -24 },
      { el: beats[1], start: 0.24, peakIn: 0.29, peakOut: 0.41, end: 0.46, yFrom: 30, yTo: -24 },
      { el: beats[2], start: 0.54, peakIn: 0.59, peakOut: 0.71, end: 0.76, yFrom: 30, yTo: -24 },
      { el: beats[3], start: 0.84, peakIn: 0.89, peakOut: 1.0, end: 1.02, yFrom: 34, yTo: 0 },
    ];

    function updateBeats(progress) {
      telemetryFill.style.height = `${(progress * 100).toFixed(1)}%`;
      if (telemetryPhase) {
        if (progress < 0.2) telemetryPhase.textContent = "HERO";
        else if (progress < 0.48) telemetryPhase.textContent = "EXPLODE";
        else if (progress < 0.78) telemetryPhase.textContent = "ENGINE";
        else telemetryPhase.textContent = "ASSEMBLE";
      }

      ranges.forEach((b) => {
        let opacity = 0;
        let y = b.yFrom;

        if (progress >= b.start && progress <= b.end) {
          if (progress < b.peakIn) {
            const t = (progress - b.start) / Math.max(b.peakIn - b.start, 0.001);
            opacity = t;
            y = b.yFrom * (1 - t);
          } else if (progress <= b.peakOut) {
            opacity = 1;
            y = 0;
          } else {
            const t = (progress - b.peakOut) / Math.max(b.end - b.peakOut, 0.001);
            opacity = Math.max(0, 1 - t);
            y = b.yTo * t;
          }
        }

        b.el.style.opacity = opacity.toFixed(3);
        b.el.style.visibility = opacity > 0.01 ? "visible" : "hidden";
        b.el.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
      });
    }

    renderFrame(0);
    updateBeats(0);

    gsap.to(state, {
      frame: TOTAL_FRAMES - 1,
      ease: "none",
      scrollTrigger: {
        trigger: "#scrolly-stage",
        start: "top top",
        end: "bottom bottom",
        scrub: 0.5,
        onUpdate: (self) => {
          renderFrame(Math.round(state.frame));
          updateBeats(self.progress);
        },
      },
    });
  }

  // =========================================================
  // 4. 实车影棚贴纸拉花切换器 + 4 热点交互
  // =========================================================
  const LIVERIES = {
    "black-gold": {
      image: "./assets/livery_black_gold.jpg",
      tag: "RECOMMENDED · 意式超跑暗黑奢华",
      title: "烈焰黑金 · 暗夜赛道版画",
      summary:
        "最契合升仕 703R 裸露铝合金双翼梁的改装方案：完整保留 18L 金属油箱原厂拉法红高光漆面，在机甲前伸侧翼、定风翼与下导流腹兜贴覆哑光锻造碳纹理膜，以 3mm 拉丝暗金细线勾勒油箱与短尾折角，压住红漆躁动感，高级感堪比杜卡迪 Streetfighter V4 SP。",
      swatches: [
        { color: "#d61826", flex: 5 },
        { color: "#15161b", flex: 4 },
        { color: "#d8b46e", flex: 1.4 },
      ],
      zones: [
        {
          name: "01 · 18L 拉法红金属油箱",
          desc: "保留原厂亮面拉法红，两侧贴黑红蜂窝防滑鱼骨贴，压弯夹持更稳且防皮带刮花。",
        },
        {
          name: "02 · 机甲侧翼 & 锻造碳定风翼",
          desc: "贴覆哑光锻造碳纹理改色膜 + 3mm 拉丝暗金勾边线，强化前冲俯冲轮廓。",
        },
        {
          name: "03 · 高翘短尾 & 蓝烧底排呼应",
          desc: "尾壳红黑双拼配金色极简 703R 字标，下方裸露蓝烧钛合金短排与双翼梁金属原色。",
        },
        {
          name: "04 · 马祖奇金叉 & 红金轮毂贴",
          desc: "17 寸黑轮毂贴红金分段反光内圈条，与金色倒置前减震和红色 Brembo 卡钳形成闭环。",
        },
      ],
      material: "3M 2080 铸造级改色膜 + 锻造碳纹膜 + 3mm 金属拉丝金线",
      vibe: "暗黑奢华 · 低调狠货 · 极耐看",
      legal: "贴覆面积约 22%（小于 30% 法定上限），免备案合法上路",
      cost: "¥480 – ¥1,180",
    },
    "racing-tri": {
      image: "./assets/livery_racing_tri.jpg",
      tag: "FACTORY RACING · 赛道厂队图腾",
      title: "竞速红白蓝 · #07 厂队几何版画",
      summary:
        "致敬公升级耐力赛厂队涂装：在拉法红基底上，顺着 703R 机甲螳螂头与侧导流棱线斜切珍珠白与竞速深蓝锐角拉花，加装熏黑加高竞技风挡并贴覆 #07 赛道号码贴，配合裸露银色双翼梁车架，跑山抓拍回头率 100%。",
      swatches: [
        { color: "#e11d2e", flex: 5 },
        { color: "#f4f5f7", flex: 3 },
        { color: "#1d4ed8", flex: 2 },
      ],
      zones: [
        {
          name: "01 · 油箱肩部三色速度切线",
          desc: "沿油箱隆起肌肉折线斜贴珍珠白+深海蓝几何色块，拉长整车侧面视觉速度感。",
        },
        {
          name: "02 · 熏黑风挡 #07 号码牌 & 侧翼",
          desc: "机甲螳螂头上方加装熏黑竞技小风挡贴 #07 赛事号，侧定风翼做红白蓝呼应。",
        },
        {
          name: "03 · 短尾竞技斜纹 & 双翼梁留白",
          desc: "高翘短尾贴红白蓝收尾拉花，完全保留银色铝合金双翼梁与鸥翼摇臂不遮挡。",
        },
        {
          name: "04 · 红白双色赛道轮毂贴",
          desc: "前后 17 寸轮辋贴红白双色断续竞速圈贴，动态行驶时呈现清晰光环。",
        },
      ],
      material: "进口高粘户外级抗 UV 数码喷绘套贴（覆超亮/哑光保护膜）",
      vibe: "热血厂队 · 跑山焦点 · 战斗感拉满",
      legal: "红白蓝拼色控制在全车面积 28% 以内，不遮挡大灯与转向灯",
      cost: "¥320 – ¥720",
    },
    "crimson-stealth": {
      image: "./assets/livery_crimson_stealth.jpg",
      tag: "STEALTH SAMURAI · 极简黑武士",
      title: "赤刃武士 · 消光黑红极简版",
      summary:
        "专为喜欢黑武士风格的骑士定制：全车撕除多余杂标，将侧翼、下腹兜乃至铝合金车架局部贴覆消光绸缎黑，仅保留油箱上半部丝绒拉法红与定风翼边缘 1.5mm 荧光赤红刀锋细线，冷峻克制、杀气十足。",
      swatches: [
        { color: "#0f1014", flex: 6 },
        { color: "#b91522", flex: 3.4 },
        { color: "#ff2a3c", flex: 0.6 },
      ],
      zones: [
        {
          name: "01 · 丝绒缎面红油箱 + 哑黑中脊",
          desc: "原厂红油箱覆透明哑光 TPU 车衣秒变丝绒缎面红，油箱顶部中脊贴消光黑拉丝条。",
        },
        {
          name: "02 · 1.5mm 赤刃荧光红定风翼勾边",
          desc: "纯黑锻造碳定风翼外沿仅勾勒 1.5mm 极细赤红反光线，夜骑灯光下如刀锋出鞘。",
        },
        {
          name: "03 · 全车去标化 & 黑化尾段",
          desc: "清除全车多余出厂警示贴，短尾两侧以消光黑收窄视觉宽度，极致干练。",
        },
        {
          name: "04 · 黑武士轮毂 + 鲜红卡钳唯一撞色",
          desc: "轮毂不做花哨贴纸，仅靠鲜红色 Brembo 径向四活塞卡钳作为下半部视觉焦点。",
        },
      ],
      material: "哑光缎面 TPU 隐形车衣（防刮自修复）+ 消光黑局部改色膜",
      vibe: "冷峻机甲 · 极简黑武士 · 兼顾护漆",
      legal: "主色调仍为红黑双色，若黑化超过 30% 花 10 元去车管所变更行驶证即可",
      cost: "¥680 – ¥1,680",
    },
  };

  let currentLiveryKey = "black-gold";
  let currentZoneIdx = 0;

  function updateFloatingCaption(zoneIdx) {
    const data = LIVERIES[currentLiveryKey];
    if (!data) return;
    currentZoneIdx = zoneIdx;
    const z = data.zones[zoneIdx] || data.zones[0];
    document.querySelector(".caption-step").textContent = `HOTSPOT 0${zoneIdx + 1}`;
    document.getElementById("caption-title").textContent = z.name;
    document.getElementById("caption-desc").textContent = z.desc;

    document.querySelectorAll(".hotspot-pin").forEach((pin, idx) => {
      pin.classList.toggle("is-selected", idx === zoneIdx);
    });
    document.querySelectorAll(".zone-chip").forEach((chip, idx) => {
      chip.classList.toggle("is-selected", idx === zoneIdx);
    });
  }

  function renderLivery(key) {
    const data = LIVERIES[key];
    if (!data) return;
    currentLiveryKey = key;

    const previewImg = document.getElementById("livery-preview-img");
    if (previewImg && !previewImg.src.endsWith(data.image.replace("./", ""))) {
      previewImg.classList.add("is-switching");
      setTimeout(() => {
        previewImg.src = data.image;
        previewImg.onload = () => previewImg.classList.remove("is-switching");
      }, 150);
    }

    document.getElementById("livery-tag").textContent = data.tag;
    document.getElementById("livery-title").textContent = data.title;
    document.getElementById("livery-summary").textContent = data.summary;
    document.getElementById("livery-material").textContent = data.material;
    document.getElementById("livery-vibe").textContent = data.vibe;
    document.getElementById("livery-legal").textContent = data.legal;
    document.getElementById("livery-cost").textContent = data.cost;

    document.getElementById("livery-swatch-bar").innerHTML = data.swatches
      .map((s) => `<span style="background:${s.color};flex:${s.flex}"></span>`)
      .join("");

    const zonesEl = document.getElementById("livery-zones");
    zonesEl.innerHTML = data.zones
      .map(
        (z, idx) => `
      <div class="zone-chip ${idx === currentZoneIdx ? "is-selected" : ""}" data-zone-chip="${idx}">
        <strong>${z.name}</strong>
        <span>${z.desc}</span>
      </div>`
      )
      .join("");

    zonesEl.querySelectorAll(".zone-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        updateFloatingCaption(Number(chip.dataset.zoneChip));
      });
    });

    updateFloatingCaption(currentZoneIdx);
  }

  document.querySelectorAll(".hotspot-pin").forEach((pin) => {
    pin.addEventListener("click", () => {
      updateFloatingCaption(Number(pin.dataset.zone));
    });
  });

  document.querySelectorAll(".livery-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".livery-tab").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      renderLivery(btn.dataset.livery);
    });
  });

  // =========================================================
  // 5. 三阶自选改装配置器（支持单项勾选 + 实时预算与减重计算 + 一键复制清单）
  // =========================================================
  const MOD_TIERS = {
    street: {
      gain: "颜值翻倍 · 原地倒车零焦虑 · 100% 合法免备案年检无忧",
      items: [
        {
          tag: "外观灵魂",
          name: "专属红黑锻造碳贴膜 + 防滑鱼骨油箱贴",
          desc: "顺着 703R 18L 金属油箱与侧翼棱线局部套贴，兼顾膝部压弯夹持摩擦力与漆面保护。",
          minPrice: 350,
          maxPrice: 800,
          weightDelta: 0,
          effect: "质感跃升",
        },
        {
          tag: "车尾收紧",
          name: "CNC 铝合金短尾牌照架 + 隐藏牌照灯",
          desc: "替换原厂长尾泥瓦，配合 703R 原生底置短排，彻底解放 180 宽胎与高翘战斗尾线。",
          minPrice: 260,
          maxPrice: 480,
          weightDelta: -0.9,
          effect: "-0.9 kg",
        },
        {
          tag: "车头机甲感",
          name: "前脸空气动力学定风翼 + 熏黑小风挡",
          desc: "强化「螳螂头」前脸横向宽体气场，高速巡航有效梳理胸口迎面乱流。",
          minPrice: 320,
          maxPrice: 650,
          weightDelta: -0.1,
          effect: "风阻优化",
        },
        {
          tag: "核心刚需防护",
          name: "竞技防摔球 + GB 风格三缸发动机保护盖 + 水箱护网",
          desc: "703R 水箱位置较低且三缸边盖宽，护网防前轮卷石击穿水箱，防摔护盖原地倒车零伤漆。",
          minPrice: 680,
          maxPrice: 1200,
          weightDelta: -0.2,
          effect: "必装保险",
        },
        {
          tag: "操控触感",
          name: "CNC 防折断可调牛角 + 竞技软胶手把套",
          desc: "红黑阳极氧化配色呼应拉法红车身，六段间距微调让两指刹车与离合收放更细腻。",
          minPrice: 260,
          maxPrice: 420,
          weightDelta: -0.2,
          effect: "手感升级",
        },
        {
          tag: "姿态点睛",
          name: "CNC 防眩光蓝镜手把端子后视镜",
          desc: "取消车把上方高耸原厂镜，整车侧面天际线瞬间低趴纯粹，街霸姿态一步到位。",
          minPrice: 220,
          maxPrice: 450,
          weightDelta: -0.4,
          effect: "-0.4 kg",
        },
      ],
    },
    canyon: {
      gain: "120° 三缸高频哨音彻底觉醒 · 连续重刹零热衰 · 跑山倾角大幅解锁",
      items: [
        {
          tag: "三缸天籁",
          name: "钛合金蓝烧底置短尾段排气（带可拆消音塞）",
          desc: "保持 703R 标志性底置重心集中布局，大幅减重 4.2kg，高转释放媲美凯旋/奥古斯塔的撕裂哨音。",
          minPrice: 2400,
          maxPrice: 4800,
          weightDelta: -4.2,
          effect: "-4.2 kg",
        },
        {
          tag: "弯道姿态",
          name: "CNC 多段可调竞技升高脚踏（兼容原厂双向快排）",
          desc: "无缝对接 703R 原厂双向电子快排拉杆，提高脚踏离地间隙，山道深倾角压弯不再磨探针。",
          minPrice: 950,
          maxPrice: 1600,
          weightDelta: -0.5,
          effect: "倾角 +5°",
        },
        {
          tag: "制动质变",
          name: "Brembo RCS19 Corsa Corta 直推上泵 + 钢喉",
          desc: "搭配 703R 高配径向四活塞卡钳，提供三级刹车响应调节，入弯重刹指哪打哪。",
          minPrice: 1800,
          maxPrice: 2600,
          weightDelta: -0.2,
          effect: "制动质变",
        },
        {
          tag: "弯道抓地",
          name: "倍耐力恶魔 4 / 米其林 Power GP2 半热熔轮胎",
          desc: "前 120/70 后 180/55 标准跑山宽胎，升温极快，充分咬住地面承接 102 匹三缸出弯扭矩。",
          minPrice: 1900,
          maxPrice: 2800,
          weightDelta: -0.5,
          effect: "抓地 +35%",
        },
        {
          tag: "高转呼吸",
          name: "高流量可清洗竞技空滤 + NGK 铱铂金火花塞",
          desc: "优化 13:1 高压缩比三缸进气效率，中后段 7,000–11,200 rpm 转速攀升更凌厉。",
          minPrice: 450,
          maxPrice: 780,
          weightDelta: 0,
          effect: "油门跟手",
        },
        {
          tag: "视觉统合",
          name: "全车烈焰黑金铸造级定制拉花 + 隐形局部护膜",
          desc: "将金属双翼梁、钛排蓝嘴与拉法红油箱完美串联成完整厂车视觉体系。",
          minPrice: 680,
          maxPrice: 1200,
          weightDelta: 0,
          effect: "颜值封神",
        },
      ],
    },
    track: {
      gain: "整备质量挺进 181kg 级 · 弯道翻身快如闪电 · 收藏级满改展车",
      items: [
        {
          tag: "干碳覆盖件",
          name: "热压罐真干碳纤维套件（前泥瓦/侧翼/定风翼/后驼峰）",
          desc: "增加拉法红单座竞技后驼峰盖与全套干碳空气动力学组件，极致轻量化与立体光泽。",
          minPrice: 5500,
          maxPrice: 8500,
          weightDelta: -2.8,
          effect: "-2.8 kg",
        },
        {
          tag: "满血动力",
          name: "全段等长钛合金三出芭蕉排气 + 马力机特调 ECU",
          desc: "针对三缸 120° 点火间隔优化排气回压与空燃比曲线，平顺低速顿挫并解锁高转轮上马力。",
          minPrice: 6800,
          maxPrice: 11000,
          weightDelta: -5.2,
          effect: "-5.2 kg",
        },
        {
          tag: "簧下革命",
          name: "锻造铝合金/碳纤轻量化轮毂（黑金阳极氧化）",
          desc: "簧下一斤胜簧上十斤！显著降低陀螺效应，S 弯连续快速翻身响应脱胎换骨。",
          minPrice: 7500,
          maxPrice: 12000,
          weightDelta: -3.1,
          effect: "-3.1 kg",
        },
        {
          tag: "赛道底盘",
          name: "竞技全可调外置气瓶后避震 + 转向阻尼钛尺",
          desc: "抑制大油门出弯车头轻微摆动，配合马祖奇前叉精调阻尼，高速弯稳如轨道车。",
          minPrice: 4500,
          maxPrice: 8000,
          weightDelta: -0.4,
          effect: "贴地飞行",
        },
        {
          tag: "高效传动",
          name: "DID ERV7 520 赛道金链 + 7075 轻量化铝牙盘",
          desc: "降低三缸动力传递损耗，金色链条与银色鸥翼摇臂、红色尾壳细节相得益彰。",
          minPrice: 1100,
          maxPrice: 1800,
          weightDelta: -0.7,
          effect: "-0.7 kg",
        },
        {
          tag: "赛道细节",
          name: "干碳前刹车散热导风罩 + 竞技弓形护手 + 全车钛螺丝",
          desc: "强制引导冷风直吹双盘与径向卡钳，全车外露螺栓换装蓝紫烧色钛合金螺丝。",
          minPrice: 1200,
          maxPrice: 2400,
          weightDelta: -0.3,
          effect: "展车满配",
        },
      ],
    },
  };

  let currentTierKey = "street";
  let checkedSet = new Set([0, 1, 2, 3, 4, 5]);

  function updateTierSummary() {
    const data = MOD_TIERS[currentTierKey];
    if (!data) return;
    let minSum = 0;
    let maxSum = 0;
    let weightSum = 0;

    data.items.forEach((item, idx) => {
      if (checkedSet.has(idx)) {
        minSum += item.minPrice;
        maxSum += item.maxPrice;
        weightSum += item.weightDelta;
      }
    });

    document.getElementById("tier-selected-count").textContent =
      `已勾选 ${checkedSet.size} / ${data.items.length} 项改件 · 阶段综合收益`;
    document.getElementById("tier-gain").textContent = data.gain;
    document.getElementById("tier-budget").textContent =
      checkedSet.size === 0
        ? "¥0"
        : `¥${minSum.toLocaleString()} – ¥${maxSum.toLocaleString()}`;
    document.getElementById("tier-weight").textContent =
      `${weightSum < 0 ? weightSum.toFixed(1) : "0.0"} kg`;
  }

  function renderTier(key) {
    const data = MOD_TIERS[key];
    if (!data) return;
    currentTierKey = key;
    checkedSet = new Set(data.items.map((_, idx) => idx));

    const grid = document.getElementById("tier-grid");
    grid.innerHTML = data.items
      .map(
        (item, idx) => `
      <article class="mod-card is-checked" data-mod-idx="${idx}">
        <span class="mod-check">&#10003;</span>
        <div>
          <span class="mod-tag">${item.tag}</span>
          <h4>${item.name}</h4>
          <p>${item.desc}</p>
        </div>
        <div class="mod-footer">
          <strong>¥${item.minPrice.toLocaleString()} – ¥${item.maxPrice.toLocaleString()}</strong>
          <span>${item.effect}</span>
        </div>
      </article>`
      )
      .join("");

    grid.querySelectorAll(".mod-card").forEach((card) => {
      card.addEventListener("click", () => {
        const idx = Number(card.dataset.modIdx);
        if (checkedSet.has(idx)) {
          checkedSet.delete(idx);
          card.classList.remove("is-checked");
        } else {
          checkedSet.add(idx);
          card.classList.add("is-checked");
        }
        updateTierSummary();
      });
    });

    updateTierSummary();
  }

  document.querySelectorAll(".tier-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tier-btn").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      renderTier(btn.dataset.tier);
    });
  });

  // 一键复制自选改装清单
  const copyBtn = document.getElementById("copy-build-btn");
  if (copyBtn) {
    copyBtn.addEventListener("click", () => {
      const livery = LIVERIES[currentLiveryKey];
      const tier = MOD_TIERS[currentTierKey];
      const chosen = tier.items.filter((_, idx) => checkedSet.has(idx));
      const lines = [
        `【拉法红升仕 703R 专属改装清单】`,
        `贴纸版画：${livery.title}（${livery.cost}）`,
        `已选改件（${chosen.length} 项）：`,
        ...chosen.map((c, i) => `${i + 1}. ${c.name} | ¥${c.minPrice}-${c.maxPrice} (${c.effect})`),
        `预估改件预算：${document.getElementById("tier-budget").textContent}`,
        `预估整备减重：${document.getElementById("tier-weight").textContent}`,
      ];
      navigator.clipboard?.writeText(lines.join("\n"));
      const oldText = copyBtn.textContent;
      copyBtn.textContent = "清单已复制 ✓";
      setTimeout(() => {
        copyBtn.textContent = oldText;
      }, 2000);
    });
  }

  // 预约弹窗交互
  const modal = document.getElementById("booking-modal");
  const bookingForm = document.getElementById("booking-form");
  const bookingSuccess = document.getElementById("booking-success");

  document.querySelectorAll("[data-open-modal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      bookingForm.hidden = false;
      bookingSuccess.hidden = true;
      modal.classList.add("is-open");
      modal.setAttribute("aria-hidden", "false");
    });
  });

  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      modal.classList.remove("is-open");
      modal.setAttribute("aria-hidden", "true");
    });
  });

  modal.addEventListener("click", (e) => {
    if (e.target === modal) {
      modal.classList.remove("is-open");
      modal.setAttribute("aria-hidden", "true");
    }
  });

  bookingForm.addEventListener("submit", (e) => {
    e.preventDefault();
    bookingForm.hidden = true;
    bookingSuccess.hidden = false;
  });

  // 初始化改装数据
  renderLivery("black-gold");
  renderTier("street");

  // 启动预加载 -> 解锁滚动 -> 初始化 GSAP ScrollTrigger
  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();

  preloadAllFrames().then(() => {
    resizeCanvas();
    initScrollStory();
    document.body.classList.remove("is-loading");
    preloader.classList.add("is-done");
    ScrollTrigger.refresh();
  });
})();
