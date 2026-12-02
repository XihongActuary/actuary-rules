/* bgm.js — 全站背景音乐组件（2026-12-03）
 * 曲目：晓颖《Dance of Gossamer 薄纱之舞》（site/assets/bgm-gossamer.mp3）
 * 行为：右下角悬浮音符按钮；点击播放/暂停；localStorage 记忆偏好与进度；
 *      自动播放受浏览器策略限制——记忆开启时，页面首次用户交互自动起播并恢复进度。
 * 使用：页面引入 <script src="bgm.js?v=20261203a"></script> 即可，无其他依赖。
 */
(function () {
  var SRC = "assets/bgm-gossamer.mp3";
  var KEY_ON = "bgm-on", KEY_T = "bgm-time";

  var audio = new Audio(SRC);
  audio.loop = true;
  audio.volume = 0.35;
  audio.preload = "none";
  try { window._bgmAudio = audio; } catch (e) {}

  // 进度记忆：每 3 秒写一次
  setInterval(function () {
    if (!audio.paused && audio.currentTime > 0) {
      try { localStorage.setItem(KEY_T, String(audio.currentTime)); } catch (e) {}
    }
  }, 3000);

  var btn = document.createElement("div");
  btn.id = "bgm-btn";
  btn.setAttribute("role", "button");
  btn.setAttribute("title", "背景音乐：薄纱之舞（点击开/关）");
  btn.style.cssText = "position:fixed;right:18px;bottom:74px;z-index:9999;width:44px;height:44px;" +
    "border-radius:50%;background:rgba(245,241,230,0.92);border:1px solid #d8d2c0;" +
    "box-shadow:0 2px 10px rgba(43,42,38,0.18);cursor:pointer;display:flex;align-items:center;" +
    "justify-content:center;font-size:19px;user-select:none;-webkit-user-select:none;transition:transform .25s;";
  btn.textContent = "🔇";
  document.body.appendChild(btn);
  btn.addEventListener("mouseenter", function () { btn.style.transform = "scale(1.12)"; });
  btn.addEventListener("mouseleave", function () { btn.style.transform = "scale(1)"; });

  function setUI(on) {
    btn.textContent = on ? "🎵" : "🔇";
    btn.style.borderColor = on ? "#b53d2e" : "#d8d2c0";
    btn.style.boxShadow = on ? "0 0 14px rgba(181,61,46,0.45)" : "0 2px 10px rgba(43,42,38,0.18)";
    // 播放中的呼吸动画
    btn.style.animation = on ? "bgmBreath 2.4s ease-in-out infinite" : "none";
  }

  function restoreTime() {
    try {
      var t = parseFloat(localStorage.getItem(KEY_T) || "0");
      if (t > 0 && t < audio.duration - 2) audio.currentTime = t;
    } catch (e) {}
  }

  function start() {
    restoreTime();
    var p = audio.play();
    if (p && p.catch) p.catch(function (e) {
      try { window._bgmErr = e.name + ": " + e.message; } catch (x) {}
    });
  }

  var playing = false;
  btn.addEventListener("click", function () {
    if (audio.paused) {
      try { localStorage.setItem(KEY_ON, "1"); } catch (e) {}
      start();
    } else {
      try { localStorage.setItem(KEY_ON, "0"); } catch (e) {}
      audio.pause();
    }
  });
  audio.addEventListener("play", function () { playing = true; setUI(true); });
  audio.addEventListener("pause", function () { playing = false; setUI(false); });

  // 记忆开启时：首次交互自动起播（绕过 autoplay 限制的正确姿势）
  var wanted = false;
  try { wanted = localStorage.getItem(KEY_ON) === "1"; } catch (e) {}
  if (wanted) {
    var kick = function () {
      document.removeEventListener("pointerdown", kick);
      document.removeEventListener("keydown", kick);
      if (audio.paused) { try { localStorage.setItem(KEY_ON, "1"); } catch (e) {} start(); }
    };
    document.addEventListener("pointerdown", kick);
    document.addEventListener("keydown", kick);
  }

  // 呼吸动画样式（注入一次）
  var st = document.createElement("style");
  st.textContent = "@keyframes bgmBreath{0%,100%{box-shadow:0 0 10px rgba(181,61,46,0.35)}" +
    "50%{box-shadow:0 0 18px rgba(181,61,46,0.65)}}";
  document.head.appendChild(st);
})();
