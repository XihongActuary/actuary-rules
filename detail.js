// detail.js —— 独立制度详情页（替代弹窗版 openDetail）
// URL: detail.html?id=e001
(function () {
  "use strict";
  var ES = (window.INDEX_DATA && window.INDEX_DATA.entries) || [];
  var BY = {};
  ES.forEach(function (e) { BY[e.id] = e; });

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/\"/g, "&quot;");
  }
  function normDocno(s) {
    return String(s || "").replace(/[（(〔\[]/g, "[").replace(/[）)〕\]]/g, "]").replace(/\s+/g, "");
  }

  // 在线打开链接：Word/Excel 走 Office 在线预览（需公网可访问），PDF/图片浏览器内联直开
  var OFFICE_RE = /\.(docx?|xlsx?|xlsm)$/i;
  function openHref(p) {
    if (OFFICE_RE.test(p)) {
      return "https://view.officeapps.live.com/op/view.aspx?src=" + encodeURIComponent(new URL(encodeURI(p), location.href).href);
    }
    return encodeURI(p);
  }
  var DOCNO_MAP = {};
  ES.forEach(function (e) { if (e.docno) DOCNO_MAP[normDocno(e.docno)] = e; });

  // 备注内文号 → 库内链接（与 app.js 同口径；详情页内同页跳转）
  function linkifyNote(txt) {
    var s = esc(txt);
    function tryLink(m) {
      for (var i = 0; i < m.length; i++) {
        var t = DOCNO_MAP[normDocno(m.slice(i))];
        if (t) return m.slice(0, i) + '<a class="doclink-x" href="detail.html?id=' + t.id + '">' + m.slice(i) + "</a>";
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
    // 任意 http(s) 外链 → 可点击 <a>
    s = s.replace(/https?:\/\/[^\s"'<>。，；！？、（）「」『』【〕]+/g, function (m) {
      return '<a class="extlink" href="' + m + '" target="_blank" rel="noopener">' + m + "</a>";
    });
    s = s.replace(/\x01MD(\d+)\x01/g, function (m, i) { return stash[+i]; });
    return s;
  }
  function linkEntry(id, extra) {
    var e = BY[id];
    if (!e) return "";
    return '<a class="entry-ref" href="detail.html?id=' + e.id + '"><b>' + esc(e.name) + "</b>" +
      ' <span class="ref-meta">' + esc(e.docno || "") + (e.date ? "｜" + e.date : "") +
      (e.status === "废止" ? "｜已废止" : "") + (extra || "") + "</span></a>";
  }
  function chipHTML(e) {
    var c = e.status === "废止" ? '<span class="chip dark">' + esc(e.status) + "</span>"
      : '<span class="chip teal">' + esc(e.status || "现行") + "</span>";
    c += '<span class="chip">' + esc(e.cat1) + (e.cat2 ? " / " + esc(e.cat2) : "") + "</span>";
    return '<div class="chiprow">' + c + "</div>";
  }

  function render(e) {
    var h = "";
    document.title = e.name + " · 保险精算制度库";

    // ① 旧制度醒目替代警示卡：点开即知已废止、新制度是谁、直达链接
    if (e.status === "废止" && e.replaced_by) {
      h += '<div class="replace-alert"><div class="ra-title">⚠️ 本制度已废止，已被新制度替代</div>' +
        '<div class="ra-body">宣布废止文号：<b>' + esc(e.replaced_by) + "</b>";
      if (e.replaced_by_id) {
        h += "　→　" + linkEntry(e.replaced_by_id, "｜点击查看新制度要求");
      } else {
        h += '<div style="margin-top:6px;font-size:13.5px;color:#8a8578">新制度原文尚未入库，可在检索框按文号「' + esc(e.replaced_by) + '」查询，或按文号在监管机构官网核对。</div>';
      }
      h += '<div style="margin-top:6px;font-size:13px;color:#8a8578">替代范围（全部/部分替代及被替换条款的新要求）以下方 AI 备注导读中的说明为准；未标注处请以新制度原文为准。</div></div></div>';
    }

    // ② 标题与元信息
    h += "<h1>" + esc(e.name) + "</h1>" +
      '<div class="docno" style="font-size:14px">' + (e.docno ? esc(e.docno) : "文号待补") + "</div>" +
      chipHTML(e) +
      '<table class="dtable" style="max-width:720px">' +
      (e.date ? "<tr><th>发布日期</th><td>" + esc(e.date) + "</td></tr>" : "") +
      "<tr><th>分类</th><td>" + esc(e.cat1) + (e.cat2 ? " / " + esc(e.cat2) : "") + "</td></tr>" +
      "<tr><th>效力状态</th><td>" + esc(e.status) +
      (e.replaced_by ? "（由 " + esc(e.replaced_by) + " 宣布废止）" : "") + "</td></tr>" +
      "<tr><th>原文链接</th><td>" + (e.official_url
        ? '<a class="offlink" href="' + esc(e.official_url) + '" target="_blank" rel="noopener">官方原文 ↗（' + (function (s) {
            if (!s) return "中国政府网政策文件库";
            if (s.indexOf("NFRA") === 0) return "金融监管总局官网 · " + s.replace(/^NFRA-/, "");
            return s;
          })(e.official_source) + "）</a>"
        : "") + "</td></tr></table>";

    // ②.5 制度核心要点（按经营视角折叠展示，紧贴制度名称下方）
    var vp = (window.VIEWPOINTS || {})[e.id];
    if (vp) {
      var VPS = ["公司经营管理", "产品精算", "评估", "资产负债管理", "偿付能力管理"];
      var TAGCLS = { "定义": "def", "要求": "req", "约束": "lim", "签字": "sign", "职能": "duty" };
      var vph = '<div class="vpcard" style="margin-top:16px">' +
        '<div class="vpcard-title">制度核心要点</div>';
      var gi = 0;
      VPS.forEach(function (v) {
        var items = vp[v];
        if (!items || !items.length) return;
        gi++;
        var gid = "vp-" + e.id + "-" + gi;
        vph += '<div class="vp-group"><button class="vp-head" type="button" data-target="' + gid + '">' +
          '<span class="vp-caret">▾</span>' + esc(v) + '<span class="vp-count">' + items.length + " 条</span></button>" +
          '<div class="vp-body open" id="' + gid + '">' +
          items.map(function (it) {
            var tt = it.t || "要求";
            var cls = TAGCLS[tt] || "req";
            return '<div class="vp-item"><span class="vp-tag vp-t-' + cls + '">' + esc(tt) + "</span>" + esc(it.v) + "</div>";
          }).join("") + "</div></div>";
      });
      vph += "</div>";
      h += vph;
    }

    // ②.6 制度演变时间轴（有替代关系时展示）
    var tl = [];
    (e.replaced_ids || []).forEach(function (id) { if (BY[id]) tl.push(BY[id]); });
    tl.push(e);
    if (e.replaced_by_id && BY[e.replaced_by_id]) tl.push(BY[e.replaced_by_id]);
    var tseen = {}, tl2 = [];
    tl.forEach(function (x) { if (!tseen[x.id]) { tseen[x.id] = 1; tl2.push(x); } });
    tl2.sort(function (a, b) { return String(a.date || "").localeCompare(String(b.date || "")); });
    if (tl2.length > 1) {
      h += '<div class="tlcard" style="margin-top:16px"><div class="tl-title">制度演变时间轴</div><div class="tl-track">';
      tl2.forEach(function (x) {
        var isCur = x.id === e.id;
        var dead = x.status === "废止";
        h += '<div class="tl-step"><a class="tl-node' + (dead ? " dead" : "") + (isCur ? " cur" : "") + '" href="detail.html?id=' + x.id + '">' +
          '<div class="tl-dot"></div><div class="tl-name">' + esc(x.name) + "</div>" +
          '<div class="tl-meta">' + esc(x.docno || "文号待补") + (x.date ? "｜" + esc(x.date) : "") + "</div>" +
          (isCur ? '<div class="tl-badge cur">当前查看</div>' : (dead ? '<div class="tl-badge">已废止</div>' : "")) +
          "</a></div>";
      });
      h += "</div></div>";
    }

    // ②.7 新旧对比卡入口（本制度出现在重大变迁对照中时展示）
    var cmp = (window.COMPARES || []).filter(function (c) {
      return c.old_ids.indexOf(e.id) !== -1 || c.new_ids.indexOf(e.id) !== -1;
    });
    cmp.forEach(function (c) {
      h += '<div class="tlcard" style="margin-top:16px"><div class="tl-title">新旧对比 · 重大变迁</div>' +
        '<div style="font-size:13.5px;color:#55524a;line-height:1.8">本制度属于重大制度变迁：<b>' + esc(c.title) + "</b>" +
        '　<a href="compare.html#cmp-' + esc(c.id) + '" target="_blank" style="color:#2f6b5a">查看「旧要求 vs 新要求」对照表 →</a></div></div>';
    });

    // ③ 归档原文下载 + 在线打开（官方直链暂缺时本 zip 即为归档原文入口）
    if (e.download) {
      var label = e.official_url ? "下载本库归档原文（打包全部文档）" : "下载";
      var files = e.download_files > 1 ? "（含 " + e.download_files + " 个文档）" : "";
      var btns = '<a class="btn primary" href="' + esc(e.download) + '" download>' + label + files + "</a>";
      var of = e.open_files || [];
      if (of.length === 1) {
        btns += '<a class="btn" target="_blank" rel="noopener" href="' + openHref(of[0][1]) + '">在线打开</a>';
      } else if (of.length > 1) {
        btns += '<a class="btn" href="javascript:void(0)" onclick="var x=document.getElementById(\'openlist-' + e.id + '\');x.style.display=x.style.display===\'none\'?\'block\':\'none\';">在线打开（' + of.length + " 个文档）</a>";
      }
      h += '<div class="btnrow" style="margin-top:14px">' + btns + "</div>";
      if (of.length > 1) {
        h += '<div id="openlist-' + e.id + '" style="display:none;margin-top:10px;padding:10px 14px;background:#faf7f0;border:1px solid #e3ddce;border-radius:8px;font-size:13.5px">' +
          of.map(function (f) {
            return '<div style="line-height:2.1"><a target="_blank" rel="noopener" href="' + openHref(f[1]) + '" style="color:#2f6b5a">' + esc(f[0]) + "</a></div>";
          }).join("") +
          '<div style="margin-top:6px;font-size:12px;color:#8a8578">PDF/图片浏览器直接预览；Word/Excel 经 Office 在线预览打开（需公网环境）。</div></div>';
      }
    } else if (e.track === "internal") {
      h += '<div class="btnrow" style="margin-top:14px"><span class="chip dark">内部制度</span><span style="font-size:12.5px;color:#8a8578">本地轨文件不上传线上，请于工作区原始路径调阅</span></div>';
    } else if (!e.official_url) {
      h += '<div style="font-size:12.5px;color:#8a8578;margin-top:10px">该条目暂无归档原文，可按文号在监管机构官网检索。</div>';
    }

    // ④ 备注导读（详细版：要点/逻辑/相关制度，文号全部带链接）
    if (e.note) {
      h += '<div class="notecard" style="margin-top:18px"><div class="notecard-title">备注导读</div><div class="notecard-body">' + linkifyNote(e.note) + "</div></div>";
    }

    // ⑤ 本制度替代的旧制度清单（反向替代链）
    if (e.replaced_ids && e.replaced_ids.length) {
      h += '<div class="notecard" style="border-left-color:var(--amber);margin-top:14px"><div class="notecard-title" style="color:var(--amber)">本制度替代的旧制度（' + e.replaced_ids.length + "）</div>" +
        '<div class="notecard-body">' + e.replaced_ids.map(function (id) { return linkEntry(id); }).join("<br>") +
        '<div style="margin-top:6px;font-size:13px;color:#8a8578">注：替代可能是全部或部分替代，具体以新制度原文与 AI 备注导读说明为准。</div></div></div>';
    }

    // ⑥ 相关专题知识包
    var hits = (window.TOPICS || []).filter(function (tp) {
      var hay = (tp.title || "") + (tp.keywords || []).join("");
      var hay2 = e.name + (e.note || "").slice(0, 120);
      return (tp.keywords || []).some(function (kw) { return kw.length > 1 && hay2.indexOf(kw) >= 0; }) ||
             (hay2.indexOf((tp.title || "").replace(/（.*/, "")) >= 0 && tp.title);
    }).slice(0, 4);
    if (hits.length) {
      h += '<div style="margin-top:18px"><div class="hintline">相关专题知识包（智能查询页可一键查看）：</div><div class="chiprow">' +
        hits.map(function (tp) {
          return '<a class="chip topic-chip" href="index.html?q=' + encodeURIComponent(tp.title) + '">' + esc(tp.title) + "</a>";
        }).join("") + "</div></div>";
    }

    // ⑥.5 相关知识（跨库知识融合：查定义 → 掌握知识 → 运用能力）
    var nameNote = e.name + (e.note || "").slice(0, 120);
    var kmHits = [], kmSeen = {};
    (window.KBMAP || []).forEach(function (m) {
      if (m.kw.some(function (k) { return nameNote.indexOf(k) >= 0; })) {
        m.items.forEach(function (it) {
          var key = it.lib + "|" + it.title;
          if (!kmSeen[key]) { kmSeen[key] = 1; kmHits.push(it); }
        });
      }
    });
    if (kmHits.length) {
      h += '<div class="notecard" style="border-left-color:var(--amber);margin-top:18px"><div class="notecard-title" style="color:var(--amber)">相关知识 · 跨库知识融合（点击深入学习）</div><div class="notecard-body" id="d-km">' +
        kmHits.map(function (it) {
          return '<div class="km-item"><span class="km-lib">' + esc(it.lib) + '</span><a class="km-title" href="' + esc(it.url) + '" data-url="' + esc(it.url) + '" target="_blank" rel="noopener">' + esc(it.title) + "</a><div class='km-desc'>" + esc(it.desc) + "</div></div>";
        }).join("") + "</div></div>";
    }

    // ⑥.7 涉及指标与决策场景（L2 指标判断层 + L4 决策场景层反向挂接）
    var mHits = (window.METRICS_DATA ? window.METRICS_DATA.metrics : []).filter(function (m) {
      return (m.basis || []).some(function (b) { return b[0] === e.id; });
    });
    var sHits = (window.SCENARIOS_DATA ? window.SCENARIOS_DATA.scenarios : []).filter(function (s) {
      return (s.regs || []).some(function (r) { return r[0] === e.id; });
    });
    if (mHits.length || sHits.length) {
      h += '<div class="notecard" style="border-left-color:var(--teal);margin-top:18px"><div class="notecard-title" style="color:var(--teal)">涉及指标与决策场景（把制度变成判断依据）</div><div class="notecard-body">';
      if (mHits.length) {
        h += '<div style="font-size:13px;color:#8a8578;margin-bottom:6px">本制度是以下监管指标的取数/红线依据：</div><div class="chiprow">' +
          mHits.map(function (m) {
            return '<a class="chip" href="metrics.html#mc-' + esc(m.id) + '" target="_blank" rel="noopener">📊 ' + esc(m.name) + "</a>";
          }).join("") + "</div>";
      }
      if (sHits.length) {
        h += '<div style="font-size:13px;color:#8a8578;margin:10px 0 6px">本制度出现在以下决策场景中：</div><div class="chiprow">' +
          sHits.map(function (s) {
            return '<a class="chip doc" href="decision.html#s=' + esc(s.id) + '" target="_blank" rel="noopener">🧭 ' + esc(s.q) + "</a>";
          }).join("") + "</div>";
      }
      h += '</div></div>';
    }

    // ⑦ 跨库延伸阅读（口令门）
    h += '<div class="notecard" style="border-left-color:var(--teal);margin-top:20px"><div class="notecard-title" style="color:var(--teal)">延伸阅读 · 西红精算知识库网络</div><div class="notecard-body" id="d-kbnet">' +
      '<div style="font-size:13px;color:#8a8578;margin-bottom:8px">以下为西红精算知识库系列（仅显示库名，点击需阅读口令，一套口令通行全网络）：</div>' +
      '<div style="font-size:12.5px;color:#8a8578;margin-bottom:8px">更多外部资源（监管机构 / 协会 / SOA 等国际精算组织 / IFRS·IAIS 准则 / 咨询与再保险研究）见 <a href="resources.html" target="_blank" style="color:var(--red)">拓展资源导航 ↗</a></div></div></div>';

    $("d-content").innerHTML = h;

    // 核心要点折叠交互
    Array.prototype.forEach.call(document.querySelectorAll(".vp-head"), function (btn) {
      btn.addEventListener("click", function () {
        var body = document.getElementById(btn.getAttribute("data-target"));
        var caret = btn.querySelector(".vp-caret");
        if (!body) return;
        if (body.style.display === "block") {
          body.style.display = "none";
          caret.textContent = "▸";
        } else {
          body.style.display = "block";
          caret.textContent = "▾";
        }
      });
    });

    // 相关知识（跨库融合）口令门绑定
    var kmBox = document.getElementById("d-km");
    if (kmBox) {
      Array.prototype.forEach.call(kmBox.querySelectorAll(".km-title"), function (a) {
        a.addEventListener("click", function (ev) {
          ev.preventDefault();
          var url = a.getAttribute("data-url");
          if (!window.RGate || !window.RGate.requireUnlock) { window.open(url, "_blank"); return; }
          window.RGate.requireUnlock("跨库知识库", function () { window.open(url, "_blank"); });
        });
      });
    }

    // 跨库链接注入 + 口令门绑定
    var kbnetBox = document.getElementById("d-kbnet");
    if (kbnetBox && window.KBNET) {
      kbnetBox.insertAdjacentHTML("beforeend", KBNET.map(function (k) {
        return '<span class="xkb" data-url="' + k.url + '" title="点击后需输入阅读口令打开">' + esc(k.name) + "</span><span style='color:#8a8578;font-size:12.5px'>　" + esc(k.desc) + "</span><br>";
      }).join(""));
      Array.prototype.forEach.call(kbnetBox.querySelectorAll(".xkb"), function (a) {
        a.addEventListener("click", function (ev) {
          ev.preventDefault();
          var url = a.getAttribute("data-url");
          if (!window.RGate || !window.RGate.requireUnlock) { window.open(url, "_blank"); return; }
          window.RGate.requireUnlock("跨库知识库", function () { window.open(url, "_blank"); });
        });
      });
    }
  }

  // ---------- 启动 ----------
  var id = new URLSearchParams(location.search).get("id") || "";
  var e = BY[id];
  if (!e) {
    $("d-loading").textContent = "未找到该制度（id=" + id + "）。";
    $("d-loading").insertAdjacentHTML("beforeend", ' <a href="index.html">返回检索</a>');
    return;
  }
  $("d-loading").style.display = "none";
  render(e);
})();
