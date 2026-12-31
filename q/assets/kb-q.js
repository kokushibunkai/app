/* 国試分解 Web問題ページ 共通JS
   一覧ページの絞り込み処理を持ちます。
   以前あった「ページ端のオーバースクロールで前後の問題へ自動で移る処理」は廃止しました。
   今後、動きの追加・変更はこのファイル1つの差し替えで行います。 */
(function () {
  // ヘッダーの「国試分解アプリ」リンク：ボタン用の文言に差し替える（スタイルは kb-q.css 側。
  // リンク先は変えない。絞り込みUIのないページでも効くよう、冒頭で実行する）
  document.querySelectorAll('header nav a[href="https://kokushibunkai.com/"], header nav a[href="https://kokushibunkai.com/ce/"]').forEach(function (a) {
    a.classList.add('appbtn');
    a.textContent = 'アプリで解く（無料）';
  });

  // 回の移動チップ列：現在の回が中央付近に来るよう初期スクロール位置を調整
  document.querySelectorAll('.roundnav').forEach(function (nav) {
    var cur = nav.querySelector('.cur');
    if (!cur) return;
    var nr = nav.getBoundingClientRect();
    var cr = cur.getBoundingClientRect();
    nav.scrollLeft += cr.left - nr.left - (nav.clientWidth - cr.width) / 2;
  });

  // 年度（回）のプルダウン（選んだらその回の一覧ページへ移動）
  var roundSel = document.getElementById('kb-round');
  if (roundSel) {
    roundSel.addEventListener('change', function () {
      if (roundSel.value) location.href = roundSel.value;
    });
  }

  var root = document.getElementById('kb-filter');
  if (!root) return; // 絞り込みUIのないページでは何もしない

  var blocks = Array.prototype.slice.call(document.querySelectorAll('section.qblock'));
  var countEl = document.getElementById('kb-fcount');
  var noneEl = document.getElementById('kb-fnone');
  var state = { type: '', ap: '', cats: {} };

  function catSelected() {
    for (var k in state.cats) { if (state.cats[k]) return true; }
    return false;
  }

  function typeOk(bt) {
    if (state.type === '') return true;
    return bt === state.type;
  }

  function apply() {
    var useCat = catSelected();
    var n = 0;
    blocks.forEach(function (b) {
      var ok = typeOk(b.getAttribute('data-type'))
        && (state.ap === '' || b.getAttribute('data-ap') === state.ap)
        && (!useCat || !!state.cats[b.getAttribute('data-cat')]);
      b.classList.toggle('fhide', !ok);
      if (ok) n++;
    });
    // 見出し：後ろに表示中の問題が1つもなければ隠す
    var seq = Array.prototype.slice.call(
      document.querySelectorAll('h2.sec, h2.subsec, section.qblock'));
    seq.forEach(function (el) {
      if (el.tagName === 'H2') el.classList.add('fhide');
    });
    for (var i = 0; i < seq.length; i++) {
      var el = seq[i];
      if (el.tagName !== 'H2') continue;
      var isSec = el.classList.contains('sec');
      for (var j = i + 1; j < seq.length; j++) {
        var nx = seq[j];
        if (nx.tagName === 'H2' && (isSec ? nx.classList.contains('sec') : true)) break;
        if (nx.tagName !== 'H2' && !nx.classList.contains('fhide')) {
          el.classList.remove('fhide');
          break;
        }
      }
    }
    if (countEl) countEl.textContent = n;
    if (noneEl) noneEl.classList.toggle('fhide', n !== 0);
  }

  // 種別・午前午後（単一選択チップ）
  root.querySelectorAll('[data-fgroup]').forEach(function (group) {
    var key = group.getAttribute('data-fgroup');
    group.querySelectorAll('.fchip').forEach(function (chip) {
      chip.addEventListener('click', function () {
        group.querySelectorAll('.fchip').forEach(function (c) {
          c.classList.toggle('on', c === chip);
          c.setAttribute('aria-pressed', c === chip ? 'true' : 'false');
        });
        state[key] = chip.getAttribute('data-val');
        apply();
      });
    });
  });

  // 項目（複数選択可）：アプリと同じトグル開閉＋現在値表示
  var catBoxes = root.querySelectorAll('input[data-fcat]');
  var catCurrent = document.getElementById('kb-cat-current');
  function syncCatFace() {
    if (!catCurrent) return;
    var names = [];
    catBoxes.forEach(function (box) { if (box.checked) names.push(box.getAttribute('data-fcat')); });
    if (!names.length) catCurrent.textContent = 'すべて';
    else if (names.length === 1) catCurrent.textContent = names[0];
    else catCurrent.textContent = names[0] + '＋' + (names.length - 1);
  }
  function syncCats() {
    state.cats = {};
    catBoxes.forEach(function (box) {
      if (box.checked) state.cats[box.getAttribute('data-fcat')] = true;
    });
    syncCatFace();
  }
  catBoxes.forEach(function (box) {
    box.addEventListener('change', function () { syncCats(); apply(); });
  });
  var catToggle = document.getElementById('kb-cat-toggle');
  var catPanel = document.getElementById('kb-cat-panel');
  var catArrow = document.getElementById('kb-cat-arrow');
  if (catToggle && catPanel) {
    catToggle.addEventListener('click', function () {
      var open = catPanel.hidden;
      catPanel.hidden = !open;
      catToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (catArrow) catArrow.textContent = open ? '▴' : '▾';
    });
  }

  // リセット
  var resetBtn = document.getElementById('kb-freset');
  if (resetBtn) {
    resetBtn.addEventListener('click', function () {
      state.type = ''; state.ap = ''; state.cats = {};
      catBoxes.forEach(function (box) { box.checked = false; });
      syncCatFace();
      root.querySelectorAll('[data-fgroup]').forEach(function (group) {
        group.querySelectorAll('.fchip').forEach(function (c) {
          var on = c.getAttribute('data-val') === '';
          c.classList.toggle('on', on);
          c.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
      });
      apply();
    });
  }

  apply();
})();
