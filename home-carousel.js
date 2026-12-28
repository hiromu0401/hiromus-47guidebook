
/* ========================================
   むうタビ！
   自動スクロール無限カルーセル

   ・5種類のアイコン
   ・3アイコン同時表示
   ・一定速度で左方向に自動移動
   ・指で左右にドラッグ可能
   ・ドラッグ終了後に自動再開
   ・5つのページ表示ドット
   ・ドットからアイコン選択
   ・中央のアイコンを強調
   ・各ランキングページへフェード遷移
======================================== */

document.addEventListener("DOMContentLoaded", () => {
  "use strict";

  /* ========================================
     5種類のアイコン

     配列の順番がスクロール順になる
  ======================================== */

  const ITEMS = [
    {
      id: "ranking",
      label: "ランキング",
      image: "./images/ランキングタイプアイコン.png",
      href: "./ranking.html"
    },
    {
      id: "nature",
      label: "自然",
      image: "./images/自然タイプアイコン.png",
      href: "./ranking.html?type=nature"
    },
    {
      id: "facility",
      label: "施設",
      image: "./images/施設タイプアイコン.png",
      href: "./ranking.html?type=facility"
    },
    {
      id: "culture",
      label: "歴史・文化",
      image: "./images/歴史・文化タイプアイコン.png",
      href: "./ranking.html?type=culture"
    },
    {
      id: "onsen",
      label: "温泉",
      image: "./images/温泉タイプアイコン.png",
      href: "./ranking.html?type=onsen"
    }
  ];

  /* ========================================
     HTML要素
  ======================================== */

  const carousel =
    document.getElementById("home-carousel");

  const viewport =
    document.getElementById("home-carousel-viewport");

  const track =
    document.getElementById("home-carousel-track");

  const dotsContainer =
    document.getElementById("home-carousel-dots");

  const pageWrapper =
    document.querySelector(".page-wrapper");

  if (
    !carousel ||
    !viewport ||
    !track ||
    !dotsContainer
  ) {
    return;
  }

  /* ========================================
     基本設定
  ======================================== */

  const TOTAL = ITEMS.length;

  /*
     自動スクロールの速度

     5アイコンが1周する秒数
     数値を小さくすると速くなる

     例：
       15 → 速い
       22 → 標準
       30 → ゆっくり
  */
  const LOOP_SECONDS = 22;

  /*
     ドットを押したときの
     移動アニメーション時間
  */
  const DOT_MOVE_DURATION = 420;

  /*
     指で動かしたと判定する距離
  */
  const DRAG_THRESHOLD = 7;

  /*
     ページ遷移のフェード時間
  */
  const FADE_DURATION = 0.2;

  /* ========================================
     アニメーション対応状況
  ======================================== */

  const hasGSAP =
    typeof window.gsap !== "undefined";

  const reduceMotion =
    window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

  /* ========================================
     状態管理
  ======================================== */

  // カード幅＋間隔
  let step = 0;

  // 5アイコンで1周する距離
  let loopWidth = 0;

  // 現在の横移動量
  let offset = 0;

  // 最後のフレーム時刻
  let lastFrameTime = null;

  // requestAnimationFrame
  let animationFrameId = null;

  // ドラッグ操作
  let isDragging = false;
  let pointerId = null;
  let pointerStartX = 0;
  let pointerStartOffset = 0;
  let hasDragged = false;

  // スワイプ直後の誤タップ防止
  let suppressClickUntil = 0;

  // ページ遷移中
  let isNavigating = false;

  // 現在中央に近いアイコン
  let activeIndex = -1;

  // ドット操作による移動アニメーション
  let dotAnimation = null;

  /* ========================================
     インデックスを0～4に循環
  ======================================== */

  function wrapIndex(index) {
    return (
      (index % TOTAL) + TOTAL
    ) % TOTAL;
  }

  /* ========================================
     アイコンカードを作成
  ======================================== */

  function createCard(item, copyIndex) {
    const link =
      document.createElement("a");

    link.className =
      "home-carousel-card";

    link.href = item.href;

    link.dataset.carouselId = item.id;

    link.dataset.itemIndex =
      String(ITEMS.indexOf(item));

    link.dataset.copyIndex =
      String(copyIndex);

    link.setAttribute(
      "aria-label",
      `${item.label}のランキングを見る`
    );

    link.draggable = false;

    /* ========================================
       アイコン画像
    ======================================== */

    const image =
      document.createElement("img");

    image.src = item.image;
    image.alt = item.label;

    image.className =
      "home-carousel-icon";

    image.draggable = false;

    link.appendChild(image);

    return link;
  }

  /* ========================================
     5アイコンを3セット生成

     5 × 3 = 15枚

     同じ画像が繰り返されることで
     スクロールが途切れなくなる
  ======================================== */

  function createCards() {
    const fragment =
      document.createDocumentFragment();

    for (
      let copyIndex = 0;
      copyIndex < 3;
      copyIndex++
    ) {
      ITEMS.forEach(item => {
        fragment.appendChild(
          createCard(item, copyIndex)
        );
      });
    }

    track.replaceChildren(fragment);
  }

  /* ========================================
     ドットを5つ作成
  ======================================== */

  function createDots() {
    const fragment =
      document.createDocumentFragment();

    ITEMS.forEach((item, index) => {
      const dot =
        document.createElement("button");

      dot.type = "button";
      dot.className =
        "home-carousel-dot";

      dot.dataset.index = String(index);

      dot.setAttribute(
        "aria-label",
        `${item.label}を中央に表示`
      );

      dot.addEventListener(
        "click",
        () => {
          moveToItem(index);
        }
      );

      fragment.appendChild(dot);
    });

    dotsContainer.replaceChildren(fragment);
  }

  /* ========================================
     1枚分の横幅を取得

     カードの幅とgapから計算
  ======================================== */

  function measureStep() {
    const card = track.querySelector(
      ".home-carousel-card"
    );

    if (!card) {
      return;
    }

    const cardWidth =
      card.getBoundingClientRect().width;

    const styles =
      window.getComputedStyle(track);

    const gap =
      parseFloat(styles.columnGap) || 0;

    step = cardWidth + gap;

    loopWidth = step * TOTAL;
  }

  /* ========================================
     スクロール位置の正規化

     中央セット付近の範囲に保つ

     表示されるアイコンの並びは
     座標を戻しても変わらない
  ======================================== */

  function normalizeOffset(value) {
    if (loopWidth <= 0) {
      return value;
    }

    const minimum = loopWidth;
    const maximum = loopWidth * 2;

    while (value >= maximum) {
      value -= loopWidth;
    }

    while (value < minimum) {
      value += loopWidth;
    }

    return value;
  }

  /* ========================================
     トラックを表示位置に移動
  ======================================== */

  function updateTrackPosition() {
    track.style.transform =
      `translate3d(${-offset}px, 0, 0)`;
  }

  /* ========================================
     現在の中央アイコンを判定

     表示領域の中央に最も近い
     カードを選択する
  ======================================== */

  function getCenterIndex() {
    if (step <= 0) {
      return 0;
    }

    /*
       offset / step
         → 左端のカード位置

       +1
         → 3枚表示の中央カード
    */

    const centerPosition =
      Math.round(offset / step + 1);

    return wrapIndex(centerPosition);
  }

  /* ========================================
     中央カードとドットの表示を更新
  ======================================== */

  function updateActiveItem() {
    if (step <= 0) {
      return;
    }

    const centerIndex =
      getCenterIndex();

    /*
       選択中のアイコンが変わらなければ
       DOMの更新は行わない
    */
    if (activeIndex === centerIndex) {
      return;
    }

    activeIndex = centerIndex;

    /* ========================================
       中央カードを強調

       中央に最も近い1枚だけを
       is-centerにする
    ======================================== */

    const cards = Array.from(
      track.querySelectorAll(
        ".home-carousel-card"
      )
    );

    const centerPosition =
      Math.round(offset / step + 1);

    cards.forEach((card, index) => {
      const isCenter =
        index === centerPosition;

      card.classList.toggle(
        "is-center",
        isCenter
      );

      /*
         見えていないカードは
         キーボード操作対象から外す
      */
      const isVisible =
        index >= centerPosition - 1 &&
        index <= centerPosition + 1;

      card.tabIndex =
        isVisible ? 0 : -1;

      if (isVisible) {
        card.removeAttribute(
          "aria-hidden"
        );
      } else {
        card.setAttribute(
          "aria-hidden",
          "true"
        );
      }
    });

    /* ========================================
       ドットの更新
    ======================================== */

    const dots =
      dotsContainer.querySelectorAll(
        ".home-carousel-dot"
      );

    dots.forEach((dot, index) => {
      const selected =
        index === centerIndex;

      dot.classList.toggle(
        "is-active",
        selected
      );

      dot.setAttribute(
        "aria-current",
        selected ? "true" : "false"
      );
    });
  }

  /* ========================================
     スクロール位置の描画
  ======================================== */

  function render() {
    updateTrackPosition();
    updateActiveItem();
  }

  /* ========================================
     ドットを押した場合の移動

     指定されたアイコンが
     中央に来る位置へ移動する

     無限ループのため
     近い方向へ移動する
  ======================================== */

  function moveToItem(index) {
    if (
      isNavigating ||
      isDragging ||
      step <= 0
    ) {
      return;
    }

    const targetIndex =
      wrapIndex(index);

    const now = performance.now();

    /*
       中央に表示したいアイコンの
       基準位置を計算する
    */
    let targetOffset =
      (TOTAL + targetIndex - 1) * step;

    targetOffset =
      normalizeOffset(targetOffset);

    /*
       5アイコンの円環上で
       最短の移動距離を計算
    */
    let difference =
      targetOffset - offset;

    if (difference > loopWidth / 2) {
      difference -= loopWidth;
    }

    if (difference < -loopWidth / 2) {
      difference += loopWidth;
    }

    /* ========================================
       動きを減らす設定なら即座に移動
    ======================================== */

    if (reduceMotion) {
      offset = normalizeOffset(
        offset + difference
      );

      dotAnimation = null;
      render();
      return;
    }

    /* ========================================
       なめらかな移動
    ======================================== */

    dotAnimation = {
      startTime: now,
      startOffset: offset,
      distance: difference,
      duration: DOT_MOVE_DURATION
    };
  }

  /* ========================================
     イージング

     ドット操作時だけ使用

     自動スクロールは
     常に一定速度
  ======================================== */

  function easeInOut(progress) {
    return progress * progress *
      (3 - 2 * progress);
  }

  /* ========================================
     自動スクロール処理

     requestAnimationFrameで
     毎フレーム位置を更新する
  ======================================== */

  function animate(timestamp) {
    if (lastFrameTime === null) {
      lastFrameTime = timestamp;
    }

    /*
       前フレームからの経過時間

       タブ復帰時などに
       大きく飛ばないよう制限
    */
    const deltaSeconds = Math.min(
      (timestamp - lastFrameTime) / 1000,
      0.05
    );

    lastFrameTime = timestamp;

    /* ========================================
       ドット操作中
    ======================================== */

    if (dotAnimation) {
      const elapsed =
        timestamp - dotAnimation.startTime;

      const progress = Math.min(
        elapsed / dotAnimation.duration,
        1
      );

      const eased =
        easeInOut(progress);

      offset = normalizeOffset(
        dotAnimation.startOffset +
        dotAnimation.distance * eased
      );

      if (progress >= 1) {
        dotAnimation = null;
      }

    /* ========================================
       通常の自動スクロール

       左方向へ一定速度で移動
    ======================================== */

    } else if (
      !isDragging &&
      !isNavigating &&
      !reduceMotion &&
      !document.hidden
    ) {
      /*
         5アイコンがLOOP_SECONDS秒で
         1周する速度

         px / 秒
      */
      const speed =
        loopWidth / LOOP_SECONDS;

      /*
         左方向へ進むため
         offsetを増加させる
      */
      offset += speed * deltaSeconds;

      offset = normalizeOffset(offset);
    }

    render();

    animationFrameId =
      requestAnimationFrame(animate);
  }

  /* ========================================
     指でのドラッグ開始
  ======================================== */

  viewport.addEventListener(
    "pointerdown",
    event => {

      if (isNavigating) {
        return;
      }

      if (
        event.pointerType === "mouse" &&
        event.button !== 0
      ) {
        return;
      }

      /*
         ドット操作による移動があれば中断
      */
      dotAnimation = null;

      isDragging = true;
      hasDragged = false;

      pointerId = event.pointerId;
      pointerStartX = event.clientX;
      pointerStartOffset = offset;

      viewport.classList.add(
        "is-dragging"
      );
    }
  );

  /* ========================================
     ドラッグ中の位置更新

     指を右に動かす
       → アイコンも右へ

     指を左に動かす
       → アイコンも左へ
  ======================================== */

  function handlePointerMove(event) {
    if (
      !isDragging ||
      pointerId !== event.pointerId
    ) {
      return;
    }

    const difference =
      event.clientX - pointerStartX;

    if (
      Math.abs(difference) >
      DRAG_THRESHOLD
    ) {
      hasDragged = true;
    }

    offset = normalizeOffset(
      pointerStartOffset - difference
    );

    render();
  }

  window.addEventListener(
    "pointermove",
    handlePointerMove
  );

  /* ========================================
     ドラッグ終了
  ======================================== */

  function finishDragging(event) {
    if (
      !isDragging ||
      pointerId !== event.pointerId
    ) {
      return;
    }

    /*
       ドラッグ後のクリック誤判定を防ぐ
    */
    if (hasDragged) {
      suppressClickUntil =
        performance.now() + 350;
    }

    isDragging = false;
    hasDragged = false;
    pointerId = null;

    viewport.classList.remove(
      "is-dragging"
    );

    /*
       offsetは現在位置のまま維持

       次のアニメーションフレームから
       自動スクロールを再開する
    */
  }

  window.addEventListener(
    "pointerup",
    finishDragging
  );

  window.addEventListener(
    "pointercancel",
    finishDragging
  );

  /* ========================================
     ブラウザ標準の画像ドラッグを防止
  ======================================== */

  track.addEventListener(
    "dragstart",
    event => {
      event.preventDefault();
    }
  );

  /* ========================================
     アイコンをタップしたときの遷移

     ランキング
       → ranking.html

     自然
       → ranking.html?type=nature

     施設
       → ranking.html?type=facility

     歴史・文化
       → ranking.html?type=culture

     温泉
       → ranking.html?type=onsen
  ======================================== */

  track.addEventListener(
    "click",
    event => {
      const card = event.target.closest(
        ".home-carousel-card"
      );

      if (!card) {
        return;
      }

      /* ========================================
         スワイプ直後の誤タップ防止
      ======================================== */

      if (
        performance.now() <
        suppressClickUntil
      ) {
        event.preventDefault();
        return;
      }

      if (
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey ||
        event.button !== 0
      ) {
        return;
      }

      if (isNavigating || isDragging) {
        event.preventDefault();
        return;
      }

      event.preventDefault();

      isNavigating = true;

      const destination = card.href;

      /* ========================================
         アニメーションなしの遷移
      ======================================== */

      if (
        !hasGSAP ||
        !pageWrapper ||
        reduceMotion
      ) {
        window.location.href = destination;
        return;
      }

      /* ========================================
         ページ全体をフェードアウト
      ======================================== */

      gsap.to(pageWrapper, {
        opacity: 0,
        duration: FADE_DURATION,
        ease: "power1.inOut",

        onComplete: () => {
          window.location.href = destination;
        }
      });
    }
  );

  /* ========================================
     画面幅変更時の対応

     横幅が変わっても
     中央のアイコンを維持する
  ======================================== */

  function handleResize() {
    if (step <= 0) {
      measureStep();
      return;
    }

    /*
       現在の位置を
       カード単位の割合で保存
    */
    const cardPosition =
      offset / step;

    measureStep();

    offset = normalizeOffset(
      cardPosition * step
    );

    dotAnimation = null;
    activeIndex = -1;

    render();
  }

  window.addEventListener(
    "resize",
    handleResize
  );

  /* ========================================
     bfcache復帰への対応
  ======================================== */

  window.addEventListener(
    "pageshow",
    event => {
      if (!event.persisted) {
        return;
      }

      isNavigating = false;
      isDragging = false;

      dotAnimation = null;
      lastFrameTime = null;

      viewport.classList.remove(
        "is-dragging"
      );

      if (hasGSAP && pageWrapper) {
        gsap.killTweensOf(pageWrapper);

        gsap.set(pageWrapper, {
          clearProps: "opacity"
        });
      }

      handleResize();
    }
  );

  /* ========================================
     初期化
  ======================================== */

  createCards();
  createDots();

  measureStep();

  /*
     初期状態

     ランキングが中央に来るよう設定

     左：温泉
     中：ランキング
     右：自然
  */

  if (step > 0) {
    offset = normalizeOffset(
      9 * step
    );
  }

  activeIndex = -1;
  render();

  /* ========================================
     アニメーション開始
  ======================================== */

  animationFrameId =
    requestAnimationFrame(animate);

});
