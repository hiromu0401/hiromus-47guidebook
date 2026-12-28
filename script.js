
/* ========================================
   47都道府県ガイド
   共通ページ遷移・アニメーション制御

   ・通常フェード遷移
   ・地方選択時の地図拡大
   ・観光タイプアイコンからランキングへ遷移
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
     タイプアイコンのリンク化を
     通常リンク処理より先に実行
  ======================================== */

  setupSpotTypeLinks();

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

      if (isAnimating) {
        return;
      }

      const destination = link.href;

      startAnimation();

      /* ========================================
         GSAPがない場合
      ======================================== */

      if (!hasGSAP || !pageWrapper) {
        navigateTo(destination);
        return;
      }

      /* ========================================
         フェードアウト後に遷移
      ======================================== */

      gsap.to(pageWrapper, {
        opacity: 0,
        duration: FADE_DURATION,
        ease: "power1.inOut",
        onComplete: () => {
          navigateTo(destination);
        }
      });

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
