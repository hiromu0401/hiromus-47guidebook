
/* ========================================
   47都道府県ガイド
   共通ページ遷移・アニメーション制御

   ・通常フェード遷移
   ・地方選択時の地図拡大
   ・観光タイプアイコンからランキングへ遷移
   ・おすすめ度からランキングへ遷移
   ・全国ランキング表示からランキングへ遷移
   ・都道府県ページの戻るボタンを履歴対応
   ・サイト外・直接アクセス時は地方ページへ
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
     サイト内遷移の記録

     他のJSが生成したリンクも含め、
     サイト内のリンク操作を記録する。

     ranking-page.js や
     home-carousel.js のリンクも対象。

     sessionStorageは同一タブ内で使用。
  ======================================== */

  const NAVIGATION_KEY =
    "muTabiInternalNavigation";

  function recordInternalNavigation(destination) {
    try {
      const targetURL = new URL(
        destination,
        window.location.href
      );

      // サイト外への遷移は記録しない
      if (
        targetURL.origin !==
        window.location.origin
      ) {
        return;
      }

      // 同じURLへの遷移は記録しない
      if (
        targetURL.href ===
        window.location.href
      ) {
        return;
      }

      const record = {
        from: window.location.href,
        to: targetURL.href,
        timestamp: Date.now()
      };

      sessionStorage.setItem(
        NAVIGATION_KEY,
        JSON.stringify(record)
      );

    } catch (error) {
      // 記録できない場合でも
      // 通常のページ遷移は妨げない
    }
  }

  /* ========================================
     リンク操作を共通監視

     キャプチャ段階で記録することで、
     他のJSがclickイベントを処理しても
     遷移元を記録できる。
  ======================================== */

  document.addEventListener(
    "click",
    event => {

      if (
        event.defaultPrevented ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey ||
        event.button !== 0
      ) {
        return;
      }

      const target = event.target;

      if (!(target instanceof Element)) {
        return;
      }

      const link = target.closest("a[href]");

      if (!link) {
        return;
      }

      // 新しいタブへのリンクは記録しない
      if (
        link.target &&
        link.target !== "_self"
      ) {
        return;
      }

      recordInternalNavigation(link.href);
    },
    true
  );

  /* ========================================
     サイト内の遷移元を確認

     ① document.referrer
     ② sessionStorageの遷移記録

     サイト外や直接アクセスの場合は
     nullを返す。
  ======================================== */

  function getInternalReferrer() {
    try {
      const referrer = document.referrer;

      if (referrer) {
        const referrerURL = new URL(referrer);

        if (
          referrerURL.origin ===
          window.location.origin &&
          referrerURL.href !==
          window.location.href
        ) {
          return referrerURL.href;
        }

        // 明確にサイト外からのアクセスなら
        // 内部遷移として扱わない
        if (
          referrerURL.origin !==
          window.location.origin
        ) {
          return null;
        }
      }

    } catch (error) {
      // referrerを解析できない場合は
      // 記録情報を確認する
    }

    /* ========================================
       記録から遷移元を復元

       30秒以内の遷移だけを有効にする
    ======================================== */

    try {
      const saved = sessionStorage.getItem(
        NAVIGATION_KEY
      );

      if (!saved) {
        return null;
      }

      const record = JSON.parse(saved);

      const isRecent =
        Date.now() - record.timestamp <
        30000;

      const isSameDestination =
        record.to === window.location.href;

      if (
        !isRecent ||
        !isSameDestination
      ) {
        return null;
      }

      const sourceURL = new URL(record.from);

      if (
        sourceURL.origin !==
        window.location.origin
      ) {
        return null;
      }

      return sourceURL.href;

    } catch (error) {
      return null;
    }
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
     おすすめ度と全国ランキングを
     ランキングページへのリンクに変換

     対象：
       .rating-left
       .rating-right

     両方とも領域全体をタップ可能にする。

     47県のHTMLは変更不要。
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
         二重登録防止
      ======================================== */

      if (
        area.dataset.rankingLinkReady ===
        "true"
      ) {
        return;
      }

      area.dataset.rankingLinkReady = "true";

      /* ========================================
         タップ可能な表示
      ======================================== */

      area.style.cursor = "pointer";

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

        if (
          event.ctrlKey ||
          event.metaKey ||
          event.shiftKey ||
          event.altKey ||
          event.button !== 0
        ) {
          return;
        }

        // 内部の別リンクには干渉しない
        if (event.target.closest("a")) {
          return;
        }

        recordInternalNavigation(destination);

        fadeNavigateTo(destination);
      });

      /* ========================================
         Enter / Spaceキーで遷移
      ======================================== */

      area.addEventListener("keydown", event => {

        if (
          event.key !== "Enter" &&
          event.key !== " "
        ) {
          return;
        }

        event.preventDefault();

        recordInternalNavigation(destination);

        fadeNavigateTo(destination);
      });

    });
  }

  /* ========================================
     今回追加：都道府県ページの
     「前のページに戻る」ボタン

     通常：
       直前のサイト内ページへ戻る

     直接アクセス・サイト外：
       HTMLに設定された地方ページへ戻る

     HTML側の変更は不要
  ======================================== */

  function setupPreviousPageButton() {

    // 都道府県ページだけに適用
    if (
      !document.body.classList.contains(
        "page-kenmei"
      )
    ) {
      return;
    }

    // 下部にある既存の戻るボタン
    const backButton =
      document.querySelector(
        ".page-back-area .back-btn"
      );

    if (!backButton) {
      return;
    }

    /* ========================================
       元のhrefを保存

       例：
       ./hokkaido_tohoku.html

       直接アクセス時の遷移先として使用
    ======================================== */

    const fallbackURL = backButton.href;

    /* ========================================
       ボタンの文言を自動変更

       47県のHTML編集は不要
    ======================================== */

    backButton.textContent =
      "前のページに戻る";

    /* ========================================
       通常のフェードリンク処理との
       二重実行を防止

       この戻るボタンだけ
       専用のイベント処理を使用
    ======================================== */

    backButton.removeAttribute(
      "data-fade-link"
    );

    /* ========================================
       クリック時の処理
    ======================================== */

    backButton.addEventListener(
      "click",
      event => {

        // 修飾キー付き操作は通常動作
        if (
          event.ctrlKey ||
          event.metaKey ||
          event.shiftKey ||
          event.altKey ||
          event.button !== 0
        ) {
          return;
        }

        event.preventDefault();

        if (isAnimating) {
          return;
        }

        /* ========================================
           サイト内の遷移元を確認
        ======================================== */

        const previousURL =
          getInternalReferrer();

        const canGoBack =
          previousURL !== null &&
          window.history.length > 1;

        /* ========================================
           サイト内から来た場合

           history.back()を使うことで
           ランキングの選択タイプや
           ページ位置も復元しやすくする
        ======================================== */

        if (canGoBack) {

          startAnimation();

          const goBack = () => {
            window.history.back();
          };

          if (!hasGSAP || !pageWrapper) {
            goBack();
            return;
          }

          gsap.to(pageWrapper, {
            opacity: 0,
            duration: FADE_DURATION,
            ease: "power1.inOut",
            onComplete: goBack
          });

          return;
        }

        /* ========================================
           直接アクセス・サイト外の場合

           元のHTMLのhrefで指定された
           地方ページへフェード遷移
        ======================================== */

        recordInternalNavigation(fallbackURL);

        fadeNavigateTo(fallbackURL);
      }
    );
  }

  /* ========================================
     動的リンクの初期化

     通常のフェードリンク取得より先に
     すべて実行する
  ======================================== */

  setupSpotTypeLinks();
  setupRatingLinks();
  setupPreviousPageButton();

  /* ========================================
     フェード遷移用リンク取得

     タイプアイコンのリンクも含まれる。
     県ページの戻るボタンは含まれない。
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

      recordInternalNavigation(link.href);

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

      recordInternalNavigation(destination);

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

     bfcacheから復帰した際に
     フェード状態を解除する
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
