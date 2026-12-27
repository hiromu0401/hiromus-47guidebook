/* ========================================
   むうタビ！ランキング一覧

   ・6段階評価でグループ分け
   ・各グループ3列表示
   ・同率順位に対応
   ・各県HTMLから画像・タイプアイコンを取得
   ・カードから県ページへフェード遷移
======================================== */

document.addEventListener("DOMContentLoaded", async () => {
  "use strict";

  const TOTAL_PREFECTURES = 47;

  // 表示する星評価（高い順）
  const RATING_LEVELS = [
    5,
    4.5,
    4,
    3.5,
    3,
    2.5
  ];

  const groupsContainer =
    document.getElementById("ranking-groups");

  const summaryElement =
    document.getElementById("ranking-summary");

  const pageWrapper =
    document.querySelector(".page-wrapper");

  if (!groupsContainer) {
    return;
  }

  /* ========================================
     共通のDOM生成処理
  ======================================== */

  function createElement(tag, className, text) {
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
     順位を計算

     自分より評価が高い県の数 + 1
     同点は同順位
  ======================================== */

  function calculateRank(ratings, score) {
    const higherCount = Object.values(ratings).filter(
      rating => rating > score
    ).length;

    return higherCount + 1;
  }

  /* ========================================
     星評価の表示用文字列
  ======================================== */

  function formatRating(rating) {
    return Number(rating).toFixed(1);
  }

  /* ========================================
     星画像の表示

     ratings.jsと同じファイル名を使用
     画像がない場合はテキストに切り替え
  ======================================== */

  function createStars(rating) {
    const wrapper = createElement(
      "div",
      "ranking-stars"
    );

    const image = document.createElement("img");

    image.src = `./images/星${rating}_本文.png`;
    image.alt = `おすすめ度${rating}`;
    image.className = "ranking-stars-image";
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
     カード内の画像を生成

     写真がない場合は代替表示
  ======================================== */

  function createCardImage(prefecture) {
    const wrapper = createElement(
      "div",
      "ranking-card-image"
    );

    if (prefecture.photo) {
      const photo = document.createElement("img");

      photo.src = prefecture.photo;
      photo.alt = `${prefecture.name}のおすすめスポット`;
      photo.className = "ranking-card-photo";
      photo.loading = "lazy";

      photo.addEventListener("error", () => {
        photo.hidden = true;
        wrapper.classList.add("image-unavailable");
      });

      wrapper.appendChild(photo);
    } else {
      wrapper.classList.add("image-unavailable");
    }

    /* ========================================
       観光タイプアイコン

       都道府県HTMLの
       .spot-type-icon をそのまま使用
    ======================================== */

    if (prefecture.typeIcon) {
      const icon = document.createElement("img");

      icon.src = prefecture.typeIcon;
      icon.alt = prefecture.typeName || "観光タイプ";
      icon.className = "ranking-card-type";
      icon.loading = "lazy";

      icon.addEventListener("error", () => {
        icon.hidden = true;
      });

      wrapper.appendChild(icon);
    }

    return wrapper;
  }

  /* ========================================
     都道府県カードを生成
  ======================================== */

  function createPrefectureCard(prefecture) {
    const card = document.createElement("a");

    card.className = "ranking-prefecture-card";
    card.href = prefecture.url;

    card.setAttribute(
      "aria-label",
      `${prefecture.name} ${prefecture.spotName} おすすめ度${prefecture.rating}`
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
      prefecture.spotName || "おすすめスポット"
    );

    card.appendChild(spotName);

    return card;
  }

  /* ========================================
     星評価別のグループを生成
  ======================================== */

  function createRatingGroup(
    rating,
    prefectures,
    ratings
  ) {
    const section = createElement(
      "section",
      "ranking-group"
    );

    // グループのタイトル
    const heading = createElement(
      "div",
      "ranking-group-heading"
    );

    heading.appendChild(createStars(rating));

    const score = createElement(
      "span",
      "ranking-group-score",
      formatRating(rating)
    );

    heading.appendChild(score);

    // 順位
    if (prefectures.length > 0) {
      const rank = calculateRank(ratings, rating);

      const rankLabel = createElement(
        "span",
        "ranking-group-rank",
        `${rank}位 / ${TOTAL_PREFECTURES}`
      );

      heading.appendChild(rankLabel);
    }

    section.appendChild(heading);

    // 区切り線
    section.appendChild(
      createElement("div", "ranking-group-divider")
    );

    // 県カードの表示領域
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
     ランキングデータ取得
  ======================================== */

  const detailsPromise =
    window.PREFECTURE_DETAILS_PROMISE;

  const ratingsPromise =
    window.PREFECTURE_RATINGS_PROMISE;

  if (!detailsPromise || !ratingsPromise) {
    if (summaryElement) {
      summaryElement.textContent =
        "ランキングデータを読み込めませんでした。";
    }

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
      "ランキングの取得に失敗しました。",
      error
    );

    if (summaryElement) {
      summaryElement.textContent =
        "ランキングの取得に失敗しました。";
    }

    return;
  }

  /* ========================================
     星評価別に都道府県を分類
  ======================================== */

  const prefectures = Object.values(details);

  const ratedPrefectures = prefectures.filter(
    prefecture =>
      RATING_LEVELS.includes(prefecture.rating)
  );

  // 県IDによる並び順を安定させる
  ratedPrefectures.sort((a, b) => {
    return a.order - b.order;
  });

  /* ========================================
     6グループを順番に描画
  ======================================== */

  groupsContainer.replaceChildren();

  RATING_LEVELS.forEach(rating => {
    const groupPrefectures = ratedPrefectures.filter(
      prefecture => prefecture.rating === rating
    );

    groupsContainer.appendChild(
      createRatingGroup(
        rating,
        groupPrefectures,
        ratings
      )
    );
  });

  /* ========================================
     ランキング掲載数
  ======================================== */

  if (summaryElement) {
    summaryElement.textContent =
      `${ratedPrefectures.length} / ${TOTAL_PREFECTURES} 都道府県を掲載中`;
  }

  /* ========================================
     カード押下時のフェード遷移

     カードはJSによって後から生成されるため
     ここでクリック処理を設定する
  ======================================== */

  let isNavigating = false;

  groupsContainer.addEventListener(
    "click",
    event => {
      const card = event.target.closest(
        ".ranking-prefecture-card"
      );

      if (!card) {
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

      event.preventDefault();

      if (isNavigating) {
        return;
      }

      isNavigating = true;

      const destination = card.href;

      // GSAP未読み込みの場合は通常遷移
      if (
        typeof window.gsap === "undefined" ||
        !pageWrapper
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
     ブラウザの戻る操作への対応
  ======================================== */

  window.addEventListener("pageshow", event => {
    if (event.persisted) {
      isNavigating = false;
    }
  });

  console.log(
    "ランキング掲載県数:",
    ratedPrefectures.length
  );

});
