
/* ========================================
   47都道府県ガイド
   共通ページ遷移・アニメーション制御

   ・通常フェード遷移
   ・地方選択時の地図拡大
   ・観光タイプアイコンからランキングへ遷移
   ・おすすめ度からランキングへ遷移
   ・全国ランキング表示からランキングへ遷移
   ・ブラウザ戻る操作への対応
======================================== */

document.addEventListener("DOMContentLoaded", () => {
  "use strict";

  /* ========================================
     共通要素
  ======================================== */

  const pageWrapper =
    document.querySelector(".page-wrapper");

  const mainMap =
    document.getElementById("main-map");

  const zoomRegionLinks =
    document.querySelectorAll(
      ".zoom-region-link"
    );

  const hasGSAP =
    typeof window.gsap !== "undefined";

  /* ========================================
     共通アニメーション設定
  ======================================== */

  const FADE_DURATION = 0.2;
  const BUTTON_FADE_DURATION = 0.3;

  let isAnimating = false;

  /* ========================================
     アニメーション開始・終了管理
  ======================================== */

  function startAnimation() {
    isAnimating = true;

    document.body.classList.add(
      "is-animating"
    );
  }

  function resetAnimation() {
    isAnimating = false;

    document.body.classList.remove(
      "is-animating"
    );
  }

  /* ========================================
     ページ遷移
  ======================================== */

  function navigateTo(url) {
    window.location.href = url;
  }

  /* ========================================
     共通フェード遷移

     動的にリンク化した要素にも使用

     ・画面を0.2秒でフェードアウト
     ・アニメーション終了後に遷移
     ・二重操作を防止
  ======================================== */

  function fadeNavigateTo(destination) {
    if (isAnimating) {
      return;
    }

    startAnimation();

    // GSAPが利用できない場合
    if (!hasGSAP || !pageWrapper) {
      navigateTo(destination);
      return;
    }

    gsap.to(pageWrapper, {
      opacity: 0,
      duration: FADE_DURATION,
      ease: "power1.inOut",
      onComplete: () => {
        navigateTo(destination);
      }
    });
  }

  /* ========================================
     観光タイプの判定

     タイプアイコンの
     src / alt を確認する
  ======================================== */

  function detectSpotType(image) {
    let source = [
      image.getAttribute("src") || "",
      image.getAttribute("alt") || ""
    ].join(" ");

    try {
      source = decodeURIComponent(source);
    } catch (error) {
      // 元の文字列で判定する
    }

    if (/歴史|文化|史跡|寺社|伝統/.test(source)) {
      return "culture";
    }

    if (/温泉/.test(source)) {
      return "onsen";
    }

    if (/施設/.test(source)) {
      return "facility";
    }

    if (/自然/.test(source)) {
      return "nature";
    }

    return null;
  }

  /* ========================================
     タイプの日本語ラベル
  ======================================== */

  const TYPE_LABELS = {
    nature: "自然",
    facility: "施設",
    culture: "歴史・文化",
    onsen: "温泉"
  };

  /* ========================================
     県ページの観光タイプアイコンを
     ランキングへのリンクに変換

     HTML側の変更は不要
  ======================================== */

  function setupSpotTypeLinks() {
    if (
      !document.body.classList.contains(
        "page-kenmei"
      )
    ) {
      return;
    }

    const typeIcons =
      document.querySelectorAll(
        ".spot-type-icon"
      );

    typeIcons.forEach(icon => {

      // すでにリンクなら二重に囲まない
      if (icon.closest("a")) {
        return;
      }

      const type = detectSpotType(icon);

      // 未知のタイプはそのまま表示
      if (!type) {
        return;
      }

      // タイプ別ランキングのURL
      const destination =
        `./ranking.html?type=${type}`;

      const link =
        document.createElement("a");

      link.href = destination;

      link.className =
        "spot-type-link";

      // 通常のフェード遷移に対応
      link.dataset.fadeLink = "";

      link.setAttribute(
        "aria-label",
        `${TYPE_LABELS[type]}タイプのランキングを見る`
      );

      link.title =
        `${TYPE_LABELS[type]}タイプのランキングを見る`;

      // 画像の元の位置にリンクを挿入
      const parent = icon.parentNode;

      parent.insertBefore(link, icon);

      // アイコンをリンクの中へ移動
      link.appendChild(icon);
    });
  }

  /* ========================================
     ★今回追加する機能★

     おすすめ度と全国ランキングを
     ランキングページへのリンクに変換

     対象：
       .rating-left
       .rating-right

     両方とも領域全体をタップ可能にする

     47県のHTMLは変更不要
  ======================================== */

  function setupRatingLinks() {

    // 都道府県ページだけで実行
    if (
      !document.body.classList.contains(
        "page-kenmei"
      )
    ) {
      return;
    }

    const ratingAreas =
      document.querySelectorAll(
        ".spot-rating .rating-left, " +
        ".spot-rating .rating-right"
      );

    const destination = "./ranking.html";

    ratingAreas.forEach(area => {

      /* ========================================
         既に設定済みなら二重登録しない
      ======================================== */

      if (area.dataset.rankingLinkReady === "true") {
        return;
      }

      area.dataset.rankingLinkReady = "true";

      /* ========================================
         タップできることが分かる表示
      ======================================== */

      area.style.cursor = "pointer";

      /*
         スマートフォンでタップした際の
         ハイライトを抑える
      */
      area.style.webkitTapHighlightColor =
        "transparent";

      /* ========================================
         キーボード操作への対応
      ======================================== */

      area.setAttribute(
        "role",
        "link"
      );

      area.setAttribute(
        "tabindex",
        "0"
      );

      const areaLabel =
        area.classList.contains("rating-left")
          ? "おすすめ度から全国ランキングを見る"
          : "全国ランキング一覧を見る";

      area.setAttribute(
        "aria-label",
        areaLabel
      );

      area.title = "ランキング一覧を見る";

      /* ========================================
         クリック・タップで遷移
      ======================================== */

      area.addEventListener("click", event => {

        // Ctrl / Cmdなどの修飾キー付きは対象外
        if (
          event.ctrlKey ||
          event.metaKey ||
          event.shiftKey ||
          event.altKey ||
          event.button !== 0
        ) {
          return;
        }

        // 内部に別のリンクがある場合は干渉しない
        if (event.target.closest("a")) {
          return;
        }

        fadeNavigateTo(destination);
      });

      /* ========================================
         Enterキー / Spaceキーで遷移
      ======================================== */

      area.addEventListener("keydown", event => {

        if (
          event.key !== "Enter" &&
          event.key !== " "
        ) {
          return;
        }

        // ページのスクロールを防ぐ
        event.preventDefault();

        fadeNavigateTo(destination);
      });

    });
  }

  /* ========================================
     動的リンクの初期化

     通常のフェードリンク取得より前に
     タイプアイコンをリンク化する
  ======================================== */

  setupSpotTypeLinks();
  setupRatingLinks();

  /* ========================================
     フェード遷移用リンク取得

     タイプアイコンのリンクも含まれる
  ======================================== */

  const fadeLinks =
    document.querySelectorAll(
      "[data-fade-link]"
    );

  /* ========================================
     ページ読み込み時のフェードイン
  ======================================== */

  if (pageWrapper && hasGSAP) {
    gsap.fromTo(
      pageWrapper,
      {
        opacity: 0
      },
      {
        opacity: 1,
        duration: FADE_DURATION,
        ease: "power1.out",
        clearProps: "opacity"
      }
    );
  }

  /* ========================================
     通常のフェード遷移

     ・地方ページ
     ・都道府県ページ
     ・ランキングページ
     ・観光タイプアイコン
  ======================================== */

  fadeLinks.forEach(link => {
    link.addEventListener("click", event => {

      // 修飾キー付き操作は標準動作
      if (
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey ||
        event.button !== 0
      ) {
        return;
      }

      // 別タブリンクは標準動作
      if (
        link.target &&
        link.target !== "_self"
      ) {
        return;
      }

      event.preventDefault();

      fadeNavigateTo(link.href);

    });
  });

  /* ========================================
     CSS数値取得
  ======================================== */

  function getCSSNumber(
    element,
    property,
    defaultValue
  ) {
    const value = getComputedStyle(element)
      .getPropertyValue(property)
      .trim();

    const parsedValue = parseFloat(value);

    return Number.isFinite(parsedValue)
      ? parsedValue
      : defaultValue;
  }

  /* ========================================
     CSS文字列取得
  ======================================== */

  function getCSSString(
    element,
    property,
    defaultValue
  ) {
    const value = getComputedStyle(element)
      .getPropertyValue(property)
      .trim();

    return value || defaultValue;
  }

  /* ========================================
     地方の拡大設定取得
  ======================================== */

  function getZoomSettings(link) {
    return {

      scale: getCSSNumber(
        link,
        "--zoom-scale",
        1.3
      ),

      originX: getCSSString(
        link,
        "--zoom-origin-x",
        "80%"
      ),

      originY: getCSSString(
        link,
        "--zoom-origin-y",
        "35%"
      ),

      xPercent: getCSSNumber(
        link,
        "--zoom-x",
        -30
      ),

      yPercent: getCSSNumber(
        link,
        "--zoom-y",
        15
      ),

      duration: getCSSNumber(
        link,
        "--zoom-duration",
        1.2
      )

    };
  }

  /* ========================================
     トップページ：地方選択時の拡大
  ======================================== */

  zoomRegionLinks.forEach(link => {

    link.addEventListener("click", event => {

      if (
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey ||
        event.button !== 0
      ) {
        return;
      }

      if (
        link.target &&
        link.target !== "_self"
      ) {
        return;
      }

      event.preventDefault();

      if (isAnimating) {
        return;
      }

      const destination = link.href;

      startAnimation();

      if (!hasGSAP || !mainMap || !pageWrapper) {
        navigateTo(destination);
        return;
      }

      const zoom = getZoomSettings(link);

      /* ========================================
         STEP1：地方ボタンを消す
         STEP2：日本地図を拡大
         STEP3：画面全体を消す
         STEP4：ページ遷移
      ======================================== */

      const timeline = gsap.timeline({
        onComplete: () => {
          navigateTo(destination);
        }
      });

      timeline.to(
        zoomRegionLinks,
        {
          opacity: 0,
          duration: BUTTON_FADE_DURATION,
          ease: "power1.out"
        },
        0
      );

      timeline.to(
        mainMap,
        {
          scale: zoom.scale,

          transformOrigin:
            `${zoom.originX} ${zoom.originY}`,

          xPercent: zoom.xPercent,
          yPercent: zoom.yPercent,

          duration: zoom.duration,
          ease: "power2.inOut"
        },
        0
      );

      timeline.to(
        pageWrapper,
        {
          opacity: 0,
          duration: FADE_DURATION,
          ease: "power1.inOut"
        },
        zoom.duration
      );

    });

  });

  /* ========================================
     ブラウザの戻る・進む操作への対応
  ======================================== */

  window.addEventListener("pageshow", event => {

    if (!event.persisted) {
      return;
    }

    resetAnimation();

    if (hasGSAP) {

      if (pageWrapper) {
        gsap.killTweensOf(pageWrapper);

        gsap.set(pageWrapper, {
          clearProps: "opacity"
        });
      }

      if (mainMap) {
        gsap.killTweensOf(mainMap);

        gsap.set(mainMap, {
          clearProps:
            "transform,transformOrigin"
        });
      }

      if (zoomRegionLinks.length > 0) {
        gsap.killTweensOf(zoomRegionLinks);

        gsap.set(zoomRegionLinks, {
          clearProps: "opacity"
        });
      }

    } else {

      if (pageWrapper) {
        pageWrapper.style.opacity = "";
      }

      if (mainMap) {
        mainMap.style.transform = "";
        mainMap.style.transformOrigin = "";
      }

      zoomRegionLinks.forEach(link => {
        link.style.opacity = "";
      });

    }

  });

});
