/* ========================================
   47都道府県ガイド
   共通ページ遷移・アニメーション制御
======================================== */

document.addEventListener("DOMContentLoaded", () => {
  "use strict";

  /* ========================================
     共通要素
  ======================================== */

  const pageWrapper = document.querySelector(".page-wrapper");
  const mainMap = document.getElementById("main-map");

  // トップページにある6地方のボタン
  const zoomRegionLinks = document.querySelectorAll(
    ".zoom-region-link"
  );

  // 通常のフェード遷移用リンク
  const fadeLinks = document.querySelectorAll(
    "[data-fade-link]"
  );

  // GSAPライブラリの読み込み確認
  const hasGSAP = typeof window.gsap !== "undefined";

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
    document.body.classList.add("is-animating");
  }

  function resetAnimation() {
    isAnimating = false;
    document.body.classList.remove("is-animating");
  }

  /* ========================================
     ページ遷移
  ======================================== */

  function navigateTo(url) {
    window.location.href = url;
  }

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

     都道府県ページ
     地方ページからメインページへ戻る
     都道府県ページから地方ページへ戻る
  ======================================== */

  fadeLinks.forEach(link => {
    link.addEventListener("click", event => {

      // 修飾キーを使ったクリックなどは通常動作
      if (
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey ||
        event.button !== 0
      ) {
        return;
      }

      // 別タブで開くリンクは対象外
      if (
        link.target &&
        link.target !== "_self"
      ) {
        return;
      }

      event.preventDefault();

      // 二重クリック防止
      if (isAnimating) {
        return;
      }

      const destination = link.href;

      startAnimation();

      // GSAPが読み込まれていない場合
      if (!hasGSAP || !pageWrapper) {
        navigateTo(destination);
        return;
      }

      // 画面全体をフェードアウト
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
     CSS変数の取得

     地方ごとの拡大設定をCSSから取得
  ======================================== */

  function getCSSNumber(element, property, defaultValue) {

    const value = getComputedStyle(element)
      .getPropertyValue(property)
      .trim();

    const parsedValue = parseFloat(value);

    return Number.isFinite(parsedValue)
      ? parsedValue
      : defaultValue;
  }

  function getCSSString(element, property, defaultValue) {

    const value = getComputedStyle(element)
      .getPropertyValue(property)
      .trim();

    return value || defaultValue;
  }

  /* ========================================
     地方ごとの拡大アニメーション設定取得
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
     トップページ：地方選択時の拡大処理
  ======================================== */

  zoomRegionLinks.forEach(link => {

    link.addEventListener("click", event => {

      // 修飾キーを使ったクリックは通常動作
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

      // 二重クリック防止
      if (isAnimating) {
        return;
      }

      const destination = link.href;

      startAnimation();

      // GSAPや地図が利用できない場合
      if (!hasGSAP || !mainMap || !pageWrapper) {
        navigateTo(destination);
        return;
      }

      // 選択した地方のCSS設定を取得
      const zoom = getZoomSettings(link);

      /* ========================================
         アニメーションのタイムライン

         STEP1：地方ボタンをフェードアウト
         STEP2：日本地図を拡大
         STEP3：画面全体をフェードアウト
         STEP4：ページ遷移
      ======================================== */

      const timeline = gsap.timeline({

        onComplete: () => {
          navigateTo(destination);
        }

      });

      /* STEP1：地方ボタンを消す */

      timeline.to(
        zoomRegionLinks,
        {
          opacity: 0,
          duration: BUTTON_FADE_DURATION,
          ease: "power1.out"
        },
        0
      );

      /* STEP2：日本地図の拡大 */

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

      /* STEP3：画面全体をフェードアウト */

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

     bfcacheから復帰した際に
     アニメーション途中の状態を解除
  ======================================== */

  window.addEventListener("pageshow", event => {

    // bfcacheから復帰した場合
    if (event.persisted) {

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
            clearProps: "transform,transformOrigin"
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

    }

  });

});
