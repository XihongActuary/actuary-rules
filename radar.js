/* 制度雷达 v2（西红精算 · 保险精算制度库）
 * 双轨数据源：
 *  A. 金融监管总局·政策法规（主源）：check_nfra.py 预生成快照 site/nfra.js（window.NFRA_RADAR）。
 *     NFRA 站点拒绝浏览器跨域（动态接口 Invalid CORS request / 静态 JSON 无 ACAO），
 *     「在线刷新」会实测直连并在失败时给出明确提示与替代路径。
 *  B. 中国政府网政策文件库（辅源，已验证 Access-Control-Allow-Origin:*，可浏览器实时拉取），
 *     其中部门文件含金融监管总局发文——作为实时比对通道。
 * 口径：与 check_new_gov.py / check_nfra.py 一致——文号核心 + 名称模糊与库内比对。
 * 用法：页面引入 radar.js 后调用 window.initRadar(containerId)。
 */
(function () {
  var KW = ["保险", "保险公司", "人身保险", "精算", "偿付能力", "准备金", "再保险", "保险资金"];
  var REL = ["保险", "精算", "偿付", "准备金", "保监", "银保监"];
  var GOV_API = "https://sousuo.www.gov.cn/search-gov/data";
  var GOV_N = 15, GOV_MAX_PAGE = 2, GAP = 240;
  var NFRA_API = "https://www.nfra.gov.cn/cn/static/data/DocInfo/SelectDocByItemIdAndChild/data_itemId={id},pageIndex={p},pageSize=18.json";
  var NFRA_COLS = [[928, "规范性文件（政策文件）", 3], [925, "政策法规·综合", 2], [926, "政策法规补充制度", 1]];
  var CACHE_KEY = "radar-gov-cache-v1";

  var CSS = ""
    + ".radar{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:18px 20px;margin:18px 0}"
    + ".radar-h{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}"
    + ".radar-t{font-family:var(--serif);font-size:17px;color:var(--ink)}"
    + ".radar-sub{font-size:12.5px;color:var(--ink-3)}"
    + ".radar-bar{display:flex;gap:10px;flex-wrap:wrap;margin:12px 0}"
    + ".radar-bar button{background:var(--paper-2);border:1px solid var(--line);border-radius:18px;padding:6px 16px;font-size:13px;color:var(--ink);cursor:pointer}"
    + ".radar-bar button.go{border-color:var(--teal);color:var(--teal)}"
    + ".radar-bar button.go:hover{background:var(--teal);color:#fff}"
    + ".radar-bar button.go:disabled{opacity:.55;cursor:default}"
    + ".radar-bar button.ghost{color:var(--ink-3)}"
    + ".radar-stat{font-size:13px;color:var(--ink-2);margin:8px 0;line-height:1.9}"
    + ".radar-stat b.rd-new{color:var(--red)}"
    + ".radar-stat b.rd-ok{color:var(--teal)}"
    + ".radar-progress{font-size:12.5px;color:var(--ink-3);font-family:monospace;margin:4px 0}"
    + ".radar-err{font-size:13px;color:var(--red);margin:8px 0;line-height:1.8}"
    + ".radar-note{font-size:12.5px;color:var(--ink-3);line-height:1.8;margin:6px 0}"
    + ".radar-table{width:100%;border-collapse:collapse;font-size:13.5px;margin-top:6px}"
    + ".radar-table th{text-align:left;padding:7px 8px;border-bottom:2px solid var(--line);color:var(--ink-2);font-size:12.5px;white-space:nowrap}"
    + ".radar-table td{padding:7px 8px;border-bottom:1px dashed var(--line);color:var(--ink);vertical-align:top}"
    + ".rd-badge{display:inline-block;padding:1px 8px;border-radius:4px;font-size:11px;white-space:nowrap}"
    + ".rd-new{background:#fbe9e7;color:#b53d2e}"
    + ".rd-ok{background:#e1f5ee;color:#0f6e56}"
    + ".radar-table a{color:var(--teal);text-decoration:none}"
    + ".radar-table a:hover{text-decoration:underline}"
    + ".radar-h2{font-family:var(--serif);font-size:15px;color:var(--ink);margin:16px 0 4px;padding-left:8px;border-left:3px solid var(--teal)}";

  if (!document.getElementById("radar-css")) {
    var st = document.createElement("style");
    st.id = "radar-css";
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  function normDocno(s) {
    return String(s || "").replace(/[（(〔\[]/g, "[").replace(/[）)〕\]]/g, "]").replace(/\s+/g, "");
  }
  function stripTags(s) { return String(s || "").replace(/<[^>]+>/g, ""); }
  function coreName(s) {
    return stripTags(String(s || "")).replace(/[《》【】「」（）()〔〕\[\]「」\s·、，,。.：:；;—\-]/g, "");
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function delay(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  var LIB = null;
  function ensureLib() {
    if (LIB) return Promise.resolve(LIB);
    if (window.INDEX_DATA && window.INDEX_DATA.entries) { buildLib(); return Promise.resolve(LIB); }
    return new Promise(function (res, rej) {
      var s = document.createElement("script");
      s.src = "data.js";
      s.onload = function () {
        if (window.INDEX_DATA && window.INDEX_DATA.entries) { buildLib(); res(LIB); }
        else rej(new Error("data.js 加载成功但未找到 window.INDEX_DATA.entries"));
      };
      s.onerror = function () { rej(new Error("data.js 加载失败")); };
      document.head.appendChild(s);
    });
  }
  function buildLib() {
    LIB = { docno: {}, names: [] };
    window.INDEX_DATA.entries.forEach(function (e) {
      if (e.docno) LIB.docno[normDocno(e.docno)] = e;
      LIB.names.push({ e: e, n: coreName(e.name) });
    });
    Array.prototype.forEach.call(document.querySelectorAll(".radar-sub"), function (el) {
      el.textContent = "金融监管总局政策法规（快照）＋ 政府文库实时比对，与库内 " + window.INDEX_DATA.entries.length + " 条制度自动比对";
    });
  }
  function coveredBy(title, docno) {
    var dn = normDocno(docno);
    if (dn && LIB.docno[dn]) return LIB.docno[dn];
    var g = coreName(title);
    if (g.length >= 8) {
      for (var i = 0; i < LIB.names.length; i++) {
        var n = LIB.names[i].n;
        if (n.length >= 6 && (g.indexOf(n) >= 0 || n.indexOf(g) >= 0)) return LIB.names[i].e;
      }
    }
    return null;
  }

  function tableHTML(items, showCol) {
    var h = '<table class="radar-table"><tr><th>状态</th><th>日期</th><th>名称</th><th>文号</th>' + (showCol ? "<th>栏目</th>" : "<th>来源</th>") + "</tr>";
    items.forEach(function (it) {
      h += "<tr><td>" + (it.covered
        ? '<span class="rd-badge rd-ok">已收录</span>'
        : '<span class="rd-badge rd-new">待入库</span>')
        + "</td><td>" + esc(it.date) + "</td><td>"
        + '<a href="' + esc(it.url) + '" target="_blank" rel="noopener">' + esc(it.title) + "</a>"
        + (it.covered && it.hitId ? ' <a href="detail.html?id=' + esc(it.hitId) + '" target="_blank" rel="noopener" style="font-size:12px">→ 库内详情</a>' : "")
        + "</td><td>" + esc(it.docno || "—") + "</td><td>"
        + (showCol ? esc(it.col || "—") : '<a href="' + esc(it.url) + '" target="_blank" rel="noopener">原文</a>' + (it.pdf ? ' · <a href="' + esc(it.pdf) + '" target="_blank" rel="noopener">PDF</a>' : ""))
        + "</td></tr>";
    });
    return h + "</table>";
  }

  function statLine(prefix, res) {
    var news = res.items.filter(function (it) { return !it.covered; });
    var oks = res.items.length - news.length;
    return prefix + "　扫描 <b>" + res.scanned + "</b> 条 · 保险/精算相关 <b>" + res.items.length + "</b> 条 · 已收录 <b class='rd-ok'>" + oks + "</b> · <b class='rd-new'>待入库 " + news.length + "</b>";
  }

  // ---------- A. NFRA 快照 ----------
  function renderNFRA(root) {
    var body = root.querySelector("#rd-nfra-body");
    var stat = root.querySelector("#rd-nfra-stat");
    var R = window.NFRA_RADAR;
    if (!R || !R.items) {
      stat.innerHTML = "暂无快照——请让 WorkBuddy 运行 check_nfra.py 生成 site/nfra.js。";
      body.innerHTML = "";
      return;
    }
    var news = R.items.filter(function (it) { return !it.covered; });
    var oks = R.items.length - news.length;
    stat.innerHTML = statLine("快照时间 <b>" + esc(R.checked_at) + "</b>（来源：" + esc(R.source || "NFRA 政策法规") + "）", R) +
      (news.length ? "" : "<br>✓ 近月发文已全部在库——库内制度与金融监管总局政策法规对齐。");
    body.innerHTML = tableHTML(R.items, true);
  }

  function tryLiveNFRA(root) {
    var btn = root.querySelector("#rd-nfra-run");
    var prog = root.querySelector("#rd-progress");
    var stat = root.querySelector("#rd-nfra-stat");
    btn.disabled = true;
    prog.textContent = "尝试直连金融监管总局静态 JSON…";
    var chain = Promise.resolve();
    var items = [], scanned = 0, ok = true;
    ensureLib().then(function () {
      NFRA_COLS.forEach(function (col) {
        for (var p = 1; p <= col[2]; p++) {
          (function (id, colName, p) {
            chain = chain.then(function () {
              return fetch(NFRA_API.replace("{id}", id).replace("{p}", p)).then(function (r) {
                if (!r.ok) throw new Error("HTTP " + r.status);
                return r.json();
              }).then(function (d) {
                var rows = (d.data && d.data.rows) || [];
                scanned += rows.length;
                rows.forEach(function (r0) {
                  var title = stripTags(r0.docTitle || "");
                  if (!REL.some(function (k) { return title.indexOf(k) >= 0; })) return;
                  var m = (title.match(/[〔\[]\d{4}[〕\]]\d{1,4}号|\d{4}年第\d+号/) || [""])[0];
                  var hit = coveredBy(title, m);
                  items.push({
                    title: title, docno: m, date: (r0.publishDate || "").slice(0, 10), col: colName,
                    url: "https://www.nfra.gov.cn/cn/view/pages/ItemDetail.html?docId=" + r0.docId + "&itemId=" + id + "&generaltype=0",
                    pdf: r0.pdfFileUrl ? "https://www.nfra.gov.cn" + r0.pdfFileUrl : "",
                    covered: !!hit, hitId: hit ? hit.id : ""
                  });
                });
                return delay(GAP);
              }).then(function () { prog.textContent = "已取 " + colName + " 第 " + p + " 页…"; });
            });
          })(col[0], col[1], p);
        }
      });
      return chain.then(function () {
        items.sort(function (a, b) { return (b.date || "").localeCompare(a.date || ""); });
        stat.innerHTML = statLine("<b>浏览器直连成功</b>（本次为在线数据）", { scanned: scanned, items: items });
        root.querySelector("#rd-nfra-body").innerHTML = tableHTML(items, true);
      });
    }).catch(function (err) {
      ok = false;
      stat.innerHTML = '<span class="radar-err">✗ 在线直连失败：' + esc(err.message || err) +
        '。<br>金融监管总局站点<b>拒绝浏览器跨域访问</b>（动态接口返回 Invalid CORS request，静态 JSON 无 ACAO 头）——静态站无法直连，属站点安全策略、非本页故障。</span>' +
        '<div class="radar-note">替代路径：①上方快照由 WorkBuddy 运行 <b>check_nfra.py</b> 预生成（随部署更新）；②下方「政府文库实时比对」可实时拉取金融监管总局同源发文（政府文库允许跨域）。</div>';
    }).then(function () {
      btn.disabled = false;
      prog.textContent = "";
    });
  }

  // ---------- B. 政府文库实时比对（可跨域） ----------
  function fetchPage(q, p) {
    var url = GOV_API + "?t=zhengcelibrary_bm&q=" + encodeURIComponent(q)
      + "&timetype=timemonth&p=" + p + "&n=" + GOV_N;
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }).then(function (d) {
      var lv = (d && d.searchVO && d.searchVO.listVO) || [];
      return lv.map(function (it) {
        return {
          title: stripTags(it.title || ""),
          docno: stripTags(it.pcode || it.wenhao || ""),
          url: String(it.url || "").replace(/[.。]+$/, ""),
          date: it.pubtimeStr || "",
          pdf: "",
          col: "政府文库"
        };
      });
    });
  }
  function fetchKW(q, onStep) {
    var out = [];
    var chain = Promise.resolve();
    for (var p = 1; p <= GOV_MAX_PAGE; p++) {
      (function (p) {
        chain = chain.then(function () {
          return fetchPage(q, p).then(function (items) {
            out = out.concat(items);
            if (onStep) onStep(q, p, items.length);
            return items.length < GOV_N ? null : delay(GAP);
          }).then(function (w) { return w; });
        });
      })(p);
    }
    return chain.then(function () { return out; });
  }

  var root = null, state = { running: false };
  function runGov() {
    if (state.running) return;
    state.running = true;
    var btn = root.querySelector("#rd-run");
    var prog = root.querySelector("#rd-progress");
    var stat = root.querySelector("#rd-gov-stat");
    var body = root.querySelector("#rd-gov-body");
    btn.disabled = true;
    prog.textContent = "连接中国政府网政策文件库…";
    stat.innerHTML = "";
    body.innerHTML = "";
    ensureLib().then(function () {
      var seen = {}, items = [], scanned = 0, i = 0;
      function next() {
        if (i >= KW.length) {
          finish(items, scanned);
          return;
        }
        var q = KW[i++];
        prog.textContent = "政府文库检索 " + i + "/" + KW.length + "：「" + q + "」…";
        return fetchKW(q, function (k, p, c) { scanned += c; }).then(function (its) {
          its.forEach(function (it) {
            var key = it.url || (it.docno + it.title);
            if (!seen[key]) { seen[key] = 1; items.push(it); }
          });
          next();
        });
      }
      return next();
    }).catch(function (err) {
      state.running = false;
      btn.disabled = false;
      prog.textContent = "";
      stat.innerHTML = '<span class="radar-err">✗ 政府文库拉取失败：' + esc(err.message || err) +
        '。可能是网络受限或接口临时不可用——可稍后重试，或直接打开 <a href="https://sousuo.www.gov.cn/sousuo/search.shtml?code=17da70961a7&searchWord=%E4%BF%9D%E9%99%A9" target="_blank" rel="noopener">政府文库·保险</a> 人工核查。</span>';
    });
    function finish(items, scanned) {
      state.running = false;
      btn.disabled = false;
      btn.textContent = "🔄 重新检查";
      prog.textContent = "";
      var rel = items.filter(function (it) {
        var hay = it.title;
        for (var i = 0; i < REL.length; i++) if (hay.indexOf(REL[i]) >= 0) return true;
        return false;
      });
      rel.forEach(function (it) {
        var hit = coveredBy(it.title, it.docno);
        it.covered = !!hit; it.hitId = hit ? hit.id : "";
      });
      rel.sort(function (a, b) { return (b.date || "").localeCompare(a.date || ""); });
      var result = { checked_at: new Date().toLocaleString("zh-CN", { hour12: false }), scanned: scanned, items: rel };
      try { localStorage.setItem(CACHE_KEY, JSON.stringify(result)); } catch (e) { }
      renderGov(result, false);
    }
  }
  function renderGov(res, fromCache) {
    var stat = root.querySelector("#rd-gov-stat");
    var body = root.querySelector("#rd-gov-body");
    stat.innerHTML = statLine((fromCache ? "数据截至 <b>" + esc(res.checked_at) + "</b>（本机缓存，点「开始实时检查」刷新）" : "检查时间 <b>" + esc(res.checked_at) + "</b>"), res);
    if (!res.items.length) {
      body.innerHTML = '<div style="color:var(--ink-3);padding:12px 0">近月未检索到保险/精算相关新发文。</div>';
      return;
    }
    body.innerHTML = tableHTML(res.items, false);
  }

  function copyPending() {
    var cached = null;
    try { cached = JSON.parse(localStorage.getItem(CACHE_KEY) || "null"); } catch (e) { cached = null; }
    var news = cached && cached.items ? cached.items.filter(function (it) { return !it.covered; }) : [];
    var R = window.NFRA_RADAR;
    var nfraNews = R && R.items ? R.items.filter(function (it) { return !it.covered; }) : [];
    if (!news.length && !nfraNews.length) {
      alert("当前没有待入库清单。先点「开始实时检查」跑政府文库比对，或让 WorkBuddy 重跑 check_nfra.py 更新快照。");
      return;
    }
    var lines = ["【制度雷达 · 待入库清单】政府文库截至 " + (cached ? cached.checked_at : "—") + "；NFRA 快照 " + (R ? R.checked_at : "—")];
    nfraNews.forEach(function (it) {
      lines.push("- [NFRA·" + it.col + "] 《" + it.title + "》" + (it.docno || "（无文号）") + "　" + it.date + "　" + it.url);
    });
    news.forEach(function (it) {
      lines.push("- [政府文库] 《" + it.title + "》" + (it.docno || "（无文号）") + "　" + it.date + "　" + it.url);
    });
    var txt = lines.join("\n");
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = txt;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); alert("已复制待入库清单到剪贴板。"); }
      catch (e) { prompt("请手动复制：", txt); }
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () { alert("已复制待入库清单到剪贴板。"); }, fallback);
    } else fallback();
  }

  function initRadar(containerId) {
    root = document.getElementById(containerId);
    if (!root) return;
    root.className += (root.className ? " " : "") + "radar";
    var cached = null;
    try { cached = JSON.parse(localStorage.getItem(CACHE_KEY) || "null"); } catch (e) { cached = null; }
    root.innerHTML = ""
      + '<div class="radar-h"><span class="radar-t">🛰️ 制度雷达 · 实时更新</span>'
      + '<span class="radar-sub">金融监管总局政策法规（快照）＋ 政府文库实时比对，与库内制度自动比对</span></div>'
      + '<div class="radar-bar"><button class="go" id="rd-nfra-run">🔄 NFRA 在线刷新</button>'
      + '<button class="go" id="rd-run">📡 政府文库实时检查</button>'
      + '<button class="ghost" id="rd-copy">📋 复制待入库清单</button></div>'
      + '<div class="radar-progress" id="rd-progress"></div>'
      + '<div class="radar-stat" id="rd-nfra-stat"></div>'
      + '<div id="rd-nfra-body"></div>'
      + '<div class="radar-h2">政府文库实时比对（部门文件含金融监管总局发文，允许浏览器跨域）</div>'
      + '<div class="radar-stat" id="rd-gov-stat"></div>'
      + '<div id="rd-gov-body"></div>';
    root.querySelector("#rd-nfra-run").onclick = function () { ensureLib().then(function () { tryLiveNFRA(root); }); };
    root.querySelector("#rd-run").onclick = runGov;
    root.querySelector("#rd-copy").onclick = copyPending;
    renderNFRA(root);
    if (cached && cached.items && cached.items.length) renderGov(cached, true);
    else root.querySelector("#rd-gov-stat").innerHTML = "尚未检查。点「政府文库实时检查」拉取近月发文并自动比对（约需数秒）。";
  }

  window.initRadar = initRadar;
})();
