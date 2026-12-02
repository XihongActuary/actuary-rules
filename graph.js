// graph.js —— 制度知识关联图（动态星系版）
// 视觉：每簇＝一座「星系」，节点沿倾斜椭圆轨道差速自转（伪 3D 深度），
// 连线为随节点运动而伸缩摆动的贝塞尔曲线，星系盘缓慢呼吸，星尘环绕。
// 交互（参考 wealth-gk/atlas 手感）：拖拽旋转星系（精读定格态为平移）· 滚轮/捏合缩放
// （最高 6 倍，文字恒定、节点随缩放同步放大）· 悬停点亮（光环+关联边高亮）· 点击直达 · 双击复位 · 图例聚焦。
(function () {
  "use strict";
  var D = window.GRAPH_DATA;
  if (!D) return;
  var W = 1400, H = 1000;
  var TILT = 0.62, tTilt = 0.62; // 星系盘面透视压缩比（拖拽上下可调 0.35~0.9，缓动跟随）
  var REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function wrapName(name, max) {
    var s = String(name || "");
    max = max || 11;
    if (s.length <= max) return [s];
    var lines = [];
    for (var i = 0; i < s.length; i += max) lines.push(s.slice(i, i + max));
    if (lines.length > 2) lines = [s.slice(0, max), s.slice(max, max * 2) + "…"];
    return lines;
  }

  // ---------- 星系模型 ----------
  var colX = [150, 420, 700, 980, 1250], rowY = [290, 720];
  var centers0 = {};
  D.clusters.forEach(function (c, i) { centers0[c.id] = { x: colX[i % 5], y: rowY[Math.floor(i / 5)] }; });
  var clusterNodes = {};
  D.clusters.forEach(function (c) { clusterNodes[c.id] = []; });
  Object.keys(D.nodes).forEach(function (id) {
    var cid = (D.nodes[id].cluster in centers0) ? D.nodes[id].cluster : "other";
    clusterNodes[cid].push(id);
  });

  var galaxies = [];
  D.clusters.forEach(function (c, i) {
    var cx = colX[i % 5], cy = rowY[Math.floor(i / 5)];
    var n = (clusterNodes[c.id] || []).length;
    var R = (n <= 24 ? Math.min(150, Math.max(70, n * 7.5)) : 165) + 26;
    galaxies.push({
      c: c, cx: cx, cy: cy, R: R, n: n,
      spin: (i % 2 ? 1 : -1) * (0.055 + 0.02 * (i % 3)), // 星系自转角速度（方向交替）
      phase: i * 1.73
    });
  });

  // 节点轨道参数：单圈 / 双圈，差速自转（内圈快），深度由 sin(角) 推出（近大远小）
  var nodes = {};
  galaxies.forEach(function (g) {
    var ids = clusterNodes[g.c.id] || [], n = ids.length;
    ids.forEach(function (id, k) {
      var ring, a0, denom;
      if (n <= 24) {
        ring = Math.min(150, Math.max(70, n * 7.5));
        a0 = (k / n) * Math.PI * 2 - Math.PI / 2;
      } else {
        var half = Math.ceil(n / 2), isInner = k < half;
        ring = isInner ? 78 : 165;
        denom = isInner ? half : n - half;
        a0 = ((isInner ? k : k - half) / denom) * Math.PI * 2 - Math.PI / 2;
      }
      var nd = D.nodes[id];
      var c = g.c;
      nodes[id] = {
        id: id, g: g, ring: ring, a0: a0,
        ws: g.spin * (0.8 + 0.45 * (1 - ring / (g.R - 26))), // 差速：内圈更快
        r0: nd.core ? 7 : 5,
        core: !!nd.core, dead: nd.status === "废止",
        fill: nd.status === "废止" ? "#b9b4a8" : c.color,
        stroke: c.color,
        lines: wrapName(nd.name, nd.core ? 11 : 8),
        labelColor: nd.core ? c.color : "#8a8578",
        bobA: 1.6 + (k % 5) * 0.5, bobP: (k * 2.399) % (Math.PI * 2)
      };
    });
  });

  // ---------- 静态 SVG 骨架 ----------
  var defs = ['<marker id="garrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M2 1L8 5L2 9" fill="none" stroke="#b53d2e" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></marker>'];
  galaxies.forEach(function (g) {
    defs.push('<radialGradient id="ggrad-' + g.c.id + '"><stop offset="0%" stop-color="' + g.c.color + '" stop-opacity="0.16"/><stop offset="55%" stop-color="' + g.c.color + '" stop-opacity="0.07"/><stop offset="100%" stop-color="' + g.c.color + '" stop-opacity="0"/></radialGradient>');
  });

  var bg = [];
  galaxies.forEach(function (g) {
    var rr = g.R + 34;
    // 星系盘：透视椭圆 + 虚线轨道环 + 标题
    bg.push('<ellipse cx="' + g.cx + '" cy="' + g.cy + '" rx="' + rr + '" ry="' + (rr * TILT).toFixed(1) + '" fill="url(#ggrad-' + g.c.id + ')"/>');
    bg.push('<ellipse cx="' + g.cx + '" cy="' + g.cy + '" rx="' + (g.R - 6) + '" ry="' + ((g.R - 6) * TILT).toFixed(1) + '" fill="none" stroke="' + g.c.color + '" stroke-width="0.5" stroke-dasharray="3 4" opacity="0.35" vector-effect="non-scaling-stroke"/>');
    bg.push('<text class="g-stext" data-fs="14" data-gap="0" data-ay="' + (g.cy - (g.R + 26) * TILT - 14).toFixed(1) + '" data-li="0" data-title="1" x="' + g.cx + '" y="' + (g.cy - (g.R + 26) * TILT - 14).toFixed(1) + '" text-anchor="middle" font-size="14" font-weight="500" fill="' + g.c.color + '">' + esc(g.c.name) + "（" + g.n + "）</text>");
  });

  // 星尘（快转速小颗粒）
  var dust = [];
  galaxies.forEach(function (g) {
    for (var i = 0; i < 8; i++) {
      dust.push({
        g: g, ring: g.R * (0.35 + 0.55 * ((i * 0.37) % 1)),
        a: (i * 2.399 + g.phase) % (Math.PI * 2),
        w: g.spin * (1.8 + (i % 3) * 0.5),
        r: 0.8 + (i % 3) * 0.45, op: 0.28 + (i % 4) * 0.07
      });
    }
  });

  // 替代边（动态贝塞尔）
  var edgeDefs = [];
  D.edges.forEach(function (ed) {
    if (nodes[ed.from] && nodes[ed.to]) edgeDefs.push({ a: nodes[ed.from], b: nodes[ed.to], p: edgeDefs.length * 1.31 });
  });

  document.getElementById("graph").innerHTML =
    "<defs>" + defs.join("") + "</defs>" +
    '<g id="g-bg">' + bg.join("") + "</g>" +
    '<g id="g-dust">' + dust.map(function () { return '<circle r="1" fill="#8a8578" opacity="0.3"/>'; }).join("") + "</g>" +
    '<g id="g-edges">' + edgeDefs.map(function () { return '<path class="g-edge" fill="none" vector-effect="non-scaling-stroke" marker-end="url(#garrow)"/>'; }).join("") + "</g>" +
    '<g id="g-nodes">' + Object.keys(nodes).map(function (id) {
      var nd = nodes[id];
      var title = esc(nd.id && D.nodes[id].name || "") + (D.nodes[id].docno ? "（" + esc(D.nodes[id].docno) + "）" : "") + (nd.dead ? " · 已废止" : "");
      var h = '<g class="g-node" data-cluster="' + nd.g.c.id + '" data-id="' + id + '">' +
        "<title>" + title + "</title>" +
        '<circle r="' + nd.r0 + '" fill="' + nd.fill + '" stroke="' + nd.stroke + '" stroke-width="' + (nd.core ? 1.2 : 0.8) + '" vector-effect="non-scaling-stroke"/>';
      nd.lines.forEach(function (line, li) {
        h += '<text class="g-stext nlabel" data-fs="11" data-gap="13" data-li="' + li + '" text-anchor="middle" font-size="11" fill="' + nd.labelColor + '">' + esc(line) + "</text>";
      });
      return h + "</g>";
    }).join("") + "</g>";

  // ---------- 元素引用 ----------
  function kids(layerId, tag) {
    var arr = [];
    Array.prototype.forEach.call(document.getElementById(layerId).children, function (el) { arr.push(el); });
    return arr;
  }
  var dustEls = kids("g-dust", "circle");
  var edgeEls = kids("g-edges", "path");
  var nodeEls = []; // {g, circle, labels:[{el,li}]}
  Array.prototype.forEach.call(document.getElementById("g-nodes").children, function (gEl, idx) {
    var id = Object.keys(nodes)[idx];
    var labels = [];
    Array.prototype.forEach.call(gEl.querySelectorAll("text"), function (t, li) {
      labels.push({ el: t, li: li });
    });
    nodeEls.push({ id: id, nd: nodes[id], g: gEl, circle: gEl.querySelector("circle"), labels: labels });
  });

  // ---------- 缩放与平移（保留：滚轮最高 6 倍、鼠标中心、文字恒定） ----------
  var svgEl = document.getElementById("graph");
  var groot = document.getElementById("groot") || (function () {
    var gg = document.createElementNS("http://www.w3.org/2000/svg", "g");
    gg.id = "groot";
    // 包裹除 defs 外所有图层（必须先用 slice 做静态快照：childNodes 是 live 集合，
    // 边遍历边 appendChild 会跳过一半图层，导致 g-dust/g-nodes 从未被缩放矩阵作用）
    var defsEl = svgEl.querySelector("defs");
    Array.prototype.slice.call(svgEl.childNodes).forEach(function (ch) {
      if (ch !== defsEl && ch.nodeType === 1) gg.appendChild(ch);
    });
    svgEl.appendChild(gg);
    return gg;
  })();

  // 星系盘/轨道环/标题的元素引用（拖拽调倾角时逐帧同步，避免轨道与节点脱节）
  var bgDisks = [], bgOrbits = [], bgTitles = [];
  Array.prototype.forEach.call(document.querySelectorAll("#g-bg ellipse"), function (el, i) {
    var g = galaxies[Math.floor(i / 2)];
    var rec = { el: el, rx: (i % 2 ? g.R - 6 : g.R + 34), cy: g.cy, R: g.R };
    (i % 2 ? bgOrbits : bgDisks).push(rec);
  });
  Array.prototype.forEach.call(document.querySelectorAll("#g-bg text"), function (el) {
    bgTitles.push({ el: el, cy: galaxies[bgTitles.length].cy, R: galaxies[bgTitles.length].R });
  });
  function updateTilt() {
    bgDisks.forEach(function (r) { r.el.setAttribute("ry", (r.rx * TILT).toFixed(1)); });
    bgOrbits.forEach(function (r) { r.el.setAttribute("ry", (r.rx * TILT).toFixed(1)); });
    bgTitles.forEach(function (r) { r.el.setAttribute("y", (r.cy - (r.R + 26) * TILT - 14).toFixed(1)); });
  }
  // 悬停光圈（琥珀环，单元素复用）
  var halo = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  halo.setAttribute("id", "g-halo");
  halo.setAttribute("fill", "none");
  halo.setAttribute("stroke", "#bb8a1f");
  halo.setAttribute("stroke-width", "1.6");
  halo.setAttribute("vector-effect", "non-scaling-stroke");
  halo.setAttribute("pointer-events", "none");
  halo.setAttribute("opacity", "0");
  groot.appendChild(halo);
  var k = 1, tx = 0, ty = 0, sc = 1;
  var gA = 0;                        // 拖拽旋转的整体相位偏移（叠加在各星系差速自转之上）
  var hoverO = null, lastVB = null;  // 悬停命中节点 / 最近指针位置（viewBox 坐标）
  // 缓动跟随（参考 wealth-gk/atlas 的 target+lerp 手感）：滚轮/捏合/聚焦只写目标值，逐帧插值
  var tK = 1, tTx = 0, tTy = 0;
  var K_MIN = 1, K_MAX = 6;
  var FREEZE_K = 1.4;           // 放大到此倍数后：暂停自转、名称常亮、节点/文字恒定大小（便于精读）
  var animT = 12.7, lastNow = null, dirty = true, pendingNav = null;
  var textEls = [];
  Array.prototype.forEach.call(document.querySelectorAll("#graph text.g-stext"), function (t) {
    textEls.push({ el: t, fs: +t.getAttribute("data-fs"), gap: +t.getAttribute("data-gap"), li: +t.getAttribute("data-li"), title: !!t.getAttribute("data-title"), ay: +(t.getAttribute("data-ay") || 0) });
  });
  // 屏幕坐标 → viewBox 坐标（用 SVG 自身矩阵，适配任意显示尺寸/浏览器缩放/留白）
  function toViewBox(clientX, clientY) {
    var m = svgEl.getScreenCTM && svgEl.getScreenCTM();
    if (m && svgEl.createSVGPoint) {
      var p = svgEl.createSVGPoint();
      p.x = clientX; p.y = clientY;
      var q = p.matrixTransform(m.inverse());
      return { x: q.x, y: q.y, sx: m.a || 1, sy: m.d || 1 };
    }
    var r = svgEl.getBoundingClientRect();
    return { x: (clientX - r.left) / r.width * 1400, y: (clientY - r.top) / r.height * 1000, sx: r.width / 1400, sy: r.height / 1000 };
  }
  function applyT() { groot.setAttribute("transform", "translate(" + tx + "," + ty + ") scale(" + k + ")"); }
  function setTextScale() {
    textEls.forEach(function (m) {
      m.el.setAttribute("font-size", (m.fs * sc).toFixed(2));
      if (m.title) m.el.setAttribute("y", (m.ay + m.li * m.gap * sc).toFixed(1));
    });
    // 箭头标记同步反向抵消，避免放大后箭头变成大三角
    var mk = document.getElementById("garrow");
    if (mk) {
      mk.setAttribute("markerWidth", (6 * sc).toFixed(2));
      mk.setAttribute("markerHeight", (6 * sc).toFixed(2));
      var mp = mk.querySelector("path");
      if (mp) mp.setAttribute("stroke-width", (1.5 * sc).toFixed(2));
    }
    var z = document.getElementById("g-zoom");
    if (z) z.textContent = "缩放 " + k.toFixed(1) + "×" + (k >= FREEZE_K ? "（已定格自转·名称常亮）" : "");
    dirty = true; // 让渲染循环用新的 sc 重画一帧（含定格状态）
  }
  // ---------- 缩放与平移（滚轮/双指捏合/拖拽，atlas 式缓动手感） ----------
  function clampT() {
    tTx = Math.min(0, Math.max(-(tK - 1) * 1400, tTx));
    tTy = Math.min(0, Math.max(-(tK - 1) * 1000, tTy));
    tx = Math.min(0, Math.max(-(k - 1) * 1400, tx));
    ty = Math.min(0, Math.max(-(k - 1) * 1000, ty));
  }
  function snapT() { k = tK; tx = tTx; ty = tTy; sc = 1 / k; applyT(); setTextScale(); }
  // 以视口点 (cx,cy) 为锚缩放 factor 倍 —— 只写目标值，缓动循环负责平滑过渡
  function zoomAt(cx, cy, factor) {
    var nk = Math.min(K_MAX, Math.max(K_MIN, tK * factor));
    if (nk === tK) return;
    var vb = toViewBox(cx, cy);
    tTx = vb.x - (vb.x - tTx) * (nk / tK);
    tTy = vb.y - (vb.y - tTy) * (nk / tK);
    tK = nk;
    if (tK === 1) { tTx = 0; tTy = 0; }
    clampT();
    if (REDUCED) snapT();   // 减弱动效偏好：直接落位不缓动
  }
  svgEl.addEventListener("wheel", function (ev) {
    ev.preventDefault();
    zoomAt(ev.clientX, ev.clientY, ev.deltaY < 0 ? 1.15 : 1 / 1.15);
  }, { passive: false });

  // Pointer Events：鼠标与触摸统一；双指捏合缩放、单指/鼠标拖拽平移（1:1 跟手）
  var pointers = {}, pinch = null, dragging = false, lx = 0, ly = 0, moved = 0, downId = null;
  svgEl.style.touchAction = "none";
  svgEl.classList.add("grabbable");
  svgEl.addEventListener("pointerdown", function (ev) {
    try { svgEl.setPointerCapture(ev.pointerId); } catch (eCap) {}   // 某些指针状态捕获会失败，不应中断拖拽登记
    pointers[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
    var n = Object.keys(pointers).length;
    if (n === 1) {
      dragging = true; moved = 0; lx = ev.clientX; ly = ev.clientY; svgEl.classList.add("dragging");
      var dn = ev.target.closest ? ev.target.closest(".g-node") : null;
      downId = dn ? dn.getAttribute("data-id") : null;   // 触屏轻点：即使无悬停态也能直达
    }
    if (n === 2) {
      var ids = Object.keys(pointers);
      var a = pointers[ids[0]], b = pointers[ids[1]];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1 };
      dragging = false; svgEl.classList.remove("dragging");
      downId = null;
    }
  });
  svgEl.addEventListener("pointermove", function (ev) {
    // 悬停命中需要无按键的 pointermove：先记录指针位置（拖拽/捏合中不命中）
    if (!dragging && !pinch) lastVB = toViewBox(ev.clientX, ev.clientY);
    if (!pointers[ev.pointerId]) { dirty = true; return; }  // 无按键悬停：必须置脏，定格态才会重算命中
    pointers[ev.pointerId].x = ev.clientX; pointers[ev.pointerId].y = ev.clientY;
    if (pinch && Object.keys(pointers).length >= 2) {
      var ids = Object.keys(pointers);
      var a = pointers[ids[0]], b = pointers[ids[1]];
      var d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, d / pinch.d);   // 锚点＝两指中点
      pinch.d = d;
      return;
    }
    if (dragging) {
      var dx = ev.clientX - lx, dy = ev.clientY - ly;
      moved += Math.abs(dx) + Math.abs(dy);
      lx = ev.clientX; ly = ev.clientY;
      if (k >= FREEZE_K) {
        // 精读模式（已定格）：拖拽＝平移，1:1 跟手
        var vbNow = toViewBox(ev.clientX, ev.clientY);
        tx += dx / vbNow.sx;
        ty += dy / vbNow.sy;
        tTx = tx; tTy = ty;
        clampT();
        applyT();
      } else {
        // 全景／缩放中：拖拽＝旋转星系（参考 atlas：横向转相位、纵向调倾角）
        gA += dx * 0.005;
        tTilt = Math.max(0.35, Math.min(0.9, tTilt + dy * 0.004));
        dirty = true;
      }
    } else {
      dirty = true; // 定格静止画面也要在下一帧重算悬停命中
    }
  });
  svgEl.addEventListener("pointerleave", function () {
    lastVB = null;
    if (hoverO) { hoverO = null; svgEl.style.cursor = ""; }
    dirty = true;
  });
  function endPointer(ev) {
    delete pointers[ev.pointerId];
    if (Object.keys(pointers).length < 2) pinch = null;
    if (Object.keys(pointers).length === 0) { dragging = false; svgEl.classList.remove("dragging"); }
    else { var p = pointers[Object.keys(pointers)[0]]; dragging = true; lx = p.x; ly = p.y; }
  }
  svgEl.addEventListener("pointerup", endPointer);
  svgEl.addEventListener("pointercancel", endPointer);
  // 节点跳转延迟 260ms：双击复位时第一次点击不会误跳详情页
  svgEl.addEventListener("click", function (ev) {
    if (moved > 6) return;                        // 拖拽后不误跳
    var gEl = ev.target.closest ? ev.target.closest(".g-node") : null;
    var id = gEl ? gEl.getAttribute("data-id") : (hoverO ? hoverO.id : downId);
    downId = null;
    if (!id) return;
    if (pendingNav) clearTimeout(pendingNav);   // 双击的第二次点击先清掉第一次的定时器
    pendingNav = setTimeout(function () { window.location.href = "detail.html?id=" + id; }, 260);
  });
  svgEl.addEventListener("dblclick", function () {
    if (pendingNav) { clearTimeout(pendingNav); pendingNav = null; }
    tK = 1; tTx = 0; tTy = 0; tTilt = 0.62;     // 复位也走缓动，平滑回全景与默认倾角
    if (REDUCED) snapT();
  });
  svgEl.addEventListener("click", function (ev) {
    if (moved > 6) { ev.stopPropagation(); ev.preventDefault(); }
  }, true);

  // ---------- 动态渲染循环 ----------
  var TWO_PI = Math.PI * 2;
  var LABELS_ALL = false; // false＝星系模式（名称随深度淡入淡出）；true＝名称常亮便于精读
  function frame(t) {
    var breathe = {};
    galaxies.forEach(function (g) { breathe[g.c.id] = 1 + 0.02 * Math.sin(t * 0.35 + g.phase); });
    // 节点位置（先算位置，供边使用）
    nodeEls.forEach(function (o) {
      var nd = o.nd;
      var a = nd.a0 + nd.ws * t + gA;
      var ring = nd.ring * breathe[nd.g.c.id];
      var depth = (Math.sin(a) + 1) / 2;             // 0＝远端 1＝近端
      var scale = 0.7 + 0.55 * depth;
      nd.x = nd.g.cx + ring * Math.cos(a);
      nd.y = nd.g.cy + ring * TILT * Math.sin(a) + nd.bobA * Math.sin(t * 0.9 + nd.bobP);
      nd.scale = scale; nd.depth = depth;
    });
    // 悬停命中：viewBox → groot 变换前坐标（减平移、除缩放），取最近节点（节点半径 + 约 9 屏幕像素容差）
    if (lastVB && !dragging) {
      var hx = (lastVB.x - tx) / k, hy = (lastVB.y - ty) / k;
      var best = null, bestD = Infinity;
      nodeEls.forEach(function (o) {
        var nd = o.nd; if (nd.x == null) return;
        var ddx = hx - nd.x, ddy = hy - nd.y;
        var R = nd.r0 * nd.scale + 9 / ((lastVB.sx || 1) * k);
        var d2 = ddx * ddx + ddy * ddy;
        if (d2 < R * R && d2 < bestD) { best = o; bestD = d2; }
      });
      if (best !== hoverO) { hoverO = best; svgEl.style.cursor = hoverO ? "pointer" : ""; }
    } else if (dragging && hoverO) { hoverO = null; svgEl.style.cursor = ""; }
    // 连线：端点随节点运动，控制点垂直摆动 → 伸缩摆动的贝塞尔；悬停时关联边点亮、其余减淡
    edgeEls.forEach(function (el, i) {
      var e = edgeDefs[i], a = e.a, b = e.b;
      var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      var dx = b.x - a.x, dy = b.y - a.y;
      var len = Math.sqrt(dx * dx + dy * dy) || 1;
      var sway = Math.sin(t * 0.6 + e.p) * 9;
      var cx = mx - (dy / len) * sway, cy = my + (dx / len) * sway;
      el.setAttribute("d", "M" + a.x.toFixed(1) + " " + a.y.toFixed(1) + " Q" + cx.toFixed(1) + " " + cy.toFixed(1) + " " + b.x.toFixed(1) + " " + b.y.toFixed(1));
      var hotE = hoverO && (e.a === hoverO.nd || e.b === hoverO.nd);
      el.setAttribute("stroke", hotE ? "#b53d2e" : "#c9755f");
      el.setAttribute("stroke-width", hotE ? "2" : "1");
      el.setAttribute("opacity", hoverO ? (hotE ? "1" : "0.15") : "0.8");
    });
    // 节点 + 名称：文字恒定屏显；节点半径随缩放同步放大；悬停点亮（放大 1.45 倍 + 朱砂描边 + 名称提亮）
    nodeEls.forEach(function (o) {
      var nd = o.nd;
      var frozen = k >= FREEZE_K;                 // 放大精读：所有节点常亮、定格
      var hot = o === hoverO;
      var r = nd.r0 * nd.scale * (hot ? 1.45 : 1); // 节点随缩放同步放大（不再反向抵消）
      o.circle.setAttribute("cx", nd.x.toFixed(1));
      o.circle.setAttribute("cy", nd.y.toFixed(1));
      o.circle.setAttribute("r", r.toFixed(2));
      o.circle.setAttribute("opacity", (hot || frozen ? 1 : 0.3 + 0.7 * nd.depth).toFixed(2));
      o.circle.setAttribute("stroke", hot ? "#b53d2e" : nd.stroke);
      o.circle.setAttribute("stroke-width", hot ? "2.2" : (nd.core ? "1.2" : "0.8"));
      var off = r + 10 * sc;                      // 名称与节点边缘保持约 10 屏幕像素
      // 名称随深度淡入淡出：星系背面隐去、正面亮起；放大精读/悬停时自动常亮
      var vis = (LABELS_ALL || frozen || hot) ? 1 : Math.max(0, (nd.depth - 0.28) / 0.72);
      o.labels.forEach(function (L) {
        L.el.setAttribute("x", nd.x.toFixed(1));
        L.el.setAttribute("y", (nd.y + off + L.li * 13 * sc).toFixed(1));
        L.el.setAttribute("opacity", (vis * (nd.core ? 0.95 : 0.78)).toFixed(2));
        L.el.setAttribute("fill", hot ? "#b53d2e" : nd.labelColor);
      });
    });
    // 悬停光圈（琥珀环，套在命中节点外）
    if (hoverO) {
      var hn = hoverO.nd;
      halo.setAttribute("cx", hn.x.toFixed(1));
      halo.setAttribute("cy", hn.y.toFixed(1));
      halo.setAttribute("r", (hn.r0 * hn.scale * 1.45 + 6 * sc).toFixed(2));
      halo.setAttribute("opacity", "0.9");
    } else halo.setAttribute("opacity", "0");
    // 星尘
    dustEls.forEach(function (el, i) {
      var d = dust[i];
      var a = d.a + d.w * t + gA;
      var ring = d.ring * breathe[d.g.c.id];
      var depth = (Math.sin(a) + 1) / 2;
      el.setAttribute("cx", (d.g.cx + ring * Math.cos(a)).toFixed(1));
      el.setAttribute("cy", (d.g.cy + ring * TILT * Math.sin(a)).toFixed(1));
      el.setAttribute("r", (d.r * (0.7 + 0.5 * depth)).toFixed(2));
      el.setAttribute("opacity", (d.op * (0.5 + 0.5 * depth)).toFixed(2));
    });
  }
  if (REDUCED) {
    frame(animT); // 静态一帧（减弱动效偏好）；缩放时 setTextScale 会置 dirty 再重画
  }
  (function loop(now) {
    if (lastNow === null) lastNow = now;
    var dt = Math.min(0.05, (now - lastNow) / 1000); lastNow = now;
    // 缓动跟随（atlas 手感）：滚轮缩放/双击复位/图例聚焦均平滑过渡，不再跳变
    if (Math.abs(tK - k) > 0.0005 || Math.abs(tTx - tx) > 0.05 || Math.abs(tTy - ty) > 0.05) {
      var f = REDUCED ? 1 : Math.min(1, 0.18 * dt * 60);
      k += (tK - k) * f;
      tx += (tTx - tx) * f;
      ty += (tTy - ty) * f;
      if (Math.abs(tK - k) <= 0.0005) k = tK;
      if (Math.abs(tTx - tx) <= 0.05) tx = tTx;
      if (Math.abs(tTy - ty) <= 0.05) ty = tTy;
      sc = 1 / k;
      applyT(); setTextScale();
    }
    // 倾角缓动（拖拽纵向调俯视角）：同步更新星系盘/轨道/标题，避免轨道与节点脱节
    if (Math.abs(tTilt - TILT) > 0.0008) {
      TILT += (tTilt - TILT) * (REDUCED ? 1 : Math.min(1, 0.14 * dt * 60));
      updateTilt();
      dirty = true;
    }
    // 放大后定格自转（便于精读）；减弱动效偏好下也只画静态帧
    if (!REDUCED && k < FREEZE_K && !document.hidden) { animT += dt; dirty = true; }
    if (dirty) { frame(animT); dirty = false; }
    requestAnimationFrame(loop);
  })(0);

  // ---------- 图例（保留：点击聚焦某簇） ----------
  var lg = document.getElementById("legend");
  lg.innerHTML = D.clusters.map(function (c) {
    return '<span class="lg-item" data-c="' + c.id + '"><span class="lg-dot" style="background:' + c.color + '"></span>' + esc(c.name) + "</span>";
  }).join("") + '<span class="lg-item" data-c="__edge" style="border-style:dashed"><span class="lg-dot" style="background:transparent;border:1.5px solid #b53d2e;border-radius:0"></span>红线＝替代（旧→新）</span>' +
    '<span class="lg-item" id="lg-labels" title="切换名称显示：星系模式（近亮远淡）/ 全部常亮（精读）">◐ 名称常亮：关</span>' +
    '<span id="g-zoom" style="font-size:12px;color:var(--red);margin-left:6px">缩放 1.0×</span>' +
    '<span style="font-size:12px;color:#8a8578;margin-left:10px">拖动旋转 · 滚轮/双指缩放（最高 6 倍，文字恒定、节点同步放大）· 悬停点亮 · 点击直达 · 放大自动定格并常亮名称（此时拖拽为平移）· 双击复位</span>';
  var labelsBtn = document.getElementById("lg-labels");
  labelsBtn.addEventListener("click", function () {
    LABELS_ALL = !LABELS_ALL;
    labelsBtn.textContent = LABELS_ALL ? "◑ 名称常亮：开" : "◐ 名称常亮：关";
    labelsBtn.classList.toggle("active", LABELS_ALL);
    dirty = true;
  });
  Array.prototype.forEach.call(lg.querySelectorAll(".lg-item[data-c]"), function (el) {
    el.addEventListener("click", function () {
      var c = el.getAttribute("data-c");
      var nodesG = document.querySelectorAll(".g-node");
      if (el.classList.contains("active")) {
        el.classList.remove("active");
        nodesG.forEach(function (g) { g.style.opacity = "1"; });
        // 取消聚焦：缓动滑回全景
        tK = 1; tTx = 0; tTy = 0;
        if (REDUCED) snapT();
        return;
      }
      lg.querySelectorAll(".lg-item").forEach(function (x) { x.classList.remove("active"); });
      el.classList.add("active");
      nodesG.forEach(function (g) {
        g.style.opacity = (g.getAttribute("data-cluster") === c) ? "1" : "0.12";
      });
      // 聚焦某主题：把该星系精确平移到视野中心并放大 2 倍（避免滚轮放大落进空白区）
      // 注意：聚焦定位不做 ≤0 钳制 —— 左侧/上行星系需要正向平移才能居中
      var p = centers0[c];
      if (p && c !== "__edge") {
        tK = 2;
        tTx = 700 - tK * p.x; tTy = 500 - tK * p.y;   // 缓动滑行到目标
        if (REDUCED) snapT();
      }
    });
  });
})();
