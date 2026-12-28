/* ========================================
   むうタビ！
   トップページの無限カルーセル

   ・5種類の観光タイプ
   ・3枚同時表示
   ・中央カードを強調
   ・無限ループ
   ・左右ボタン
   ・タッチスワイプ
   ・5つのページ表示ドット
   ・各ランキングページへのフェード遷移
======================================== */

document.addEventListener("DOMContentLoaded", () => {
  "use strict";

  /* ========================================
     5種類のアイコンと遷移先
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
     HTML要素の取得
  ======================================== */

  const carousel =
    document.getElementById("home-carousel");

  const viewport =
    document.getElementById("home-carousel-viewport");

  const track =
    document.getElementById("home-carousel-track");

  const prevButton =
    document.getElementById("home-carousel-prev");

  const nextButton =
    document.getElementById("home-carousel-next");

  const dotsContainer =
    document.getElementById("home-carousel-dots");

  const pageWrapper =
    document.querySelector(".page-wrapper");

  if (
    !carousel ||
    !viewport ||
    !track ||
    !prevButton ||
    !nextButton ||
    !dotsContainer
  ) {
    return;
  }

  /* ========================================
     設定
  ======================================== */

  const TOTAL = ITEMS.length;

  // 初期選択：ランキング
  let currentIndex = 0;

  // スライド中フラグ
  let isSliding = false;

  // ページ遷移中フラグ
  let isNavigating = false;

  // スワイプ直後のクリックを無効化
  let suppressClickUntil = 0;

  // ポインター操作
  let pointerStartX = null;
  let pointerDeltaX = 0;
  let pointerId = null;
  let hasDragged = false;

  // 1カード分の移動量
  let step = 0;

  // GSAP
  const hasGSAP =
    typeof window.gsap !== "undefined";

  const reduceMotion =
    window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

  const SLIDE_DURATION = 300;

  /* ========================================
     インデックスを循環させる

     例：
     -1 → 4
      5 → 0
  ======================================== */

  function wrapIndex(index) {
    return (index % TOTAL + TOTAL) % TOTAL;
  }

  /* ========================================
     カード生成
  ======================================== */

  function createCard(item, relativeIndex) {
    const link = document.createElement("a");

    link.className = "home-carousel-card";
    link.href = item.href;

    link.setAttribute(
      "aria-label",
      `${item.label}のランキングを見る`
    );

    link.dataset.carouselId = item.id;

    /* ========================================
       中央カードを強調
    ======================================== */

    if (relativeIndex === 0) {
      link.classList.add("is-center");
    }

    /* ========================================
       画面外のカードを
       Tabキー操作の対象から除外
    ======================================== */

    if (
      relativeIndex < -1 ||
      relativeIndex > 1
    ) {
      link.tabIndex = -1;
      link.setAttribute("aria-hidden", "true");
    }

    /* ========================================
       アイコン画像
    ======================================== */

    const image = document.createElement("img");

    image.src = item.image;
    image.alt = item.label;

    image.className = "home-carousel-icon";
    image.draggable = false;

    link.appendChild(image);

    return link;
  }

  /* ========================================
     7枚のカードを構築

     現在の中央カードを基準に

     -3 -2 -1 [0] +1 +2 +3

     の7枚を生成する。

     画面に見えるのは
     -1 0 +1 の3枚。
  ======================================== */

  function renderCards() {
    const fragment =
      document.createDocumentFragment();

    for (let offset = -3; offset <= 3; offset++) {
      const index = wrapIndex(
        currentIndex + offset
      );

      const item = ITEMS[index];

      const card = createCard(
        item,
        offset
      );

      fragment.appendChild(card);
    }

    track.replaceChildren(fragment);

    updateStep();

    /* ========================================
       初期位置

       7枚中、中央3枚が
       表示される位置
    ======================================== */

    setTrackTransition(false);

    setTrackPosition(-2 * step);

    /* ========================================
       次の描画フレームから
       アニメーション可能にする
    ======================================== */

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setTrackTransition(true);
      });
    });

    updateDots();
  }

  /* ========================================
     カード幅＋隙間を取得
  ======================================== */

  function updateStep() {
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
  }

  /* ========================================
     トラックの移動
  ======================================== */

  function setTrackPosition(x) {
    track.style.transform =
      `translate3d(${x}px, 0, 0)`;
  }

  /* ========================================
     トラックのアニメーション
  ======================================== */

  function setTrackTransition(enabled) {
    if (!enabled || reduceMotion) {
      track.style.transition = "none";
      return;
    }

    track.style.transition =
      `transform ${SLIDE_DURATION}ms ease`;
  }

  /* ========================================
     ページ表示ドットを生成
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
        goToIndex(index);
      });

      fragment.appendChild(dot);
    });

    dotsContainer.replaceChildren(fragment);

    updateDots();
  }

  /* ========================================
     ドットの選択状態
  ======================================== */

  function updateDots() {
    const dots =
      dotsContainer.querySelectorAll(
        ".home-carousel-dot"
      );

    dots.forEach((dot, index) => {
      const active =
        index === currentIndex;

      dot.classList.toggle(
        "is-active",
        active
      );

      dot.setAttribute(
        "aria-current",
        active ? "true" : "false"
      );
    });
  }

  /* ========================================
     カルーセルを1枚移動

     direction:
       1  → 次へ
      -1  → 前へ
  ======================================== */

  function slide(direction, initialDelta = 0) {
    if (isSliding || isNavigating) {
      return;
    }

    isSliding = true;

    const targetX =
      (-2 - direction) * step;

    /* ========================================
       動きを減らす設定なら即時切り替え
    ======================================== */

    if (reduceMotion) {
      currentIndex = wrapIndex(
        currentIndex + direction
      );

      renderCards();

      isSliding = false;
      return;
    }

    /* ========================================
       現在の位置から次の位置へ移動
    ======================================== */

    setTrackTransition(true);

    setTrackPosition(targetX);

    /* ========================================
       スライド完了後、
       中央のカードを基準に再構築

       これで無限ループになる
    ======================================== */

    let finished = false;

    const complete = () => {
      if (finished) {
        return;
      }

      finished = true;

      track.removeEventListener(
        "transitionend",
        onEnd
      );

      currentIndex = wrapIndex(
        currentIndex + direction
      );

      renderCards();

      isSliding = false;
    };

    const onEnd = event => {
      if (
        event.target === track &&
        event.propertyName === "transform"
      ) {
        complete();
      }
    };

    track.addEventListener(
      "transitionend",
      onEnd
    );

    // transitionendが発生しない場合への対策
    window.setTimeout(
      complete,
      SLIDE_DURATION + 80
    );
  }

  /* ========================================
     次へ
  ======================================== */

  function next() {
    slide(1);
  }

  /* ========================================
     前へ
  ======================================== */

  function previous() {
    slide(-1);
  }

  /* ========================================
     指定のアイコンに移動

     ドット選択用
  ======================================== */

  function goToIndex(index) {
    if (
      isSliding ||
      isNavigating ||
      currentIndex === index
    ) {
      return;
    }

    const forward =
      (index - currentIndex + TOTAL) % TOTAL;

    const backward =
      (currentIndex - index + TOTAL) % TOTAL;

    /* ========================================
       最短方向へ移動

       複数枚離れている場合は
       対象カードを中央として再描画
    ======================================== */

    if (forward === 1) {
      next();
      return;
    }

    if (backward === 1) {
      previous();
      return;
    }

    currentIndex = index;

    renderCards();
  }

  /* ========================================
     左右ボタン
  ======================================== */

  prevButton.addEventListener(
    "click",
    previous
  );

  nextButton.addEventListener(
    "click",
    next
  );

  /* ========================================
     ポインター操作開始

     スマートフォンの指操作にも対応
  ======================================== */

  viewport.addEventListener(
    "pointerdown",
    event => {
      if (
        isSliding ||
        isNavigating
      ) {
        return;
      }

      if (
        event.pointerType === "mouse" &&
        event.button !== 0
      ) {
        return;
      }

      pointerId = event.pointerId;
      pointerStartX = event.clientX;
      pointerDeltaX = 0;
      hasDragged = false;
    }
  );

  /* ========================================
     横方向へのドラッグ
  ======================================== */

  viewport.addEventListener(
    "pointermove",
    event => {
      if (
        pointerStartX === null ||
        pointerId !== event.pointerId ||
        isSliding
      ) {
        return;
      }

      const delta =
        event.clientX - pointerStartX;

      pointerDeltaX = delta;

      if (Math.abs(delta) < 6) {
        return;
      }

      hasDragged = true;

      /* ========================================
         指の移動に合わせて少し動かす
      ======================================== */

      const limitedDelta = Math.max(
        -step,
        Math.min(step, delta)
      );

      setTrackTransition(false);

      setTrackPosition(
        -2 * step + limitedDelta
      );
    }
  );

  /* ========================================
     スワイプ終了
  ======================================== */

  function finishSwipe(event) {
    if (
      pointerStartX === null ||
      pointerId !== event.pointerId
    ) {
      return;
    }

    const delta = pointerDeltaX;

    pointerStartX = null;
    pointerDeltaX = 0;
    pointerId = null;

    /* ========================================
       クリックと誤認しないための処理
    ======================================== */

    if (hasDragged) {
      suppressClickUntil =
        Date.now() + 400;
    }

    hasDragged = false;

    /* ========================================
       一定距離以上なら切り替え
    ======================================== */

    const threshold = Math.min(
      45,
      step * 0.3
    );

    if (Math.abs(delta) >= threshold) {
      if (delta < 0) {
        next();
      } else {
        previous();
      }

      return;
    }

    /* ========================================
       距離が短い場合は元に戻す
    ======================================== */

    setTrackTransition(true);

    setTrackPosition(
      -2 * step
    );
  }

  viewport.addEventListener(
    "pointerup",
    finishSwipe
  );

  viewport.addEventListener(
    "pointercancel",
    finishSwipe
  );

  /* ========================================
     カードから各ページへ遷移

     動的に生成されるカードも
     イベント委譲で対応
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
         スワイプ直後はクリックしない
      ======================================== */

      if (
        Date.now() < suppressClickUntil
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

      if (isNavigating || isSliding) {
        event.preventDefault();
        return;
      }

      event.preventDefault();

      isNavigating = true;

      const destination = card.href;

      /* ========================================
         GSAPがない場合は通常遷移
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
        duration: 0.2,
        ease: "power1.inOut",
        onComplete: () => {
          window.location.href = destination;
        }
      });
    }
  );

  /* ========================================
     画面幅変更への対応
  ======================================== */

  window.addEventListener(
    "resize",
    () => {
      if (isSliding) {
        return;
      }

      updateStep();

      setTrackTransition(false);

      setTrackPosition(
        -2 * step
      );

      requestAnimationFrame(() => {
        setTrackTransition(true);
      });
    }
  );

  /* ========================================
     ブラウザの戻る操作
  ======================================== */

  window.addEventListener(
    "pageshow",
    event => {
      if (!event.persisted) {
        return;
      }

      isNavigating = false;
      isSliding = false;

      renderCards();

      if (hasGSAP && pageWrapper) {
        gsap.killTweensOf(pageWrapper);

        gsap.set(pageWrapper, {
          clearProps: "opacity"
        });
      }
    }
  );

  /* ========================================
     初期化
  ======================================== */

  createDots();
  renderCards();

});
