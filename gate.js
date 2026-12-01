/* ============================================================
   gate.js —— 制度库 AI 问答阅读口令（礼貌性门槛）
   ------------------------------------------------------------
   · 机制与 wealth-gk / cas25-guide 的 gate.js 一致：
     djb2 散列 + localStorage，口令 XHJS25，解锁一次本机长期有效。
   · 门禁范围：仅 AI 问答（检索/详情/原文下载/专题汇总免费开放）。
   · 口令发布位置：知识星球「西红精算」置顶帖 / 公众号后台回复「口令」。
   · 诚实声明：纯前端口令只能挡住「随手翻看」，定位是「礼貌性
     会员标识」而非硬防线。
   · 修改口令：改 PASS_HASH（djb2，32 位无符号）。
   ============================================================ */
(function () {
  "use strict";

  var PASS_HASH = 3664108585;   /* 口令：XHJS25（与 wealth-gk / cas25-guide 通行） */
  var STORE_KEY = "zhidu_qa_unlocked";

  function djb2(str) {
    var h = 5381;
    for (var i = 0; i < str.length; i++) {
      h = (h * 33 + str.charCodeAt(i)) >>> 0;
    }
    return h >>> 0;
  }

  function unlocked() {
    try { return localStorage.getItem(STORE_KEY) === "1"; }
    catch (e) { return false; }
  }

  function revealQa() {
    Array.prototype.forEach.call(document.querySelectorAll("#qaview .gate-hidden"), function (el) {
      el.classList.remove("gate-hidden");
      el.style.display = "";
    });
    var g = document.querySelector("#qaview .gate-panel");
    if (g) g.remove();
    var view = document.getElementById("qaview");
    if (view && !view.querySelector(".gate-unlocked-badge")) {
      var badge = document.createElement("div");
      badge.className = "gate-unlocked-badge";
      badge.textContent = "🔓 AI 问答已解锁（口令记住在本机）";
      view.insertBefore(badge, view.firstChild);
    }
  }

  function buildGate(view) {
    var gate = document.createElement("div");
    gate.className = "gate-panel";
    gate.innerHTML =
      '<div class="gate-card">' +
      '<div class="gate-lock">🔒</div>' +
      "<h3>AI 制度问答 · 阅读口令</h3>" +
      '<p style="font-size:14px">制度<b>检索、详情、原文下载、专题汇总</b>全部免费开放；' +
      "「AI 制度问答」基于全库索引逐条给出文号与效力状态，属西红精算的增值服务，输入阅读口令解锁。</p>" +
      '<div class="gate-input-row">' +
      '<input type="password" id="gate-pass" class="gate-input" placeholder="输入阅读口令" autocomplete="off">' +
      '<button id="gate-btn" class="btn">解锁 AI 问答</button>' +
      "</div>" +
      '<p class="gate-hint">解锁一次，本机长期有效 · 不打扰后续使用</p>' +
      '<p class="gate-hint" style="font-size:13px"><b>如何获得口令：</b><br>' +
      '① 加入知识星球「<a href="https://t.zsxq.com/Bs0tQ" target="_blank" rel="noopener">西红精算</a>」，置顶帖公布口令；<br>' +
      '② 或在微信公众号「西红精算」后台回复「<b>口令</b>」获取。</p>' +
      "</div>" +
      '<div class="gate-card" style="margin-top:14px;border-style:solid">' +
      '<p class="gate-hint" style="margin:0">口令仅为礼貌性门槛：挡得住随手翻看，挡不住有心人。制度原文始终免费可查可下载——我们相信公开是制度库的底色。</p>' +
      "</div>";
    view.insertBefore(gate, view.firstChild);

    var input = gate.querySelector("#gate-pass");
    var btn = gate.querySelector("#gate-btn");
    function tryUnlock() {
      var v = (input.value || "").trim();
      if (!v) { input.focus(); return; }
      if (djb2(v) === PASS_HASH) {
        try { localStorage.setItem(STORE_KEY, "1"); } catch (e) {}
        revealQa();
      } else {
        input.classList.add("gate-shake");
        input.value = "";
        setTimeout(function () { input.classList.remove("gate-shake"); }, 400);
        input.focus();
      }
    }
    btn.addEventListener("click", tryUnlock);
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter") tryUnlock();
    });
  }

  // 通用口令门：未解锁则弹浮层，解锁成功后执行回调（跨库知识库链接引流用）
  function promptGate(title, onOk) {
    if (unlocked()) { onOk(); return; }
    var ov = document.createElement("div");
    ov.className = "gate-overlay";
    ov.innerHTML =
      '<div class="gate-panel" style="margin:8vh auto 0;max-width:520px">' +
      '<div class="gate-card">' +
      '<div class="gate-lock">🔒</div>' +
      "<h3>" + title + " · 阅读口令</h3>" +
      '<p style="font-size:14px">西红精算知识库网络的深度资源需输入<b>阅读口令</b>解锁访问（一套口令通行全部站点的 AI 问答与跨库资源）。</p>' +
      '<div class="gate-input-row">' +
      '<input type="password" class="gate-input gate-pass-x" placeholder="输入阅读口令" autocomplete="off">' +
      '<button class="btn gate-btn-x">解锁并前往</button>' +
      "</div>" +
      '<p class="gate-hint">解锁一次，本机长期有效</p>' +
      '<p class="gate-hint" style="font-size:13px"><b>如何获得口令：</b><br>' +
      '① 加入知识星球「<a href="https://t.zsxq.com/Bs0tQ" target="_blank" rel="noopener">西红精算</a>」，置顶帖公布口令；<br>' +
      '② 或在微信公众号「西红精算」后台回复「<b>口令</b>」获取。</p>' +
      "</div></div>";
    document.body.appendChild(ov);
    ov.addEventListener("click", function (e) { if (e.target === ov) ov.remove(); });
    var input = ov.querySelector(".gate-pass-x");
    var btn = ov.querySelector(".gate-btn-x");
    function tryUnlock() {
      var v = (input.value || "").trim();
      if (!v) { input.focus(); return; }
      if (djb2(v) === PASS_HASH) {
        try { localStorage.setItem(STORE_KEY, "1"); } catch (e) {}
        ov.remove();
        onOk();
      } else {
        input.classList.add("gate-shake");
        input.value = "";
        setTimeout(function () { input.classList.remove("gate-shake"); }, 400);
        input.focus();
      }
    }
    btn.addEventListener("click", tryUnlock);
    input.addEventListener("keydown", function (e) { if (e.key === "Enter") tryUnlock(); });
    setTimeout(function () { input.focus(); }, 50);
  }

  // 切到问答视图时调用：未解锁则隐藏问答区并插入口令门
  window.RGate = {
    unlocked: unlocked,
    requireUnlock: promptGate,
    lockQaView: function () {
      var view = document.getElementById("qaview");
      if (!view) return;
      if (unlocked()) {
        revealQa();
        return;
      }
      Array.prototype.forEach.call(view.querySelectorAll(".keybar, .qa-log, .qa-input"), function (el) {
        el.classList.add("gate-hidden");
        el.style.display = "none";
      });
      if (!view.querySelector(".gate-panel")) buildGate(view);
    }
  };
})();
