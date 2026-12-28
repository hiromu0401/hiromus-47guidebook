
/* ========================================
   むうタビ！ランキング一覧

   ・6段階評価でグループ分け
   ・各グループ3列表示
   ・ALL表示では全国順位を表示
   ・タイプ別表示では全国順位を非表示
   ・タイプ別表示では空グループを非表示
   ・観光タイプを5種類から切り替え
   ・フィルターバーをスライド
   ・カード一覧をフェード切り替え
   ・URLパラメータで初期タイプを指定
======================================== */

document.addEventListener("DOMContentLoaded", async () => {
  "use strict";

  const TOTAL_PREFECTURES = 47;

  /* ========================================
     星評価一覧
  ======================================== */

  const RATING_LEVELS = [
    5,
    4.5,
    4,
    3.5,
    3,
    2.5
  ];

  /* ========================================
     観光タイプ
  ======================================== */

  const TYPE_LABELS = {
    all: "ALL",
    nature: "自然",
    facility: "施設",
    culture: "歴史・文化",
    onsen: "温泉"
  };

  const VALID_TYPES = Object.keys(TYPE_LABELS);

  /* ========================================
     HTML要素
  ======================================== */

  const groupsContainer =
    document.getElementById("ranking-groups");

  const summaryElement =
    document.getElementById("ranking-summary");

  const pageWrapper =
    document.querySelector(".page-wrapper");

  const filterTrack =
    document.getElementById("ranking-filter-track");

  const filterIndicator =
    document.getElementById("ranking-filter-indicator");

  const filterButtons = Array.from(
    document.querySelectorAll(
      ".ranking-filter-btn"
    )
  );

  if (
    !groupsContainer ||
    !summaryElement ||
    !filterTrack ||
    !filterIndicator
  ) {
    return;
  }

  const hasGSAP =
    typeof window.gsap !== "undefined";

  const prefersReducedMotion =
    window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

  /* ========================================
     状態管理
  ======================================== */

  let allDetails = [];
  let allRatings = {};

  let currentType = "all";
  let isNavigating = false;
  let switchToken = 0;

  /* ========================================
     HTML要素生成
  ======================================== */

  function createElement(
    tag,
    className,
    text
  ) {
    const element = document.createElement(tag);

    if (className) {
      element.className = className;
    }

    if (text !== undefined) {
      element.textContent = text;
    }

    return element;
  }

  /* ========================================
     星評価を文字列に変換
  ======================================== */

  function formatRating(rating) {
    return Number(rating).toFixed(1);
  }

  /* ========================================
     全国順位の計算

     自分より星評価が高い県の数 + 1
     同率は同順位
  ======================================== */

  function calculateRank(ratings, score) {
    const higherCount = Object.values(
      ratings
    ).filter(rating => rating > score).length;

    return higherCount + 1;
  }

  /* ========================================
     観光タイプの自動判定

     ranking-data.jsonの
     typeIcon / typeName を使用

     例：
     自然タイプアイコン.png → nature
     施設タイプアイコン.png → facility
     歴史・文化タイプアイコン.png → culture
     温泉タイプアイコン.png → onsen
  ======================================== */

  function detectType(prefecture) {
    const source = [
      prefecture.typeName || "",
      prefecture.typeIcon || ""
    ].join(" ");

    let text = source;

    try {
      text = decodeURIComponent(source);
    } catch (error) {
      // デコードできなくても元文字列で判定
    }

    if (/歴史|文化|史跡|寺社|伝統/.test(text)) {
      return "culture";
    }

    if (/温泉/.test(text)) {
      return "onsen";
    }

    if (/施設/.test(text)) {
      return "facility";
    }

    if (/自然/.test(text)) {
      return "nature";
    }

    return null;
  }

  /* ========================================
     URLから観光タイプを取得
  ======================================== */

  function getTypeFromURL() {
    const params = new URLSearchParams(
      window.location.search
    );

    const type = params.get("type") || "all";

    return VALID_TYPES.includes(type)
      ? type
      : "all";
  }

  /* ========================================
     URL更新

     ALL → ranking.html
     自然 → ranking.html?type=nature
  ======================================== */

  function updateURL(type) {
    const url = new URL(
      window.location.href
    );

    if (type === "all") {
      url.searchParams.delete("type");
    } else {
      url.searchParams.set("type", type);
    }

    window.history.pushState(
      { rankingType: type },
      "",
      url.pathname + url.search + url.hash
    );
  }

  /* ========================================
     フィルターボタンの選択表示
  ======================================== */

  function updateFilterButtons(type) {
    filterButtons.forEach(button => {
      const active =
        button.dataset.rankingType === type;

      button.classList.toggle(
        "is-active",
        active
      );

      button.setAttribute(
        "aria-pressed",
        active ? "true" : "false"
      );
    });

    moveFilterIndicator(type);
  }

  /* ========================================
     選択背景を横にスライド

     選択ボタンと同じ位置・幅にする
  ======================================== */

  function moveFilterIndicator(type) {
    const selectedButton =
      filterButtons.find(
        button =>
          button.dataset.rankingType === type
      );

    if (!selectedButton) {
      return;
    }

    filterIndicator.style.left =
      `${selectedButton.offsetLeft}px`;

    filterIndicator.style.width =
      `${selectedButton.offsetWidth}px`;
  }

  /* ========================================
     星画像の生成
  ======================================== */

  function createStars(rating) {
    const wrapper = createElement(
      "div",
      "ranking-stars"
    );

    const image = document.createElement("img");

    image.src =
      `./images/星${rating}_本文.png`;

    image.alt =
      `おすすめ度${formatRating(rating)}`;

    image.className =
      "ranking-stars-image";

    image.loading = "lazy";

    const fallback = createElement(
      "span",
      "ranking-stars-fallback",
      `★ ${formatRating(rating)}`
    );

    fallback.hidden = true;

    image.addEventListener("error", () => {
      image.hidden = true;
      fallback.hidden = false;
    });

    wrapper.appendChild(image);
    wrapper.appendChild(fallback);

    return wrapper;
  }

  /* ========================================
     都道府県カードの写真
  ======================================== */

  function createCardImage(prefecture) {
    const wrapper = createElement(
      "div",
      "ranking-card-image"
    );

    if (prefecture.photo) {
      const photo = document.createElement("img");

      photo.src = prefecture.photo;

      photo.alt =
        `${prefecture.name}のおすすめスポット`;

      photo.className =
        "ranking-card-photo";

      photo.loading = "lazy";

      photo.addEventListener("error", () => {
        photo.hidden = true;

        wrapper.classList.add(
          "image-unavailable"
        );
      });

      wrapper.appendChild(photo);

    } else {
      wrapper.classList.add(
        "image-unavailable"
      );
    }

    /* ========================================
       観光タイプアイコン
    ======================================== */

    if (prefecture.typeIcon) {
      const icon = document.createElement("img");

      icon.src = prefecture.typeIcon;

      icon.alt =
        prefecture.typeName || "観光タイプ";

      icon.className =
        "ranking-card-type";

      icon.loading = "lazy";

      icon.addEventListener("error", () => {
        icon.hidden = true;
      });

      wrapper.appendChild(icon);
    }

    return wrapper;
  }

  /* ========================================
     都道府県カード生成
  ======================================== */

  function createPrefectureCard(prefecture) {
    const card = document.createElement("a");

    card.className =
      "ranking-prefecture-card";

    card.href = prefecture.url;

    card.setAttribute(
      "aria-label",
      `${prefecture.name} ${prefecture.spotName || ""} おすすめ度${prefecture.rating}`
    );

    // 写真とタイプアイコン
    card.appendChild(
      createCardImage(prefecture)
    );

    // 都道府県名
    const name = createElement(
      "p",
      "ranking-card-name",
      prefecture.name
    );

    card.appendChild(name);

    // 観光スポット名
    const spotName = createElement(
      "p",
      "ranking-card-spot",
      prefecture.spotName ||
        "おすすめスポット"
    );

    card.appendChild(spotName);

    return card;
  }

  /* ========================================
     星評価グループ生成

     ALL：
       全国順位を表示

     タイプ別：
       全国順位を表示しない
  ======================================== */

  function createRatingGroup(
    rating,
    prefectures,
    type
  ) {
    const section = createElement(
      "section",
      "ranking-group"
    );

    /* ========================================
       星・評価点・順位
    ======================================== */

    const heading = createElement(
      "div",
      "ranking-group-heading"
    );

    heading.appendChild(
      createStars(rating)
    );

    const score = createElement(
      "span",
      "ranking-group-score",
      formatRating(rating)
    );

    heading.appendChild(score);

    // ALLの場合だけ全国順位を表示
    if (
      type === "all" &&
      prefectures.length > 0
    ) {
      const rank = calculateRank(
        allRatings,
        rating
      );

      const rankLabel = createElement(
        "span",
        "ranking-group-rank",
        `${rank}位 / ${TOTAL_PREFECTURES}`
      );

      heading.appendChild(rankLabel);
    }

    section.appendChild(heading);

    /* ========================================
       区切り線
    ======================================== */

    section.appendChild(
      createElement(
        "div",
        "ranking-group-divider"
      )
    );

    /* ========================================
       3列カード
    ======================================== */

    const grid = createElement(
      "div",
      "ranking-card-grid"
    );

    if (prefectures.length === 0) {
      const empty = createElement(
        "p",
        "ranking-group-empty",
        "該当する都道府県はありません"
      );

      grid.appendChild(empty);

    } else {
      prefectures.forEach(prefecture => {
        grid.appendChild(
          createPrefectureCard(prefecture)
        );
      });
    }

    section.appendChild(grid);

    return section;
  }

  /* ========================================
     表示対象の県を取得

     ALL：
       すべてのタイプ

     その他：
       指定タイプのみ
  ======================================== */

  function getFilteredPrefectures(type) {
    const ratedPrefectures =
      allDetails.filter(prefecture =>
        RATING_LEVELS.includes(
          prefecture.rating
        )
      );

    if (type === "all") {
      return ratedPrefectures;
    }

    return ratedPrefectures.filter(
      prefecture =>
        detectType(prefecture) === type
    );
  }

  /* ========================================
     ランキング描画

     ALL：
       従来どおり6段階を描画

     タイプ別：
       該当県が0件の星グループは描画しない
  ======================================== */

  function renderRanking(type) {
    const filteredPrefectures =
      getFilteredPrefectures(type);

    const fragment =
      document.createDocumentFragment();

    RATING_LEVELS.forEach(rating => {
      const groupPrefectures =
        filteredPrefectures.filter(
          prefecture =>
            prefecture.rating === rating
        );

      // タイプ別表示なら空グループを省略
      if (
        type !== "all" &&
        groupPrefectures.length === 0
      ) {
        return;
      }

      fragment.appendChild(
        createRatingGroup(
          rating,
          groupPrefectures,
          type
        )
      );
    });

    groupsContainer.replaceChildren(fragment);

    /* ========================================
       件数表示
    ======================================== */

    if (type === "all") {
      summaryElement.textContent =
        `${filteredPrefectures.length} / ${TOTAL_PREFECTURES} 都道府県を掲載中`;
    } else {
      summaryElement.textContent =
        `${TYPE_LABELS[type]}タイプ：${filteredPrefectures.length}カ所を掲載中`;
    }

    /* ========================================
       対象県が0件の場合

       星グループは表示しない
    ======================================== */

    if (
      type !== "all" &&
      filteredPrefectures.length === 0
    ) {
      const message = createElement(
        "p",
        "ranking-no-results",
        "このタイプの観光スポットは現在掲載されていません。"
      );

      groupsContainer.appendChild(message);
    }
  }

  /* ========================================
     フィルター切り替え

     STEP1：一覧をフェードアウト
     STEP2：対象県を変更
     STEP3：一覧をフェードイン
  ======================================== */

  function switchRanking(
    type,
    options = {}
  ) {
    if (!VALID_TYPES.includes(type)) {
      type = "all";
    }

    const {
      updateHistory = true,
      animate = true
    } = options;

    // 同じタイプなら再描画しない
    if (currentType === type) {
      updateFilterButtons(type);
      return;
    }

    currentType = type;

    // URLを更新
    if (updateHistory) {
      updateURL(type);
    }

    // ボタン背景を移動
    updateFilterButtons(type);

    // 古いアニメーションを無効化
    switchToken += 1;

    const token = switchToken;

    if (hasGSAP) {
      gsap.killTweensOf(groupsContainer);
    }

    /* ========================================
       アニメーションなし
    ======================================== */

    if (
      !animate ||
      !hasGSAP ||
      prefersReducedMotion
    ) {
      groupsContainer.style.opacity = "1";

      renderRanking(type);

      return;
    }

    /* ========================================
       フェードアウト
    ======================================== */

    gsap.to(groupsContainer, {
      opacity: 0,
      duration: 0.18,
      ease: "power1.inOut",

      onComplete: () => {
        if (token !== switchToken) {
          return;
        }

        /* ========================================
           表示データ切り替え
        ======================================== */

        renderRanking(type);

        /* ========================================
           フェードイン
        ======================================== */

        gsap.to(groupsContainer, {
          opacity: 1,
          duration: 0.22,
          ease: "power1.inOut"
        });
      }
    });
  }

  /* ========================================
     JSONデータ取得
  ======================================== */

  const detailsPromise =
    window.PREFECTURE_DETAILS_PROMISE;

  const ratingsPromise =
    window.PREFECTURE_RATINGS_PROMISE;

  if (!detailsPromise || !ratingsPromise) {
    summaryElement.textContent =
      "ランキングデータを読み込めませんでした。";

    return;
  }

  let details;
  let ratings;

  try {
    [details, ratings] = await Promise.all([
      detailsPromise,
      ratingsPromise
    ]);
  } catch (error) {
    console.error(
      "ランキングデータの取得に失敗しました。",
      error
    );

    summaryElement.textContent =
      "ランキングデータの取得に失敗しました。";

    return;
  }

  /* ========================================
     取得データを保持

     フィルター切り替えのたびに
     JSONを取得し直さない
  ======================================== */

  allRatings = ratings;

  allDetails = Object.values(details);

  // 元の都道府県順を維持
  allDetails.sort(
    (a, b) => a.order - b.order
  );

  /* ========================================
     URLに応じた初期表示

     ranking.html
       → ALL

     ranking.html?type=nature
       → 自然

     ranking.html?type=facility
       → 施設
  ======================================== */

  currentType = getTypeFromURL();

  updateFilterButtons(currentType);

  renderRanking(currentType);

  /* ========================================
     フィルターボタン押下
  ======================================== */

  filterButtons.forEach(button => {
    button.addEventListener("click", () => {
      if (isNavigating) {
        return;
      }

      const type =
        button.dataset.rankingType;

      switchRanking(type);
    });
  });

  /* ========================================
     画面幅が変わった場合は
     スライド背景の位置を再調整
  ======================================== */

  window.addEventListener("resize", () => {
    moveFilterIndicator(currentType);
  });

  /* ========================================
     カード押下時のフェード遷移
  ======================================== */

  groupsContainer.addEventListener(
    "click",
    event => {
      const card = event.target.closest(
        ".ranking-prefecture-card"
      );

      if (!card) {
        return;
      }

      // 通常の左クリック以外は標準動作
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

      if (isNavigating) {
        return;
      }

      isNavigating = true;

      const destination = card.href;

      if (
        !hasGSAP ||
        !pageWrapper ||
        prefersReducedMotion
      ) {
        window.location.href = destination;
        return;
      }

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
     ブラウザの戻る・進む操作

     フィルター履歴を復元
  ======================================== */

  window.addEventListener("popstate", () => {
    const type = getTypeFromURL();

    switchRanking(type, {
      updateHistory: false,
      animate: true
    });
  });

  /* ========================================
     bfcache復帰への対応
  ======================================== */

  window.addEventListener("pageshow", event => {
    if (!event.persisted) {
      return;
    }

    isNavigating = false;

    const type = getTypeFromURL();

    currentType = type;

    if (hasGSAP) {
      gsap.killTweensOf(groupsContainer);
    }

    groupsContainer.style.opacity = "1";

    updateFilterButtons(type);
    renderRanking(type);
  });

  /* ========================================
     デバッグ用
  ======================================== */

  console.log(
    "ランキングデータ読み込み完了",
    allDetails.length
  );

  console.log(
    "初期表示タイプ",
    currentType
  );

});
