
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
   ・中央に近づくほど滑らかに拡大
   ・中央に到達した瞬間に最大倍率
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
     自動スクロール速度

     5アイコンが一巡する秒数
     小さいほど速くなる
  */
  const LOOP_SECONDS = 22;

  /*
     ドットを押した際の移動時間
     単位：ミリ秒
  */
  const DOT_MOVE_DURATION = 420;

  /*
     指で動かしたと判定する距離
     単位：px
  */
  const DRAG_THRESHOLD = 7;

  /*
     ページ遷移のフェード時間
     単位：秒
  */
  const FADE_DURATION = 0.2;

  /* ========================================
     アイコン拡大設定

     中央から離れた位置：0.88倍
     中央に到達した位置：1.00倍

     中央までの距離に応じて
     連続的に変化させる
  ======================================== */

  const MIN_SCALE = 0.88;
  const MAX_SCALE = 1.00;

  const MIN_OPACITY = 0.72;
  const MAX_OPACITY = 1.00;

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

  // カード幅
  let cardWidth = 0;

  // カード幅＋間隔
  let step = 0;

  // 5アイコンで一巡する距離
  let loopWidth = 0;

  // 現在のスクロール位置
  let offset = 0;

  // 前回のフレーム時刻
  let lastFrameTime = null;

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

  // 現在の中央アイコン
  let activeIndex = -1;

  // ドットによる移動アニメーション
  let dotAnimation = null;

  // カード要素の一覧
  let cards = [];

  // ドット要素の一覧
  let dots = [];

  /* ========================================
     インデックスを0～4に循環
  ======================================== */

  function wrapIndex(index) {
    return (index % TOTAL + TOTAL) % TOTAL;
  }

  /* ========================================
     アイコンカード作成
  ======================================== */

  function createCard(item, itemIndex, copyIndex) {
    const link = document.createElement("a");

    link.className = "home-carousel-card";
    link.href = item.href;

    link.dataset.carouselId = item.id;
    link.dataset.itemIndex = String(itemIndex);
    link.dataset.copyIndex = String(copyIndex);

    link.setAttribute(
      "aria-label",
      `${item.label}のランキングを見る`
    );

    link.draggable = false;

    /* アイコン画像 */

    const image = document.createElement("img");

    image.src = item.image;
    image.alt = item.label;
    image.className = "home-carousel-icon";
    image.draggable = false;

    link.appendChild(image);

    return link;
  }

  /* ========================================
     5アイコンを3セット生成

     5 × 3 = 15枚

     中央セットを表示することで
     無限ループを実現
  ======================================== */

  function createCards() {
    const fragment =
      document.createDocumentFragment();

    for (let copyIndex = 0; copyIndex < 3; copyIndex++) {
      ITEMS.forEach((item, itemIndex) => {
        fragment.appendChild(
          createCard(item, itemIndex, copyIndex)
        );
      });
    }

    track.replaceChildren(fragment);

    cards = Array.from(
      track.querySelectorAll(".home-carousel-card")
    );
  }

  /* ========================================
     5つのドットを作成
  ======================================== */

  function createDots() {
    const fragment =
      document.createDocumentFragment();

    ITEMS.forEach((item, index) => {
      const dot = document.createElement("button");

      dot.type = "button";
      dot.className = "home-carousel-dot";

      dot.dataset.index = String(index);

      dot.setAttribute(
        "aria-label",
        `${item.label}を中央に表示`
      );

      dot.addEventListener("click", () => {
        moveToItem(index);
      });

      fragment.appendChild(dot);
    });

    dotsContainer.replaceChildren(fragment);

    dots = Array.from(
      dotsContainer.querySelectorAll(".home-carousel-dot")
    );
  }

  /* ========================================
     カード幅・間隔を取得

     offsetWidthを使うことで
     CSSのscaleによる拡大の影響を受けず
     本来のカード幅を計測できる
  ======================================== */

  function measureStep() {
    const firstCard = cards[0];

    if (!firstCard) {
      return;
    }

    cardWidth = firstCard.offsetWidth;

    const styles = window.getComputedStyle(track);

    const gap =
      parseFloat(styles.columnGap) || 0;

    step = cardWidth + gap;

    loopWidth = step * TOTAL;
  }

  /* ========================================
     スクロール位置の正規化

     中央セット付近の位置に戻す

     アイコンの並びは同一なので
     見た目は途切れない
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
     トラック位置の更新
  ======================================== */

  function updateTrackPosition() {
    track.style.transform =
      `translate3d(${-offset}px, 0, 0)`;
  }

  /* ========================================
     中央カードとドットを更新

     ★今回の重要な修正★

     以前：
       最も近いカードに変わった時点で
       突然大きくなる

     今回：
       各カードの中央と表示領域の中央の
       距離を毎フレーム計算する

       中央に近づくほど拡大
       中央に到達した瞬間に最大
       通過すると徐々に縮小
  ======================================== */

  function updateActiveItem() {
    if (step <= 0) {
      return;
    }

    /* ========================================
       表示領域の中央位置
    ======================================== */

    const viewportCenter =
      viewport.clientWidth / 2;

    let closestIndex = 0;
    let closestDistance = Infinity;

    /* ========================================
       すべてのカードの距離を計算
    ======================================== */

    cards.forEach((card, index) => {
      /*
         カードの中央位置

         index * step
           → カードの元の横位置

         - offset
           → スクロール分を補正

         + cardWidth / 2
           → カードの中央に変換
      */

      const cardCenter =
        index * step -
        offset +
        cardWidth / 2;

      /*
         表示領域の中央との距離
      */

      const distance = Math.abs(
        cardCenter - viewportCenter
      );

      /*
         中央への近さ

         中央にいる：1
         1カード分離れている：0

         0～1の範囲に制限
      */

      const proximity = Math.max(
        0,
        1 - distance / step
      );

      /* ========================================
         拡大率を距離から計算

         中央から遠い：0.88
         中央：1.00

         この計算を毎フレーム行う
      ======================================== */

      const scale =
        MIN_SCALE +
        (MAX_SCALE - MIN_SCALE) * proximity;

      /* ========================================
         透明度も連動

         中央から遠い：0.72
         中央：1.00
      ======================================== */

      const opacity =
        MIN_OPACITY +
        (MAX_OPACITY - MIN_OPACITY) * proximity;

      /* ========================================
         CSS変数を更新

         CSS側のtransformとopacityに反映
      ======================================== */

      card.style.setProperty(
        "--card-scale",
        scale.toFixed(4)
      );

      card.style.setProperty(
        "--card-opacity",
        opacity.toFixed(4)
      );

      /* ========================================
         最も中央に近いカードを記録
      ======================================== */

      if (distance < closestDistance) {
        closestDistance = distance;
        closestIndex = index;
      }

      /* ========================================
         画面外のカードを
         Tabキー操作対象から除外
      ======================================== */

      const visible = (
        cardCenter > -cardWidth / 2 &&
        cardCenter <
          viewport.clientWidth + cardWidth / 2
      );

      card.tabIndex = visible ? 0 : -1;

      if (visible) {
        card.removeAttribute("aria-hidden");
      } else {
        card.setAttribute(
          "aria-hidden",
          "true"
        );
      }
    });

    /* ========================================
       中央に最も近いカードの枠線を強調

       拡大率の計算とは独立しているため
       枠線が切り替わっても
       サイズは急に変わらない
    ======================================== */

    cards.forEach((card, index) => {
      card.classList.toggle(
        "is-center",
        index === closestIndex
      );
    });

    /* ========================================
       中央カードに対応するドット
    ======================================== */

    const centerIndex = wrapIndex(closestIndex);

    if (activeIndex !== centerIndex) {
      activeIndex = centerIndex;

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
  }

  /* ========================================
     描画処理
  ======================================== */

  function render() {
    updateTrackPosition();
    updateActiveItem();
  }

  /* ========================================
     ドットを押した際の移動

     指定したアイコンを中央に表示する
     最短距離で移動
  ======================================== */

  function moveToItem(index) {
    if (
      isNavigating ||
      isDragging ||
      step <= 0
    ) {
      return;
    }

    const targetIndex = wrapIndex(index);

    const now = performance.now();

    /* ========================================
       中央表示に必要な位置を計算

       中央カードの位置は
       左端から1枚分進んだ位置
    ======================================== */

    let targetOffset =
      (TOTAL + targetIndex - 1) * step;

    targetOffset = normalizeOffset(
      targetOffset
    );

    /* ========================================
       円環上で最短移動距離を計算
    ======================================== */

    let difference =
      targetOffset - offset;

    if (difference > loopWidth / 2) {
      difference -= loopWidth;
    }

    if (difference < -loopWidth / 2) {
      difference += loopWidth;
    }

    /* ========================================
       動きを減らす設定の場合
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
     ドット操作用のイージング

     自動スクロールには使用しない
  ======================================== */

  function easeInOut(progress) {
    return progress * progress *
      (3 - 2 * progress);
  }

  /* ========================================
     自動スクロール

     一定速度で左方向に移動
  ======================================== */

  function animate(timestamp) {
    if (lastFrameTime === null) {
      lastFrameTime = timestamp;
    }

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

      const eased = easeInOut(progress);

      offset = normalizeOffset(
        dotAnimation.startOffset +
        dotAnimation.distance * eased
      );

      if (progress >= 1) {
        dotAnimation = null;
      }

    /* ========================================
       通常の自動スクロール
    ======================================== */

    } else if (
      !isDragging &&
      !isNavigating &&
      !reduceMotion &&
      !document.hidden
    ) {
      const speed =
        loopWidth / LOOP_SECONDS;

      offset += speed * deltaSeconds;

      offset = normalizeOffset(offset);
    }

    render();

    requestAnimationFrame(animate);
  }

  /* ========================================
     ドラッグ開始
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

     指を離した位置から
     自動スクロールを再開
  ======================================== */

  function finishDragging(event) {
    if (
      !isDragging ||
      pointerId !== event.pointerId
    ) {
      return;
    }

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
     画像の標準ドラッグを防止
  ======================================== */

  track.addEventListener(
    "dragstart",
    event => {
      event.preventDefault();
    }
  );

  /* ========================================
     アイコンをタップした際の遷移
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

      /* スワイプ直後は遷移しない */

      if (
        performance.now() <
        suppressClickUntil
      ) {
        event.preventDefault();
        return;
      }

      /* 修飾キー操作は通常動作 */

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

      /* GSAPがなければ通常遷移 */

      if (
        !hasGSAP ||
        !pageWrapper ||
        reduceMotion
      ) {
        window.location.href = destination;
        return;
      }

      /* フェードアウトして遷移 */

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

     現在のカード位置の割合を維持
  ======================================== */

  function handleResize() {
    if (step <= 0) {
      measureStep();
      return;
    }

    const cardPosition = offset / step;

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
     ブラウザの戻る操作への対応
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

     左：温泉
     中央：ランキング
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

  requestAnimationFrame(animate);

});
