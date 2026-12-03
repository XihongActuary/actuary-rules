/* 保险精算制度库 前端逻辑：检索（bigram+IDF）/ 分类 / 详情 / 专题汇总 / AI 问答 */
(function () {
  var DATA = window.INDEX_DATA || { entries: [] };
  var ES = DATA.entries.filter(function (e) { return e.track === "public" || true; }); // 本地含 internal，线上版由部署脚本剔除
  var CATS = [];
  ES.forEach(function (e) { if (CATS.indexOf(e.cat1) < 0) CATS.push(e.cat1); });
  var state = { view: "home", cat: "", q: "", status: "" };

  // ---------- bigram + IDF 检索 ----------
  var bigrams = {};
  ES.forEach(function (e, i) {
    var s = (e.name + " " + (e.docno || "") + " " + e.cat1 + " " + (e.cat2 || "") + " " + (e.note || "")).toLowerCase();
    for (var j = 0; j < s.length - 1; j++) {
      var bg = s.slice(j, j + 2).replace(/\s+/g, " ");
      if (bg.trim().length < 2) continue;
      (bigrams[bg] = bigrams[bg] || {})[i] = 1;
    }
  });
  function search(q) {
    q = q.toLowerCase().trim();
    if (!q) return null;
    var scores = {}, qgrams = {};
    for (var j = 0; j < q.length - 1; j++) {
      var bg = q.slice(j, j + 2).replace(/\s+/g, " ");
      if (bg.trim().length < 2) continue;
      qgrams[bg] = (qgrams[bg] || 0) + 1;
    }
    var N = ES.length;
    Object.keys(qgrams).forEach(function (bg) {
      var postings = bigrams[bg];
      if (!postings) return;
      var idf = Math.log(1 + N / Object.keys(postings).length);
      for (var idx in postings) scores[idx] = (scores[idx] || 0) + idf * qgrams[bg];
    });
    return Object.keys(scores).map(Number).sort(function (a, b) { return scores[b] - scores[a]; });
  }

  // ---------- 渲染 ----------
  var $ = function (id) { return document.getElementById(id); };
  function chip(e) {
    var cls = e.status === "现行" ? "ok" : (e.status === "废止" ? "dead" : "warn");
    var h = '<span class="chip ' + cls + '">' + e.status + "</span>";
    h += '<span class="chip">' + e.cat1 + (e.cat2 ? " · " + e.cat2 : "") + "</span>";
    if (e.track === "internal") h += '<span class="chip dark">内部</span>';
    return h;
  }
  // 简介丰富化：首段（定位句）+ 各分节「标题 + 首个要点句」。
  // 兼容两种备注格式：分段式（\n\n 分节）与行内编号式（"1. 标题：内容；" 连排）；
  // 末尾固定样板（执行提示/相关制度等）自动剔除，跳过「版本信息」等元数据噪音节。
  function extractIntro(note) {
    var STOP = /^(上述|执行提示|相关制度：|数据口径|该提示|各分节)/;
    function cut(p) {
      var i = p.search(/(上述|执行提示|相关制度：|数据口径)/);
      return i > 0 ? p.slice(0, i) : p;
    }
    var paras = String(note).split(/\n\s*\n/).map(function (p) { return p.replace(/\s+/g, ""); }).filter(Boolean);
    var chunks = []; // [label, clause]
    var lead = "";
    if (paras.length > 1) {
      lead = cut(paras[0]);
      for (var i = 1; i < paras.length; i++) {
        var p = cut(paras[i]);
        if (!p || STOP.test(p)) continue;
        var mm = p.match(/^((?:[一二三四五六七八九十]{1,3}、[^。：]{0,24}[。：]|（[一二三四五六七八九十]{1,3}）|\d{1,2}[\.、][^。：]{0,22}[。：]))/);
        var label = "", body = p;
        if (mm) { label = mm[1].replace(/[。：]$/, ""); body = p.slice(mm[1].length); }
        var clause = (body.split(/[；。]/)[0] || "").replace(/^[，,]/, "");
        if (clause) chunks.push([label, clause]);
      }
    } else {
      var p0 = cut(paras[0] || "");
      var re = /[一二三四五六七八九十]{1,3}、|\d{1,2}[\.、]/g;
      var ms = [], m2;
      while ((m2 = re.exec(p0)) !== null) {
        if (m2.index === 0) continue;
        var after = p0.slice(m2.index + m2[0].length, m2.index + m2[0].length + 28);
        if (/[。：]/.test(after)) ms.push(m2.index);
      }
      if (ms.length) {
        lead = p0.slice(0, ms[0]);
        for (var j = 0; j < ms.length; j++) {
          var seg = p0.slice(ms[j], j + 1 < ms.length ? ms[j + 1] : p0.length);
          var hm = seg.match(/^(.{1,26}?)[。：]/);
          var lb = hm ? hm[1] : "";
          var cl = (hm ? seg.slice(hm[1].length + 1) : seg).split(/[；。]/)[0] || "";
          if (cl) chunks.push([lb, cl]);
        }
      } else {
        lead = p0;
      }
    }
    chunks = chunks.filter(function (c) {
      return !/版本信息|元数据标注/.test(c[0] + c[1]);
    });
    lead = lead.replace(/[。；]$/, "");
    if (lead.length > 150) lead = lead.slice(0, 150) + "……";
    var h = esc(lead), total = lead.length, used = 0;
    for (var s2 = 0; s2 < chunks.length && total < 340; s2++) {
      var lb = chunks[s2][0], cl = chunks[s2][1];
      if (total + cl.length + lb.length > 420) break;
      h += "；<b>" + esc(lb) + "</b>" + esc(cl);
      total += cl.length + lb.length;
      used++;
    }
    if (total >= 340 || (chunks.length > used)) h += "……";
    return h;
  }
  function rowHTML(e) {
    var intro = "";
    if (e.note) {
      intro = '<div class="row-intro"><button class="ri-toggle" type="button">简介 <span class="ri-caret">▸</span></button>' +
        '<div class="ri-body">' + extractIntro(e.note) + "</div></div>";
    }
    return '<div class="row" data-id="' + e.id + '"><div class="t">' + esc(e.name) +
      '</div><div class="meta">' + chip(e) +
      (e.docno ? "｜" + esc(e.docno) : "") +
      (e.date ? "｜" + e.date : "") +
      (e.replaced_by ? "｜已由 " + esc(e.replaced_by) + " 替代" : "") +
      "</div>" + intro + "</div>";
  }
  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

  function renderList(arr, label) {
    var list = $("list"), topics = $("topics"), tabs = $("tabs"), stats = $("stats"), qa = $("qaview");
    topics.style.display = "none"; qa.style.display = "none"; list.style.display = "";
    tabs.style.display = state.view === "cat" ? "flex" : "none";
    var mg = $("minigraph"); if (mg) mg.style.display = state.view === "home" ? "" : "none";
    var tb = $("toolbox"); if (tb) tb.style.display = state.view === "home" ? "" : "none";
    $("resultline").textContent = label;
    if (state.view === "home") {
      var cur = ES.filter(function (e) { return e.status === "现行"; }).length;
      var dead = ES.filter(function (e) { return e.status === "废止"; }).length;
      var files = ES.reduce(function (s, e) { return s + (e.download ? 1 : 0); }, 0);
      var offs = ES.reduce(function (s, e) { return s + (e.official_url ? 1 : 0); }, 0);
      var vps = Object.keys(window.VIEWPOINTS || {}).length;
      stats.style.display = "flex";
      stats.innerHTML =
        '<div class="stat"><div class="num">' + ES.length + '</div><div class="lab">制度条目</div></div>' +
        '<div class="stat r"><div class="num">' + dead + '</div><div class="lab">已废止（留档）</div></div>' +
        '<div class="stat"><div class="num">' + files + '</div><div class="lab">可下载原文</div></div>' +
        '<div class="stat"><div class="num">' + offs + '</div><div class="lab">官方直链</div></div>' +
        '<div class="stat a"><div class="num">' + vps + '</div><div class="lab">已标注核心要点</div></div>';
    } else { stats.style.display = "none"; }
    list.innerHTML = arr.map(rowHTML).join("") || '<div style="padding:30px;color:#8a8578">没有匹配的制度</div>';
    Array.prototype.forEach.call(list.querySelectorAll(".row"), function (r) {
      r.onclick = function () { openDetail(r.getAttribute("data-id")); };
    });
  }

  function renderCats() {
    var html = "";
    CATS.forEach(function (c) {
      var n = ES.filter(function (e) { return e.cat1 === c; }).length;
      html += '<a href="#" data-cat="' + esc(c) + '">' + esc(c) + "（" + n + "）</a>";
    });
    $("catnav").innerHTML = html;
    Array.prototype.forEach.call($("catnav").querySelectorAll("a"), function (a) {
      a.onclick = function (ev) { ev.preventDefault(); setView("cat", a.getAttribute("data-cat")); };
    });
  }

  function setView(view, cat) {
    state.view = view; state.cat = cat || ""; state.q = ""; $("q").value = "";
    $("smartview").style.display = "none";
    Array.prototype.forEach.call(document.querySelectorAll(".nav a"), function (a) {
      a.classList.toggle("on", a.getAttribute("data-view") === view);
    });
    if (view === "home") {
      renderList(ES.filter(function (e) { return e.status === "现行"; }).sort(byDate), "现行制度 · 按发布日期倒序");
    } else if (view === "cat") {
      renderTabs();
      var arr = ES.filter(function (e) { return !state.cat || e.cat1 === state.cat; }).sort(byDate);
      renderList(arr, (state.cat || "全部分类") + " · 共 " + arr.length + " 条");
    } else if (view === "topics") {
      var mg1 = $("minigraph"); if (mg1) mg1.style.display = "none";
      $("introbar").style.display = "none"; // 简介行只存在于 #list（总览/分类），非列表视图隐藏工具条，避免遗留的「收起全部简介」点击无反应
      renderTopics();
    } else if (view === "qa") {
      $("list").style.display = "none"; $("stats").style.display = "none"; $("tabs").style.display = "none";
      $("introbar").style.display = "none";
      var mg2 = $("minigraph"); if (mg2) mg2.style.display = "none";
      $("topics").style.display = "none"; $("resultline").textContent = "";
      $("qaview").style.display = "";
      $("keystate").textContent = localStorage.getItem("zhidu-qa-key") ? "✓ 已配置" : "未配置 Key 时问答不可用";
      // 阅读口令门：未解锁则隐藏问答区并插入口令面板
      if (window.RGate) window.RGate.lockQaView();
    } else if (view === "smart") {
      $("list").style.display = "none"; $("stats").style.display = "none"; $("tabs").style.display = "none";
      $("introbar").style.display = "none";
      var mg3 = $("minigraph"); if (mg3) mg3.style.display = "none";
      $("topics").style.display = "none"; $("qaview").style.display = "none"; $("resultline").textContent = "";
      $("smartview").style.display = "";
      renderTopicMenu();
    }
    document.querySelector(".side").classList.remove("open");
  }

  function byDate(a, b) { return (b.date || "").localeCompare(a.date || ""); }

  function renderTabs() {
    var html = '<span class="tab' + (!state.cat ? " on" : "") + '" data-c="">全部</span>';
    CATS.forEach(function (c) {
      html += '<span class="tab' + (state.cat === c ? " on" : "") + '" data-c="' + esc(c) + '">' + esc(c) + "</span>";
    });
    $("tabs").innerHTML = html;
    Array.prototype.forEach.call($("tabs").querySelectorAll(".tab"), function (t) {
      t.onclick = function () { setView("cat", t.getAttribute("data-c")); };
    });
  }

  function renderTopics() {
    $("list").style.display = "none"; $("stats").style.display = "none"; $("tabs").style.display = "none";
    $("qaview").style.display = "none"; $("resultline").textContent = "专题汇总 · 按分类聚合现行制度，点击条目看详情";
    var html = "";
    CATS.forEach(function (c) {
      var cur = ES.filter(function (e) { return e.cat1 === c && e.status === "现行"; }).sort(byDate);
      if (!cur.length) return;
      html += '<div class="topic"><h3>' + esc(c) + " · 现行 " + cur.length + " 条</h3><ul>" +
        cur.slice(0, 12).map(function (e) {
          return '<li data-id="' + e.id + '">' + esc(e.name) +
            (e.docno ? " <span style=\"color:#8a8578\">(" + esc(e.docno) + ")</span>" : "") + "</li>";
        }).join("") + "</ul>" +
        (cur.length > 12 ? '<div style="margin-top:8px"><a href="#" class="morecat" data-c="' + esc(c) + '">查看全部 ' + cur.length + " 条 →</a></div>" : "") +
        "</div>";
    });
    $("topics").innerHTML = html; $("topics").style.display = "";
    Array.prototype.forEach.call($("topics").querySelectorAll("li"), function (li) {
      li.onclick = function () { openDetail(li.getAttribute("data-id")); };
    });
    Array.prototype.forEach.call($("topics").querySelectorAll(".morecat"), function (a) {
      a.onclick = function (ev) { ev.preventDefault(); setView("cat", a.getAttribute("data-c")); };
    });
  }

  // ---------- 详情 ----------
  // 文号归一化（与 build.py norm_docno 口径一致），用于备注内自动关联引用
  function normDocno(s) {
    return String(s || "").replace(/[（(〔\[]/g, "[").replace(/[）)〕\]]/g, "]").replace(/\s+/g, "");
  }
  var DOCNO_MAP = {};
  ES.forEach(function (e) {
    if (e.docno) DOCNO_MAP[normDocno(e.docno)] = e;
  });
  function linkifyNote(txt) {
    var s = esc(txt);
    // 标准文号：机关字〔2024〕18号 / 各类令 2025年第7号 → 命中库内条目则变为可点击引用
    // 捕获组可能吃进前导汉字（如「以金办便函…」），逐位截断尝试查表
    function tryLink(m) {
      for (var i = 0; i < m.length; i++) {
        var t = DOCNO_MAP[normDocno(m.slice(i))];
        if (t) return m.slice(0, i) + '<span class="doclink" data-id="' + t.id + '">' + m.slice(i) + "</span>";
      }
      return m;
    }
    s = s.replace(/([一-龥A-Za-z]{2,14}[〔\[]\d{4}[〕\]]\d{1,4}号)/g, tryLink);
    s = s.replace(/([一-龥]{2,14}令\d{4}年第\d+号)/g, tryLink);
    // [文字](网址) 语法 → 文字可点击链接（不显示裸网址）
    // 先换成占位符再还原：防止裸 URL 规则把生成的 href 属性里的网址二次包裹
    var stash = [];
    s = s.replace(/\[([^\[\]]+)\]\((https?:\/\/[^)\s]+)\)/g, function (m, text, url) {
      stash.push('<a class="extlink" href="' + url + '" target="_blank" rel="noopener">' + text + "</a>");
      return "\x01MD" + (stash.length - 1) + "\x01";
    });
    // 任意 http(s) 外链 → 可点击 <a>（延伸阅读区的定价实验室等外部页面）
    s = s.replace(/https?:\/\/[^\s"'<>。，；！？、（）「」『』【〕]+/g, function (m) {
      return '<a class="extlink" href="' + m + '" target="_blank" rel="noopener">' + m + "</a>";
    });
    s = s.replace(/\x01MD(\d+)\x01/g, function (m, i) { return stash[+i]; });
    return s;
  }
  function openDetail(id) {
    // 独立详情页（新标签打开）：detail.html?id=xxx，支持替代警示卡/详细导读/打包下载
    window.open("detail.html?id=" + id, "_blank");
  }
  window.closeDetail = function () { $("mask").style.display = "none"; $("detail").style.display = "none"; };
  // 备注导读内的文号引用：点击直接打开对应制度详情
  $("detail").addEventListener("click", function (ev) {
    var el = ev.target && ev.target.closest ? ev.target.closest(".doclink") : null;
    if (el && el.getAttribute("data-id")) { closeDetail(); openDetail(el.getAttribute("data-id")); }
  });

  // ---------- 跨库知识库网络 ----------
  function kbnetHTML() {
    if (!window.KBNET) return "";
    return '<div class="kbnet">' + KBNET.map(function (k) {
      return '<div class="kbnet-row"><span class="xkb" data-url="' + k.url + '" title="点击后需输入阅读口令打开">' + esc(k.name) + "</span>" +
        '<span class="kbnet-desc">' + esc(k.desc) + "</span></div>";
    }).join("") +
      '<div class="kbnet-row" style="margin-top:8px"><span style="font-size:12.5px;color:#8a8578">以下为西红精算知识库系列：仅显示库名，点击打开需阅读口令（一套口令通行全网络 · 星球 <a href="https://t.zsxq.com/Bs0tQ" target="_blank" rel="noopener">t.zsxq.com/Bs0tQ</a> 置顶帖或公众号回复「口令」获取）</span></div>' +
      '<div class="kbnet-row" style="margin-top:6px"><span style="font-size:12.5px;color:#8a8578">还要更多？监管机构、行业协会、SOA 等国际精算组织、IFRS/IAIS 准则、咨询与再保险研究等 28 个外部权威信息源，见 <a href="resources.html" style="color:var(--red)">拓展资源导航 ↗</a></span></div></div>';
  }
  function bindXkb(root) {
    if (!root) return;
    Array.prototype.forEach.call(root.querySelectorAll(".xkb"), function (a) {
      a.addEventListener("click", function (ev) {
        ev.preventDefault();
        var url = a.getAttribute("data-url");
        if (!window.RGate || !window.RGate.requireUnlock) { window.open(url, "_blank"); return; }
        window.RGate.requireUnlock("跨库知识库", function () { window.open(url, "_blank"); });
      });
    });
  }

  // ---------- 检索交互 ----------
  // 年份识别：查询词含 4 位年份（如「制度检索2026」）时按发布年份过滤，年份不再参与文本匹配
  function parseYear(q) {
    var m = q.match(/(19[89]\d|20[0-3]\d)/);
    var year = m ? m[1] : "";
    var tq = q.replace(/(19[89]\d|20[0-3]\d)年?/g, "").replace(/\s+/g, "");
    return { year: year, text: tq };
  }
  $("q").addEventListener("input", function () {
    var q = this.value.trim();
    $("statussel").value = ""; state.view = "search";
    if (!q) { setView("home"); return; }
    var py = parseYear(q);
    var idx;
    if (py.text) {
      idx = search(py.text) || [];
    } else {
      idx = ES.map(function (_, i) { return i; });   // 纯年份查询：不过滤文本
    }
    var arr = idx.map(function (i) { return ES[i]; });
    if (py.year) {
      arr = arr.filter(function (e) { return (e.date || "").indexOf(py.year) === 0; });
    }
    var sel = $("statussel").value;
    $("stats").style.display = "none"; $("tabs").style.display = "none"; $("topics").style.display = "none";
    $("qaview").style.display = "none"; $("smartview").style.display = "none"; $("list").style.display = "";
    var cur = arr.filter(function (e) { return e.status !== "废止"; }).length;
    var dead = arr.length - cur;
    $("resultline").textContent = (py.year ? "按发布年份 " + py.year + " 过滤" : "检索「" + q + "」") +
      " · 命中 " + arr.length + " 条（现行 " + cur + " ／ 废止 " + dead + "，按相关度排序）";
    // 智能导读：命中预置专题时置顶提示，一键直达知识卡
    var tp = matchTopic(q);
    var banner = tp
      ? '<div class="search-banner">💡 「' + esc(q) + '」命中预置知识包 <a href="#" class="sb-link" data-t="' + esc(tp.title) + '"><b>' + esc(tp.title) + '</b></a>　—　点击查看监管要点、数值表格与新旧替代说明</div>'
      : "";
    $("list").innerHTML = banner + (arr.map(rowHTML).join("") || "");
    if (!arr.length) {
      $("list").innerHTML = banner + '<div style="padding:20px 0;color:#8a8578">没有匹配的制度。也可以到「智能查询」用 AI 精读全文语料作答，或延伸阅读西红精算知识库网络：</div>' + kbnetHTML();
    }
    var sb = $("list").querySelector(".sb-link");
    if (sb) sb.onclick = function (ev) {
      ev.preventDefault();
      var t = TOPICS.filter(function (x) { return x.title === sb.getAttribute("data-t"); })[0];
      document.querySelector('[data-view=smart]').onclick(); 
      $("smart-q").value = t.title;
      renderKnowledgeCard(t, "预置知识包 · " + (t.generated || "") + " · 精读 " + (t.related_ids || []).length + " 篇制度原文");
    };
    bindXkb($("list"));
    Array.prototype.forEach.call($("list").querySelectorAll(".row"), function (r) {
      r.onclick = function () { openDetail(r.getAttribute("data-id")); };
    });
  });
  $("statussel").addEventListener("change", function () {
    var s = this.value;
    var base = state.q ? (search(state.q) || []).map(function (i) { return ES[i]; }) : ES;
    var arr = s ? base.filter(function (e) { return e.status === s; }) : base;
    $("list").style.display = ""; $("qaview").style.display = "none"; $("topics").style.display = "none";
    $("resultline").textContent = (s ? "状态「" + s + "」" : "全部状态") + " · " + arr.length + " 条";
    $("list").innerHTML = arr.sort(byDate).map(rowHTML).join("");
    Array.prototype.forEach.call($("list").querySelectorAll(".row"), function (r) {
      r.onclick = function () { openDetail(r.getAttribute("data-id")); };
    });
  });
  Array.prototype.forEach.call(document.querySelectorAll(".nav a[data-view]"), function (a) {
    a.onclick = function (ev) { ev.preventDefault(); setView(a.getAttribute("data-view")); };
  });

  // ---------- AI 问答 ----------
  function saveKey() { localStorage.setItem("zhidu-qa-key", $("qa-key").value.trim()); $("keystate").textContent = "✓ 已保存"; }
  window.saveKey = saveKey;
  // 连接自诊断：向当前端点发一次最小请求，把失败原因说清楚
  window.testConn = async function () {
    var ep = $("qa-endpoint").value.split("|");
    var key = ($("qa-key").value || localStorage.getItem("zhidu-qa-key") || "").trim();
    var st = $("keystate");
    if (!key) { st.textContent = "✗ 请先填入 API Key"; return; }
    st.textContent = "测试中…（" + ep[0] + "）";
    var t0 = Date.now();
    try {
      var resp = await fetch(ep[0], {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + key },
        body: JSON.stringify({ model: ep[1], messages: [{ role: "user", content: "hi" }], max_tokens: 1 })
      });
      var ms = Date.now() - t0;
      if (resp.ok) { st.textContent = "✓ 连接正常（" + ms + "ms，" + ep[1] + "），可直接提问"; return; }
      var txt = "";
      try { var d = await resp.json(); txt = (d.error && d.error.message) || JSON.stringify(d).slice(0, 120); } catch (e3) { txt = "HTTP " + resp.status; }
      st.textContent = "✗ 端点返回 " + resp.status + "：" + txt + (resp.status === 401 ? "（Key 无效或未授权）" : resp.status === 402 ? "（账户余额不足）" : "");
    } catch (err) {
      var why = err.message === "Failed to fetch"
        ? "浏览器层请求未发出——常见原因：①当前页面在预览面板/沙箱里打开，其 CSP 白名单禁止访问外部 API（最常见！请改为双击本地文件 index.html 直开，file:// 无此限制）；②浏览器插件（广告拦截/隐私保护）拦了 api 域名，换无痕窗口试；③系统代理/VPN 改了出口，关掉再试；④用了 http:// Ollama 端点但本地没启动"
        : err.message;
      st.textContent = "✗ " + err.name + ": " + why;
    }
  };
  // AI 问答检索：bigram + IDF + 标题加权（标题命中×3）
  var QA_DF = {};
  (function () {
    QA_KB.forEach(function (k) {
      var s = ((k.title || "") + (k.content || "")).toLowerCase().replace(/\s/g, "");
      var seen = {};
      for (var j = 0; j < s.length - 1; j++) {
        var bg = s.slice(j, j + 2);
        if (!bg.trim() || seen[bg]) continue;
        seen[bg] = 1;
        QA_DF[bg] = (QA_DF[bg] || 0) + 1;
      }
    });
  })();
  function kbScore(q) {
    q = q.toLowerCase().replace(/\s/g, "");
    var qgrams = [];
    for (var j = 0; j < q.length - 1; j++) { var bg = q.slice(j, j + 2); if (bg.trim()) qgrams.push(bg); }
    if (!qgrams.length) return [];
    var N = QA_KB.length;
    return QA_KB.map(function (k) {
      var title = (k.title || "").toLowerCase().replace(/\s/g, "");
      var body = (k.content || "").toLowerCase().replace(/\s/g, "");
      var s = 0;
      qgrams.forEach(function (bg) {
        var inT = title.indexOf(bg) >= 0;
        var inB = body.indexOf(bg) >= 0;
        if (!inT && !inB) return;
        var idf = Math.log(1 + N / (QA_DF[bg] || 1));
        if (inT) s += idf * 3;
        if (inB) s += idf;
      });
      return { k: k, s: s / Math.sqrt(qgrams.length) };
    }).filter(function (x) { return x.s > 0.1; })
      .sort(function (a, b) { return b.s - a.s; })
      .slice(0, 6)
      .map(function (x) { x.k._s = x.s; return x.k; });  // 保留分数供多源统一排序
  }
  // 语料懒加载：核心要点（371 条，viewpoints.js）与制度全文（182 条，fulltext.js）
  var vpLoaded = false;
  function loadViewpoints(cb) {
    if (vpLoaded || window.VIEWPOINTS) { vpLoaded = true; cb(window.VIEWPOINTS || {}); return; }
    var s = document.createElement("script");
    s.src = "viewpoints.js?v=20261204a";
    s.onload = function () { vpLoaded = true; cb(window.VIEWPOINTS || {}); };
    s.onerror = function () { vpLoaded = true; cb({}); };
    document.head.appendChild(s);
  }
  function vpText(vp) {
    if (!vp) return "";
    return Object.keys(vp).filter(function (cat) {
      return cat.charAt(0) !== "_" && vp[cat] && typeof vp[cat].map === "function";
    }).map(function (cat) {
      return "【" + cat + "】" + vp[cat].map(function (it) { return it.t + "：" + it.v; }).join("；");
    }).join("\n");
  }
  // 相关性窗口摘录：按问题词定位全文中最相关的段落（而非只取开头 4000 字）
  function bestWindow(txt, q, len) {
    txt = (txt || "").replace(/\r/g, "");
    if (txt.length <= len) return txt;
    q = (q || "").toLowerCase().replace(/\s/g, "");
    var grams = [];
    for (var j = 0; j < q.length - 1; j++) { var bg = q.slice(j, j + 2); if (bg.trim() && grams.indexOf(bg) < 0) grams.push(bg); }
    if (!grams.length) return txt.slice(0, len);
    var low = txt.toLowerCase(), step = 300, best = 0, bestPos = 0;
    for (var pos = 0; pos + len <= txt.length; pos += step) {
      var win = low.substr(pos, len), c = 0;
      for (var i = 0; i < grams.length; i++) {
        var idx = win.indexOf(grams[i]);
        while (idx >= 0) { c++; idx = win.indexOf(grams[i], idx + 1); }
      }
      if (c > best) { best = c; bestPos = pos; }
    }
    if (best === 0) return txt.slice(0, len);
    var start = Math.max(0, bestPos - 120);
    return "…" + txt.slice(start, start + len) + "…";
  }
  // 统一 AI 调用：非 2xx 显式报错（401/402/429）、120 秒超时熔断
  function callAI(ep, key, payload, onDone, onFail) {
    var ctrl = (typeof AbortController === "function") ? new AbortController() : null;
    var aborted = false;
    if (ctrl) setTimeout(function () { aborted = true; ctrl.abort(); }, 120000);
    fetch(ep[0], {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + key },
      body: JSON.stringify(payload),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      if (!r.ok) {
        return r.json().catch(function () { return {}; }).then(function (d) {
          var m = (d && d.error && d.error.message) || ("HTTP " + r.status);
          throw new Error("端点返回 " + r.status + "：" + m +
            (r.status === 401 ? "（Key 无效或未授权，请检查 Key）" : "") +
            (r.status === 402 ? "（DeepSeek 账户余额不足）" : "") +
            (r.status === 429 ? "（请求过频或服务限流，请稍后重试）" : ""));
        });
      }
      return r.json();
    }).then(onDone).catch(function (err) {
      var hint;
      if (aborted) hint = "等待超时（120 秒）——DeepSeek 服务拥堵或本地网络异常，请稍后重试，或点「测试连接」排查";
      else if (err.message === "Failed to fetch") hint = "浏览器层请求未发出——多为插件拦截/代理/网络问题，点「测试连接」定位，或换无痕窗口试";
      else hint = err.message;
      onFail(hint);
    });
  }
  // 问答与智能查询共用的 JSON 输出契约
  var QA_SYSTEM = "你是保险精算监管制度专家。输出严格 JSON（不要代码块）：{\"answer\":\"直接回答，150字内\",\"sections\":[{\"h\":\"板块标题\",\"items\":[\"要点（每条40字内）\"],\"table\":{\"cols\":[],\"rows\":[[]]}}],\"obsolete\":\"废止与替代情况说明，无则空串\",\"related_ids\":[\"制度id\"]}。多源检索与来源标注：语料未覆盖的部分明确说明「语料未涉及」，不得编造文号；废止文件单独说明；适合表格的用表格（table 可省略）。每条要点末尾标注来源：取自制度语料括注文号；取自「知识库既有解读」括注（知识包）；取自「往期问答参考」括注（往期问答）。多源冲突处理优先级：现行制度语料 > 知识库既有解读 > 往期问答（往期问答可能基于旧数据，仅作口径参考）；冲突时以高优先级为准，并在答案或 obsolete 中简述差异。为加快返回：sections 最多 3 个，每个板块 items 最多 5 条，表格 rows 最多 8 行，不要输出冗余寒暄与重复内容。";
  async function ask() {
    var q = $("qa-q").value.trim();
    if (!q) return;
    // 门禁：AI 问答需阅读口令解锁（检索/下载不受影响）
    if (window.RGate && !window.RGate.unlocked()) {
      $("qalog").innerHTML += '<div class="qa-item a">AI 问答需输入阅读口令解锁（知识星球置顶帖或公众号后台回复「口令」获取）。检索与原文下载不受影响。</div>';
      return;
    }
    var key = localStorage.getItem("zhidu-qa-key");
    var log = $("qalog");
    log.innerHTML += '<div class="qa-item q">' + esc(q) + "</div>";
    $("qa-q").value = "";
    if (!key) { log.innerHTML += '<div class="qa-item a">尚未配置 API Key。请在上方选择模型端点并填入 Key（仅存本机）。配置后 AI 会精读命中制度的要点、摘要与原文摘录后作答；未配置时请使用左侧检索。</div>'; return; }
    var slot = document.createElement("div");
    slot.className = "qa-item a";
    slot.textContent = "检索制度语料中…";
    log.appendChild(slot);
    log.scrollTop = log.scrollHeight;
    // 语料并行加载 + 计时反馈
    var t0 = Date.now();
    var timer = setInterval(function () {
      var s = Math.round((Date.now() - t0) / 1000);
      slot.textContent = "语料准备中…（已 " + s + " 秒）";
    }, 1000);
    var VP = null, FT = null, done = 0;
    function runAI() {
      clearInterval(timer);
      // —— 检索与语料组装（在 runAI 内同步完成，避免任何时序竞态）——
      var hits = kbScore(q);
      var byId = {};
      hits.forEach(function (k) { byId[k.id] = k; });
      // 文号直查：问题含完整文号时从元数据直接补入
      var dn = q.replace(/[〔〕\[\]（）()\s]/g, "");
      if (dn.length >= 6) {
        ES.forEach(function (e) {
          if (!byId[e.id] && e.docno && dn.indexOf(e.docno.replace(/[〔〕\[\]（）()]/g, "")) >= 0) {
            byId[e.id] = { id: e.id, title: e.name, content: e.note || "" };
          }
        });
      }
      // 全文命中的条目补入上下文（摘要检索漏掉的）
      ftTopK(q, FT, 4).forEach(function (id) {
        if (!byId[id] && SMART_BYID[id]) {
          byId[id] = { id: id, title: SMART_BYID[id].name, content: SMART_BYID[id].note || "" };
        }
      });
      var refs = Object.keys(byId).map(function (id) { return byId[id]; });
      // 多源统一相关度排序：kbScore 分数（_s）降序，无分数来源（文号直查/全文补入）排后
      refs.sort(function (a, b) { return (b._s || 0) - (a._s || 0); });
      var ctx = refs.length ? refs.map(function (k) {
        var e = SMART_BYID[k.id] || {};
        var parts = ["【" + k.id + "】《" + k.title + "》文号：" + (e.docno || "无") + "；状态：" + (e.status || "") + "；分类：" + (e.cat1 || "")];
        var vp = vpText(VP[k.id]);
        if (vp) parts.push("核心要点：" + vp);
        if (k.content) parts.push("摘要要点：" + k.content);
        if (FT[k.id]) parts.push("原文摘录：" + bestWindow(FT[k.id], q, 3000));
        return parts.join("\n");
      }).join("\n\n====\n\n") : "（未命中明确条目）";
      // 源二：知识库既有解读（预置知识包）
      var tps = topTopics(q, 2);
      var kbCtx = tps.length ? tps.map(topicDigest).join("\n\n") : "";
      // 源三：往期问答（本机历史）
      var pqa = topPastQA(q, 2);
      var pqaCtx = pqa.length ? pqa.map(pastQADigest).join("\n\n") : "";
      // —— 调用 AI ——
      var q0 = Date.now();
      var timer2 = setInterval(function () {
        var s = Math.round((Date.now() - q0) / 1000);
        slot.textContent = "AI 精读 " + refs.length + " 条制度语料中…（已 " + s + " 秒）";
      }, 1000);
      slot.textContent = "AI 精读 " + refs.length + " 条制度语料中…";
      log.scrollTop = log.scrollHeight;
      var ep = $("qa-endpoint").value.split("|");
      var userMsg = "制度语料：\n" + ctx +
        (kbCtx ? "\n\n知识库既有解读：\n" + kbCtx : "") +
        (pqaCtx ? "\n\n往期问答参考（本机历史）：\n" + pqaCtx : "") +
        "\n\n用户问题：" + q;
      callAI(ep, key, {
        model: ep[1],
        messages: [
          { role: "system", content: QA_SYSTEM },
          { role: "user", content: userMsg }
        ],
        temperature: 0.2, max_tokens: 8000
      }, function (data) {
        clearInterval(timer2);
        var txt = data.choices && data.choices[0].message.content || "";
        var card = null;
        try { card = JSON.parse(txt.slice(txt.indexOf("{"), txt.lastIndexOf("}") + 1)); } catch (e2) { card = null; }
        slot.innerHTML = "";
        if (card && card.answer) {
          slot.classList.add("has-card");
          savePastQA(q, card);
          var srcParts = ["核心要点+摘要+原文摘录"];
          if (tps.length) srcParts.push("知识包解读 " + tps.length + " 个");
          if (pqa.length) srcParts.push("往期问答 " + pqa.length + " 条");
          renderKnowledgeCard(card, "AI 精读 " + refs.length + " 条制度（" + srcParts.join(" + ") + " · " + ep[1] + "）", slot);
        } else {
          slot.textContent = txt.slice(0, 1200) || "空回复，请重试";
        }
        log.scrollTop = log.scrollHeight;
      }, function (hint) {
        clearInterval(timer2);
        slot.textContent = "调用失败：" + hint;
        log.scrollTop = log.scrollHeight;
      });
    }
    function loaded() { if (++done === 2) setTimeout(runAI, 0); }
    loadViewpoints(function (v) { VP = v || {}; loaded(); });
    loadFulltext(function (f) { FT = f || {}; loaded(); });
  }
  window.ask = ask;
  $("qa-q").addEventListener("keydown", function (ev) { if (ev.key === "Enter") ask(); });
  if (localStorage.getItem("zhidu-qa-key")) $("qa-key").value = localStorage.getItem("zhidu-qa-key");
  // 本地预置配置（config.local.js）：无本地保存 Key 时自动启用
  if (window.QA_CONFIG && window.QA_CONFIG.key && !localStorage.getItem("zhidu-qa-key")) {
    $("qa-key").value = window.QA_CONFIG.key;
    localStorage.setItem("zhidu-qa-key", window.QA_CONFIG.key);
    var want = (window.QA_CONFIG.baseUrl || "") + "|" + (window.QA_CONFIG.model || "");
    var sel = $("qa-endpoint");
    var hit = Array.prototype.some.call(sel.options, function (o) { return o.value === want; });
    if (hit) sel.value = want;
    $("keystate").textContent = "✓ 已启用预置配置（" + (window.QA_CONFIG.model || "") + "）";
  }

  // ---------- 智能制度查询 ----------
  var SMART_BYID = {};
  ES.forEach(function (e) { SMART_BYID[e.id] = e; });
  var smartFT = null;   // 全文语料懒加载缓存
  var smartLastFilter = "";  // 进卡片前的知识包过滤条件（返回时恢复）

  // 卡片返回：重建知识包菜单并恢复过滤条件
  function backSmartMenu() {
    renderTopicMenu();
    var f = $("topic-filter");
    if (f && smartLastFilter) {
      f.value = smartLastFilter;
      try { f.dispatchEvent(new Event("input")); } catch (e3) {}
    }
    window.scrollTo(0, 0);
  }

  function matchTopic(q) {
    var best = null, bestS = 0;
    (window.TOPICS || []).forEach(function (tp) {
      var s = 0;
      (tp.keywords || []).forEach(function (kw) { if (q.indexOf(kw) >= 0) s += 5; });
      var tt = (tp.title || "").replace(/（.*/, "");
      if (tt && q.indexOf(tt) >= 0) s += 8;
      if (s > bestS) { bestS = s; best = tp; }
    });
    return bestS >= 5 ? best : null;
  }

  // 知识包打分取前 N 个（供问答 AI 注入「知识库既有解读」）
  function topTopics(q, n) {
    var scored = [];
    (window.TOPICS || []).forEach(function (tp) {
      var s = 0;
      (tp.keywords || []).forEach(function (kw) { if (q.indexOf(kw) >= 0) s += 5; });
      var tt = (tp.title || "").replace(/（.*/, "");
      if (tt && q.indexOf(tt) >= 0) s += 8;
      if (s >= 5) scored.push({ tp: tp, s: s });
    });
    scored.sort(function (a, b) { return b.s - a.s; });
    return scored.slice(0, n).map(function (x) { return x.tp; });
  }

  // 知识包既有解读 → prompt 段落（限长防膨胀）
  function topicDigest(tp) {
    var lines = ['《' + tp.title + '》（知识包 id:' + tp.id + '）'];
    if (tp.answer) lines.push("核心回答：" + tp.answer);
    (tp.sections || []).slice(0, 3).forEach(function (sec) {
      if (sec && sec.h) lines.push("◆ " + sec.h);
      ((sec && sec.items) || []).slice(0, 4).forEach(function (it) { lines.push("· " + it); });
    });
    if (tp.obsolete) lines.push("废止说明：" + tp.obsolete);
    return lines.join("\n");
  }

  // ---------- 往期问答（本机 localStorage 历史，第三源） ----------
  var QA_HIST_KEY = "zhidu-qa-history";
  function loadPastQA() {
    try { return JSON.parse(localStorage.getItem(QA_HIST_KEY) || "[]"); } catch (e) { return []; }
  }
  function savePastQA(q, card) {
    try {
      var hist = loadPastQA();
      hist.unshift({ q: q, a: (card.answer || "").slice(0, 160), t: Date.now() });
      localStorage.setItem(QA_HIST_KEY, JSON.stringify(hist.slice(0, 40)));
    } catch (e) {}
  }
  // 往期问答检索：问题 bigram 重合度打分，取前 n 条
  function topPastQA(q, n) {
    q = (q || "").toLowerCase().replace(/\s/g, "");
    if (q.length < 3) return [];
    var grams = [];
    for (var j = 0; j < q.length - 1; j++) { var bg = q.slice(j, j + 2); if (grams.indexOf(bg) < 0) grams.push(bg); }
    return loadPastQA().map(function (h) {
      var hq = (h.q || "").toLowerCase().replace(/\s/g, "");
      if (!hq) return { h: h, s: 0 };
      var c = 0;
      grams.forEach(function (bg) { if (hq.indexOf(bg) >= 0) c++; });
      return { h: h, s: c / grams.length };
    }).filter(function (x) { return x.s >= 0.45; })
      .sort(function (a, b) { return b.s - a.s; })
      .slice(0, n)
      .map(function (x) { return x.h; });
  }
  function pastQADigest(h) {
    return "问：" + h.q + "\n往期核心回答：" + (h.a || "") + (h.t ? "（" + new Date(h.t).toLocaleDateString() + "）" : "");
  }

  function renderTopicMenu() {
    var out = $("smart-out");
    if (!window.TOPICS || !TOPICS.length) { out.innerHTML = ""; return; }
    // 老卡片无 cat 字段的兜底分类
    var legacy = { fee_rate: "price", life_table: "price", act_method: "price",
                   cross2: "so", alm: "alm", biz_access: "gov" };
    var CAT_ORDER = ["prod_dev", "form", "price", "reserve", "so", "alm", "ifrs17", "reins", "gov", "term"];
    TOPICS.forEach(function (tp) {
      if (!tp.cat) tp.cat = legacy[tp.id] || "term";
      if (!tp.cat_name) tp.cat_name = tp.cat;
    });
    out.innerHTML =
      '<div class="hintline" style="margin:6px 0 8px">预置知识包（' + TOPICS.length + ' 个，免 Key，秒出）——点击直接看，或在下方输入过滤：</div>' +
      '<input id="topic-filter" type="text" placeholder="过滤专题：如 费用率 / 偿付 / 生命表 / 内含价值" style="width:100%;max-width:420px;padding:7px 11px;border:1px solid #d8d2c2;border-radius:8px;font-size:13.5px;margin-bottom:12px">' +
      '<div id="topic-groups"></div>';
    function draw(filter) {
      var f = (filter || "").trim().toLowerCase();
      var h = "";
      CAT_ORDER.forEach(function (cat) {
        var list = TOPICS.filter(function (tp) { return tp.cat === cat; });
        if (!list.length) return;
        if (f) list = list.filter(function (tp) {
          return (tp.title + (tp.keywords || []).join("")).toLowerCase().indexOf(f) >= 0;
        });
        if (!list.length) return;
        h += '<div class="topic-group"><div class="topic-cat">' + esc(list[0].cat_name) + "（" + list.length + "）</div><div class=\"chiprow\">" +
          list.map(function (tp) {
            var i = TOPICS.indexOf(tp);
            return '<span class="chip topic-chip" data-i="' + i + '">' + esc(tp.title) + "</span>";
          }).join("") + "</div></div>";
      });
      $("topic-groups").innerHTML = h || '<div style="color:#8a8578;padding:10px 0">没有匹配的专题</div>';
      Array.prototype.forEach.call($("topic-groups").querySelectorAll(".topic-chip"), function (el) {
        el.onclick = function () {
          var tp = TOPICS[+el.getAttribute("data-i")];
          var f = $("topic-filter");
          smartLastFilter = f ? f.value : "";
          $("smart-q").value = tp.title;
          renderKnowledgeCard(tp, "预置知识包 · " + (tp.generated || "") + " · 精读 " + (tp.related_ids || []).length + " 篇制度原文", null, backSmartMenu);
        };
      });
    }
    $("topic-filter").addEventListener("input", function () { draw(this.value); });
    draw("");
    // 跨库知识库网络（口令门）
    out.insertAdjacentHTML("beforeend",
      '<div class="topic-cat" style="margin-top:26px">延伸阅读 · 西红精算知识库网络</div>' + kbnetHTML());
    bindXkb(out);
  }

  function renderRefList(ids) {
    var cur = [], old = [];
    (ids || []).forEach(function (id) {
      var e = SMART_BYID[id];
      if (!e) return;
      (e.status === "现行" ? cur : old).push(e);
    });
    cur.sort(byDate); old.sort(byDate);
    function rowHtml(e) {
      return '<li data-id="' + e.id + '"><b>' + esc(e.name) + "</b> " +
        '<span style="color:#8a8578;font-size:12.5px">' + esc(e.docno || "") +
        (e.date ? "｜" + e.date : "") + (e.download ? "｜可下载" : "") + "</span></li>";
    }
    var h = "";
    if (cur.length) h += '<div class="refgroup"><div class="refgroup-title teal">现行（' + cur.length + "）</div><ul>" + cur.map(rowHtml).join("") + "</ul></div>";
    if (old.length) h += '<div class="refgroup"><div class="refgroup-title red">废止/被替代（' + old.length + "）</div><ul>" + old.map(rowHtml).join("") + "</ul></div>";
    return h || '<div style="color:#8a8578">未列出相关制度清单</div>';
  }

  function bindRefList(container) {
    Array.prototype.forEach.call(container.querySelectorAll(".refgroup li"), function (li) {
      li.onclick = function () { openDetail(li.getAttribute("data-id")); };
    });
  }

  function renderKnowledgeCard(card, sourceLabel, container, backFn) {
    var out = container || $("smart-out");
    var backHtml = backFn ? '<div style="margin:2px 0 12px"><span id="card-back" style="color:var(--teal);cursor:pointer;font-size:13.5px;font-weight:600">← 返回智能查询</span></div>' : "";
    var h = backHtml + '<div class="notecard"><div class="notecard-title">核心回答</div><div class="notecard-body">' + linkifyNote(card.answer || "") + "</div></div>";
    (card.sections || []).forEach(function (sec) {
      h += '<div class="ksec"><h3>' + esc(sec.h || "") + "</h3>";
      if (sec.items && sec.items.length) {
        h += "<ul>" + sec.items.map(function (it) { return "<li>" + linkifyNote(it) + "</li>"; }).join("") + "</ul>";
      }
      if (sec.table && sec.table.cols) {
        h += '<table class="dtable ktable"><tr>' + sec.table.cols.map(function (c) { return "<th>" + esc(c) + "</th>"; }).join("") + "</tr>" +
          (sec.table.rows || []).map(function (r) {
            return "<tr>" + r.map(function (c) { return "<td>" + linkifyNote(String(c)) + "</td>"; }).join("") + "</tr>";
          }).join("") + "</table>";
      }
      h += "</div>";
    });
    if (card.obsolete) {
      h += '<div class="notecard" style="border-left-color:var(--red)"><div class="notecard-title" style="color:var(--red)">废止与新旧替代</div><div class="notecard-body">' + linkifyNote(card.obsolete) + "</div></div>";
    }
    h += '<div class="ksec"><h3>相关制度清单</h3>' + renderRefList(card.related_ids) + "</div>";
    h += '<div class="hintline">依据：' + esc(sourceLabel || "") + " · 以官方发布为准，重要决策请核对原文</div>";
    out.innerHTML = h;
    bindRefList(out);
    // 返回按钮：回到点击前的智能查询菜单（含过滤条件）
    if (backFn) {
      var bk = out.querySelector("#card-back");
      if (bk) bk.onclick = backFn;
    }
    // 卡内文号引用点击跳详情
    Array.prototype.forEach.call(out.querySelectorAll(".doclink"), function (el) {
      el.onclick = function () { openDetail(el.getAttribute("data-id")); };
    });
  }

  function loadFulltext(cb) {
    if (smartFT) { cb(smartFT); return; }
    var s = document.createElement("script");
    s.src = "fulltext.js?v=20261204a";
    s.onload = function () { smartFT = window.FULLTEXT || {}; cb(smartFT); };
    s.onerror = function () { smartFT = {}; cb(smartFT); };
    document.head.appendChild(s);
  }

  var FT_DF = null;
  function ftTopK(q, ft, k) {
    if (!FT_DF) {
      FT_DF = {};
      Object.keys(ft).forEach(function (id) {
        var s = (ft[id] || "").toLowerCase().replace(/\s/g, "");
        var seen = {};
        for (var j = 0; j < s.length - 1; j++) {
          var bg = s.slice(j, j + 2);
          if (!bg.trim() || seen[bg]) continue;
          seen[bg] = 1;
          FT_DF[bg] = (FT_DF[bg] || 0) + 1;
        }
      });
    }
    var t = q.toLowerCase().replace(/\s/g, "");
    var N = Object.keys(ft).length;
    var scored = [];
    Object.keys(ft).forEach(function (id) {
      var txt = (ft[id] || "").toLowerCase().replace(/\s/g, "");
      var s = 0;
      for (var j = 0; j < t.length - 1; j++) {
        var bg = t.slice(j, j + 2);
        if (txt.indexOf(bg) >= 0) s += Math.log(1 + N / (FT_DF[bg] || 1));
      }
      if (s > 0) scored.push([s / Math.max(1, t.length - 1), id]);
    });
    scored.sort(function (a, b) { return b[0] - a[0]; });
    return scored.slice(0, k).map(function (x) { return x[1]; });
  }

  function degradeList(q, why, backFn) {
    var out = $("smart-out");
    var idx = search(q) || [];
    var ids = idx.map(function (i) { return ES[i].id; });
    out.innerHTML = '<div class="notecard" style="border-left-color:var(--amber)"><div class="notecard-title" style="color:var(--amber)">检索降级模式</div><div class="notecard-body">' +
      esc(why) + "以下为命中的制度清单（现行/废止分列）；点击条目查看详情与备注导读。</div></div>" +
      (backFn ? '<div style="margin:10px 0"><span id="card-back" style="color:var(--teal);cursor:pointer;font-size:13.5px;font-weight:600">← 返回智能查询</span></div>' : "") +
      '<div class="ksec">' + renderRefList(ids) + "</div>";
    bindRefList(out);
    if (backFn) {
      var bk = out.querySelector("#card-back");
      if (bk) bk.onclick = backFn;
    }
    $("smart-status").textContent = "";
  }

  function realtimeSmart(q, key) {
    var out = $("smart-out");
    var t0 = Date.now();
    var timer = setInterval(function () {
      var s = Math.round((Date.now() - t0) / 1000);
      $("smart-status").textContent = "AI 精读相关制度原文中…（已 " + s + " 秒）";
    }, 1000);
    $("smart-status").textContent = "AI 精读相关制度原文中…";
    out.innerHTML = "";
    loadFulltext(function (ft) {
      var top = ftTopK(q, ft, 6);
      if (!top.length) { clearInterval(timer); degradeList(q, "未在制度全文中找到相关内容。", backSmartMenu); return; }
      var parts = top.map(function (id) {
        var e = SMART_BYID[id];
        return "【" + id + "】名称《" + e.name + "》；文号：" + (e.docno || "无") + "；状态：" + e.status +
          "\n原文摘录：" + bestWindow(ft[id] || "", q, 3000);
      });
      var ep = ($("qa-endpoint").value || "").split("|");
      // 知识库既有解读注入（topTopics 与 smartAsk 直接命中是同一套打分，注入排除已直接出卡的包——此路径本就是未命中长尾，无需排除）
      var tps = topTopics(q, 2);
      var kbCtx = tps.length ? tps.map(topicDigest).join("\n\n") : "";
      callAI(ep, key, {
        model: ($("qa-endpoint").value || "|deepseek-chat").split("|")[1] || "deepseek-chat",
        messages: [
          { role: "system", content: QA_SYSTEM },
          { role: "user", content: "用户问题：" + q + (kbCtx ? "\n\n知识库既有解读：\n" + kbCtx : "") + "\n\n相关制度：\n\n" + parts.join("\n\n====\n\n") }
        ],
        temperature: 0.3, max_tokens: 8000
      }, function (data) {
        clearInterval(timer);
        var txt = data.choices && data.choices[0].message.content || "";
        var card = null;
        try {
          var i = txt.indexOf("{"), j = txt.lastIndexOf("}");
          card = JSON.parse(txt.slice(i, j + 1));
        } catch (e2) { card = null; }
        if (card && card.answer) {
          renderKnowledgeCard(card, "实时 AI 精读 " + top.length + " 篇制度原文" + (tps.length ? " + 知识包解读 " + tps.length + " 个" : "") + "（deepseek）", null, backSmartMenu);
          $("smart-status").textContent = "";
        } else {
          out.innerHTML = '<div class="notecard" style="border-left-color:var(--amber)"><div class="notecard-title" style="color:var(--amber)">AI 返回无法结构化</div><div class="notecard-body">' + esc(txt.slice(0, 1200) || "空回复，请重试") + "</div></div>" +
            '<div style="margin:10px 0"><span id="card-back" style="color:var(--teal);cursor:pointer;font-size:13.5px;font-weight:600">← 返回智能查询</span></div>';
          var bk = out.querySelector("#card-back");
          if (bk) bk.onclick = backSmartMenu;
          $("smart-status").textContent = "";
        }
      }, function (hint) {
        clearInterval(timer);
        degradeList(q, "AI 调用失败（" + hint + "）。", backSmartMenu);
      });
    });
  }

  function smartAsk() {
    var q = $("smart-q").value.trim();
    if (!q) return;
    var out = $("smart-out");
    var f = $("topic-filter");
    smartLastFilter = f ? f.value : "";
    out.innerHTML = '<div class="hintline">查询中…</div>';
    var tp = matchTopic(q);
    if (tp) {
      $("smart-status").textContent = "命中预置知识包";
      renderKnowledgeCard(tp, "预置知识包 · " + (tp.generated || "") + " · 精读 " + (tp.related_ids || []).length + " 篇制度原文", null, backSmartMenu);
      return;
    }
    // 长尾问题 → 实时 AI（口令门 + Key 门）
    if (window.RGate && !window.RGate.unlocked()) {
      degradeList(q, "AI 深度解读需输入阅读口令解锁（知识星球置顶帖或公众号后台回复「口令」获取）。", backSmartMenu);
      return;
    }
    var key = localStorage.getItem("zhidu-qa-key");
    if (!key) {
      degradeList(q, "实时 AI 解读需配置 API Key（可在「制度问答 AI」页配置）。", backSmartMenu);
      return;
    }
    realtimeSmart(q, key);
  }
  window.smartAsk = smartAsk;
  $("smart-q").addEventListener("keydown", function (ev) { if (ev.key === "Enter") smartAsk(); });

  // ---------- 启动 ----------
  $("gendate").textContent = "制度是写给所有人的，懂你的人，把方向留给了你";
  // 空闲预载：页面打开 4 秒后后台拉取问答语料（viewpoints + fulltext），首次 AI 提问零等待
  setTimeout(function () { loadViewpoints(function () {}); }, 4000);
  setTimeout(function () { loadFulltext(function () {}); }, 4500);
  // 简介折叠：单条切换（捕获阶段拦截，避免触发行点击）+ 全部展开/收起 + 工具条显隐同步
  // 单一切换按钮：按钮文字始终反映当前列表的真实展开状态
  function syncToggleAll() {
    var bodies = $("list").querySelectorAll(".ri-body");
    if (!bodies.length) return;
    var allOpen = Array.prototype.every.call(bodies, function (b) { return b.classList.contains("open"); });
    $("toggleall").textContent = allOpen ? "▸ 收起全部简介" : "▾ 展开全部简介";
  }
  $("list").addEventListener("click", function (ev) {
    var t = ev.target.closest ? ev.target.closest(".ri-toggle") : null;
    if (!t) return;
    ev.stopPropagation();
    var body = t.parentNode.querySelector(".ri-body");
    var open = body.classList.toggle("open");
    t.querySelector(".ri-caret").textContent = open ? "▾" : "▸";
    syncToggleAll();
  }, true);
  function setAllIntro(open) {
    Array.prototype.forEach.call($("list").querySelectorAll(".row-intro"), function (w) {
      w.querySelector(".ri-body").classList.toggle("open", open);
      w.querySelector(".ri-caret").textContent = open ? "▾" : "▸";
    });
  }
  $("toggleall").onclick = function () {
    var bodies = $("list").querySelectorAll(".ri-body");
    var allOpen = bodies.length && Array.prototype.every.call(bodies, function (b) { return b.classList.contains("open"); });
    setAllIntro(!allOpen);
    syncToggleAll();
  };
  new MutationObserver(function () {
    $("introbar").style.display = $("list").querySelector(".row-intro") ? "flex" : "none";
    syncToggleAll();
  }).observe($("list"), { childList: true });
  // ---------- 迷你关联图（首页缩略图 · 动态星系版，点击进 graph.html） ----------
  function renderMiniGraph() {
    var box = $("minigraph");
    if (!box || !window.GRAPH_DATA) { if (box) box.style.display = "none"; return; }
    var D = window.GRAPH_DATA;
    var TILT = 0.62;
    var REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var colX = [150, 420, 700, 980, 1250], rowY = [92, 248];
    var centers = {}, cmap = {}, clusterNodes = {};
    D.clusters.forEach(function (c, i) {
      centers[c.id] = { x: colX[i % 5], y: rowY[Math.floor(i / 5)] };
      cmap[c.id] = c;
      clusterNodes[c.id] = [];
    });
    Object.keys(D.nodes).forEach(function (id) {
      var cid = (D.nodes[id].cluster in centers) ? D.nodes[id].cluster : "other";
      if (clusterNodes[cid]) clusterNodes[cid].push(id);
    });
    function miniR(n) { return Math.min(46, Math.max(20, n * 2)); }
    // 星系轨道模型
    var N = {};
    var gals = D.clusters.map(function (c, i) {
      return { c: c, cx: centers[c.id].x, cy: centers[c.id].y, R: miniR((clusterNodes[c.id] || []).length), spin: (i % 2 ? 1 : -1) * 0.1, phase: i * 1.73 };
    });
    gals.forEach(function (g) {
      var ids = clusterNodes[g.c.id] || [], n = ids.length, r0 = miniR(n);
      ids.forEach(function (id, k) {
        N[id] = { g: g, ring: r0, a0: (k / n) * Math.PI * 2 - Math.PI / 2, r0: D.nodes[id].core ? 5.5 : 3.5,
          fill: D.nodes[id].status === "废止" ? "#b9b4a8" : g.c.color, name: D.nodes[id].name };
      });
    });
    var dust = [];
    gals.forEach(function (g) {
      for (var i = 0; i < 6; i++) dust.push({ g: g, ring: g.R * (0.4 + 0.5 * ((i * 0.37) % 1)), a: i * 2.399, w: g.spin * 2.1, r: 0.7 + (i % 2) * 0.4 });
    });
    var s = ['<svg viewBox="0 0 1400 340" role="img">'];
    gals.forEach(function (g) {
      var rr = g.R + 16;
      s.push('<ellipse cx="' + g.cx + '" cy="' + g.cy + '" rx="' + rr + '" ry="' + (rr * TILT).toFixed(1) + '" fill="' + g.c.color + '" opacity="0.09"/>');
      s.push('<ellipse cx="' + g.cx + '" cy="' + g.cy + '" rx="' + (g.R - 3) + '" ry="' + ((g.R - 3) * TILT).toFixed(1) + '" fill="none" stroke="' + g.c.color + '" stroke-width="0.5" stroke-dasharray="2 3" opacity="0.35"/>');
      s.push('<text x="' + g.cx + '" y="' + (g.cy - rr * TILT - 8).toFixed(1) + '" text-anchor="middle" font-size="17" fill="' + g.c.color + '">' + esc(g.c.name) + "（" + (clusterNodes[g.c.id] || []).length + "）</text>");
    });
    var eIdx = [];
    D.edges.forEach(function (ed) { if (N[ed.from] && N[ed.to]) eIdx.push([ed.from, ed.to]); });
    s.push('<g id="mg-edges">' + eIdx.map(function () { return '<line stroke="#c9755f" stroke-width="1.2" opacity="0.8"/>'; }).join("") + "</g>");
    s.push('<g id="mg-dust">' + dust.map(function () { return '<circle r="1" fill="#8a8578" opacity="0.3"/>'; }).join("") + "</g>");
    s.push('<g id="mg-nodes">' + Object.keys(N).map(function (id) {
      return '<circle r="' + N[id].r0 + '" fill="' + N[id].fill + '"><title>' + esc(N[id].name) + "</title></circle>";
    }).join("") + "</g>");
    s.push("</svg>");
    var nn = Object.keys(D.nodes).length, ne = D.edges.length;
    box.innerHTML = '<div class="mg-caption">制度知识星系图 —— ' + nn + " 个制度节点 · " + ne + ' 条替代关系（红线）· 星系持续自转演化 · <b>点击图片进入大图</b>（滚轮缩放最高 6 倍，文字大小恒定）</div>' + s.join("");
    box.onclick = function () { window.open("graph.html", "_blank"); };
    // 动态渲染循环（页面隐藏 / 离开首页时自动停帧）
    var svg = box.querySelector("svg");
    var edgeEls = svg.querySelectorAll("#mg-edges line");
    var dustEls = svg.querySelectorAll("#mg-dust circle");
    var nodeEls = svg.querySelectorAll("#mg-nodes circle");
    var idsArr = Object.keys(N);
    function frame(t) {
      var breathe = {};
      gals.forEach(function (g) { breathe[g.c.id] = 1 + 0.03 * Math.sin(t * 0.4 + g.phase); });
      idsArr.forEach(function (id, i) {
        var nd = N[id];
        var a = nd.a0 + nd.g.spin * t;
        var ring = nd.ring * breathe[nd.g.c.id];
        var depth = (Math.sin(a) + 1) / 2;
        nd.x = nd.g.cx + ring * Math.cos(a);
        nd.y = nd.g.cy + ring * TILT * Math.sin(a);
        var el = nodeEls[i];
        el.setAttribute("cx", nd.x.toFixed(1));
        el.setAttribute("cy", nd.y.toFixed(1));
        el.setAttribute("r", (nd.r0 * (0.72 + 0.5 * depth)).toFixed(2));
        el.setAttribute("opacity", (0.5 + 0.5 * depth).toFixed(2));
      });
      eIdx.forEach(function (p, i) {
        var a = N[p[0]], b = N[p[1]];
        var el = edgeEls[i];
        el.setAttribute("x1", a.x.toFixed(1)); el.setAttribute("y1", a.y.toFixed(1));
        el.setAttribute("x2", b.x.toFixed(1)); el.setAttribute("y2", b.y.toFixed(1));
      });
      dustEls.forEach(function (el, i) {
        var d = dust[i];
        var a = d.a + d.w * t;
        var ring = d.ring * breathe[d.g.c.id];
        var depth = (Math.sin(a) + 1) / 2;
        el.setAttribute("cx", (d.g.cx + ring * Math.cos(a)).toFixed(1));
        el.setAttribute("cy", (d.g.cy + ring * TILT * Math.sin(a)).toFixed(1));
        el.setAttribute("opacity", (0.3 * (0.5 + 0.5 * depth)).toFixed(2));
      });
    }
    if (REDUCED) { frame(12.7); return; }
    var t0 = null;
    (function loop(now) {
      if (t0 === null) t0 = now;
      if (!document.hidden && box.isConnected && box.offsetParent !== null) frame((now - t0) / 1000);
      requestAnimationFrame(loop);
    })(0);
  }
  renderMiniGraph();

  renderCats();
  setView("home");
  // 深链支持：子页侧栏可带 hash 直达视图 —— #topics / #smart / #qa / #cat=分类名
  try {
    var h0 = decodeURIComponent((location.hash || "").replace(/^#/, ""));
    if (h0 === "topics" || h0 === "smart" || h0 === "qa") {
      document.querySelector('[data-view=' + h0 + ']').click();
    } else if (h0.indexOf("cat=") === 0) {
      var c0 = h0.slice(4);
      if (CATS.indexOf(c0) >= 0) setView("cat", c0);
    }
  } catch (hErr) {}
  // 深链支持：detail 页「相关专题」/外链可带 ?q=专题名 直达知识卡
  try {
    var q0 = new URLSearchParams(location.search).get("q");
    if (q0) {
      document.querySelector('[data-view=smart]').click();
      $("smart-q").value = q0;
      var t0 = (window.TOPICS || []).filter(function (x) { return x.title === q0; })[0];
      if (t0) {
        renderKnowledgeCard(t0, "预置知识包 · " + (t0.generated || "") + " · 精读 " + (t0.related_ids || []).length + " 篇制度原文");
      } else {
        smartAsk();
      }
    }
  } catch (e0) {}
})();
