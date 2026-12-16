// 首帧壁纸：在 JS bundle 加载前，用上次保存的壁纸快照（渐变或极小缩略图）铺底，
// 消除新标签页白屏。独立文件而非内联脚本，以满足 MV3 的 CSP。
(function () {
  try {
    var raw = localStorage.getItem('lifetab:snapshot');
    if (!raw) return;
    var snap = JSON.parse(raw);
    var root = document.documentElement;
    if (snap.bg) {
      root.style.background = snap.bg;
      root.style.backgroundSize = 'cover';
      root.style.backgroundPosition = 'center';
    }
    if (snap.theme) root.setAttribute('data-theme', snap.theme);
  } catch (e) {
    /* 快照失败不影响主流程 */
  }
})();
