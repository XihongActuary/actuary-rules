// graph.js —— 制度知识关联图渲染（纯前端 SVG，数据来自 graph-data.js）
(function () {
  "use strict";
  var D = window.GRAPH_DATA;
  if (!D) return;
  var W = 1400, H = 1000;

  // 簇中心（5 列 × 2 行）
  var colX = [150, 420, 700, 980, 1250], rowY = [290, 720];
  var centers = {}, clusterById = {};
  D.clusters.forEach(function (c, i) {
    centers[c.id] = { x: colX[i % 5], y: rowY[Math.floor(i / 5)] };
    clusterById[c.id] = c;
  });

  // 节点归属簇
  var clusterNodes = {};
  D.clusters.forEach(function (c) { clusterNodes[c.id] = []; });
  Object.keys(D.nodes).forEach(function (id) {
    var cid = (D.nodes[id].cluster in centers) ? D.nodes[id].cluster : "other";
    clusterNodes[cid].push(id);
  });

  // 布局：节点多时用双圈，避免挤成一团
  var pos = {};
  D.clusters.forEach(function (c) {
    var ids = clusterNodes[c.id] || [], cx = centers[c.id].x, cy = centers[c.id].y;
    var n = ids.length;
    if (n <= 24) {
      var r = Math.min(150, Math.max(70, n * 7.5));
      ids.forEach(function (id, k) {
        var a = (k / n) * Math.PI * 2 - Math.PI / 2;
        pos[id] = { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
      });
    } else {
      var half = Math.ceil(n / 2);
      ids.forEach(function (id, k) {
        var isInner = k < half;
        var rr = isInner ? 78 : 165;
        var kk = isInner ? k : k - half;
        var denom = isInner ? half : n - half;
        var a = (kk / denom) * Math.PI * 2 - Math.PI / 2;
        pos[id] = { x: cx + rr * Math.cos(a), y: cy + rr * Math.sin(a) };
      });
    }
  });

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

  var svg = [];
  svg.push('<defs><marker id="garrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M2 1L8 5L2 9" fill="none" stroke="#b53d2e" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></marker></defs>');

  // 簇背景圈 + 标题
  D.clusters.forEach(function (c) {
    var cx = centers[c.id].x, cy = centers[c.id].y;
    var ids = clusterNodes[c.id] || [];
    var n = ids.length;
    var r = (n <= 24 ? Math.min(150, Math.max(70, n * 7.5)) : 165) + 26;
    svg.push('<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + c.color + '" opacity="0.05" stroke="' + c.color + '" stroke-width="0.5" stroke-dasharray="3 3"/>');
    svg.push('<text class="g-stext" data-fs="14" data-gap="0" data-ay="' + (cy - r - 10).toFixed(1) + '" data-li="0" x="' + cx + '" y="' + (cy - r - 10) + '" text-anchor="middle" font-size="14" font-weight="500" fill="' + c.color + '">' + esc(c.name) + "（" + n + "）</text>");
  });

  // 替代边
  D.edges.forEach(function (ed) {
    var a = pos[ed.from], b = pos[ed.to];
    if (!a || !b) return;
    svg.push('<line class="g-edge" x1="' + a.x.toFixed(1) + '" y1="' + a.y.toFixed(1) + '" x2="' + b.x.toFixed(1) + '" y2="' + b.y.toFixed(1) + '" marker-end="url(#garrow)"/>');
  });

  // 节点
  Object.keys(pos).forEach(function (id) {
    var n = D.nodes[id], p = pos[id];
    var c = clusterById[n.cluster] || { color: "#888780" };
    var r = n.core ? 7 : 5;
    var fill = n.status === "废止" ? "#b9b4a8" : c.color;
    var title = esc(n.name) + (n.docno ? "（" + esc(n.docno) + "）" : "") + (n.status === "废止" ? " · 已废止" : "");
    svg.push('<g class="g-node" data-cluster="' + n.cluster + '" onclick="window.location.href=\'detail.html?id=' + id + '\'">' +
      '<title>' + title + "</title>" +
      '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="' + r + '" fill="' + fill + '" stroke="' + c.color + '" stroke-width="' + (n.core ? 1.2 : 0.8) + '"/>');
    // 名称：核心制度完整显示（两行），非核心显示短名（一行）
    // data-* 记录锚点与行距，缩放时反向抵消，保证文字大小恒定
    var lines = wrapName(n.name, n.core ? 11 : 8);
    var ay = p.y + r + 12;
    var labelColor = n.core ? c.color : "#8a8578";
    lines.forEach(function (line, li) {
      svg.push('<text class="g-stext" data-fs="11" data-gap="13" data-ay="' + ay.toFixed(1) + '" data-li="' + li + '" x="' + p.x.toFixed(1) + '" y="' + (ay + li * 13).toFixed(1) + '" text-anchor="middle" font-size="11" fill="' + labelColor + '">' + esc(line) + "</text>");
    });
    svg.push("</g>");
  });

  document.getElementById("graph").innerHTML = '<g id="groot">' + svg.join("") + "</g>";

  // ---------- 缩放与平移（滚轮缩放最高 6 倍、以鼠标为中心；文字大小恒定） ----------
  var svgEl = document.getElementById("graph");
  var k = 1, tx = 0, ty = 0, dragging = false, lx = 0, ly = 0, moved = 0;
  var textEls = null;
  function applyT() {
    document.getElementById("groot").setAttribute("transform", "translate(" + tx + "," + ty + ") scale(" + k + ")");
  }
  // 文字反向缩放：字号 ÷ k，两行行距 ÷ k，屏幕上字号恒定不随图放大
  function setTextScale() {
    if (!textEls) {
      textEls = [];
      Array.prototype.forEach.call(document.querySelectorAll("#graph text.g-stext"), function (t) {
        textEls.push({ el: t, fs: +t.getAttribute("data-fs"), gap: +t.getAttribute("data-gap"),
                       ay: +t.getAttribute("data-ay"), li: +t.getAttribute("data-li") });
      });
    }
    var sc = 1 / k;
    textEls.forEach(function (m) {
      m.el.setAttribute("font-size", (m.fs * sc).toFixed(2));
      m.el.setAttribute("y", (m.ay + m.li * m.gap * sc).toFixed(1));
    });
  }
  svgEl.addEventListener("wheel", function (ev) {
    ev.preventDefault();
    var delta = ev.deltaY < 0 ? 1.15 : 1 / 1.15;
    var nk = Math.min(6, Math.max(1, k * delta));
    if (nk === k) return;
    var rect = svgEl.getBoundingClientRect();
    var mx = (ev.clientX - rect.left) / rect.width * 1400;
    var my = (ev.clientY - rect.top) / rect.height * 1000;
    tx = mx - (mx - tx) * (nk / k);
    ty = my - (my - ty) * (nk / k);
    k = nk;
    if (k === 1) { tx = 0; ty = 0; }
    applyT();
    setTextScale();
  }, { passive: false });
  svgEl.addEventListener("mousedown", function (ev) { dragging = true; lx = ev.clientX; ly = ev.clientY; moved = 0; });
  window.addEventListener("mousemove", function (ev) {
    if (!dragging || k === 1) return;
    var rect = svgEl.getBoundingClientRect();
    tx += (ev.clientX - lx) * 1400 / rect.width;
    ty += (ev.clientY - ly) * 1000 / rect.height;
    moved += Math.abs(ev.clientX - lx) + Math.abs(ev.clientY - ly);
    lx = ev.clientX; ly = ev.clientY;
    applyT();
  });
  window.addEventListener("mouseup", function () { dragging = false; });
  svgEl.addEventListener("dblclick", function () { k = 1; tx = 0; ty = 0; applyT(); setTextScale(); });
  // 拖拽后抑制节点跳转（capture 阶段先于节点 onclick）
  svgEl.addEventListener("click", function (ev) {
    if (moved > 6) { ev.stopPropagation(); ev.preventDefault(); }
  }, true);

  // 图例
  var lg = document.getElementById("legend");
  lg.innerHTML = D.clusters.map(function (c) {
    return '<span class="lg-item" data-c="' + c.id + '"><span class="lg-dot" style="background:' + c.color + '"></span>' + esc(c.name) + "</span>";
  }).join("") + '<span class="lg-item" data-c="__edge" style="border-style:dashed"><span class="lg-dot" style="background:transparent;border:1.5px solid #b53d2e;border-radius:0"></span>红线＝替代（旧→新）</span>' +
    '<span style="font-size:12px;color:#8a8578;margin-left:10px">滚轮缩放（最高 6 倍，文字大小恒定）· 拖拽平移 · 双击复位</span>';

  // 图例筛选：点击聚焦某簇
  Array.prototype.forEach.call(lg.querySelectorAll(".lg-item[data-c]"), function (el) {
    el.addEventListener("click", function () {
      var c = el.getAttribute("data-c");
      var nodes = document.querySelectorAll(".g-node");
      if (el.classList.contains("active")) {
        el.classList.remove("active");
        nodes.forEach(function (g) { g.style.opacity = "1"; });
        return;
      }
      lg.querySelectorAll(".lg-item").forEach(function (x) { x.classList.remove("active"); });
      el.classList.add("active");
      nodes.forEach(function (g) {
        g.style.opacity = (g.getAttribute("data-cluster") === c) ? "1" : "0.12";
      });
    });
  });
})();
