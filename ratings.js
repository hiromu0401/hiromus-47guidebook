/* ========================================
   47都道府県 おすすめ情報取得

   JSON方式

   ・ranking-data.jsonを1回だけ取得
   ・47個のHTMLは取得しない
   ・各県の星評価を取得
   ・メイン画像を取得
   ・観光タイプアイコンを取得
   ・スポット名を取得
   ・既存ranking.jsとの互換性を維持
======================================== */

(function () {
  "use strict";

  /* ========================================
     JSONファイルの場所
  ======================================== */

  const DATA_URL = "./ranking-data.json";

  /* ========================================
     JSONを読み込む
  ======================================== */

  async function loadRankingData() {
    const response = await fetch(DATA_URL, {
      cache: "no-cache"
    });

    if (!response.ok) {
      throw new Error(
        `ranking-data.jsonの取得に失敗: ${response.status}`
      );
    }

    const data = await response.json();

    if (
      !data ||
      !Array.isArray(data.prefectures) ||
      data.prefectures.length !== 47
    ) {
      throw new Error(
        "ranking-data.jsonのデータ形式が不正です。"
      );
    }

    console.log(
      "ランキングJSON取得完了:",
      data.generatedAt
    );

    return data;
  }

  /* ========================================
     都道府県別の詳細情報を作成

     既存ranking-page.jsで使用する形式
  ======================================== */

  function createDetails(data) {
    const details = {};

    data.prefectures.forEach(prefecture => {
      details[prefecture.id] = {
        id: prefecture.id,
        name: prefecture.name,
        file: prefecture.file,
        url: prefecture.url,
        rating: Number(prefecture.rating) || 0,
        spotName: prefecture.spotName || "",
        photo: prefecture.photo || null,
        typeIcon: prefecture.typeIcon || null,
        typeName: prefecture.typeName || "",
        order: prefecture.order,
        exists: Boolean(prefecture.exists)
      };
    });

    return details;
  }

  /* ========================================
     星評価だけを抽出

     既存ranking.jsが使用する形式
  ======================================== */

  function createRatings(details) {
    const ratings = {};

    Object.entries(details).forEach(
      ([id, prefecture]) => {
        ratings[id] = prefecture.rating;
      }
    );

    return ratings;
  }

  /* ========================================
     JSON取得は1回だけ実行

     詳細情報と評価情報の両方で共有
  ======================================== */

  const dataPromise = loadRankingData();

  const detailsPromise = dataPromise.then(
    data => createDetails(data)
  );

  /* ========================================
     ranking-page.jsに詳細情報を渡す
  ======================================== */

  window.PREFECTURE_DETAILS_PROMISE =
    detailsPromise;

  /* ========================================
     ranking.jsに評価情報を渡す
  ======================================== */

  window.PREFECTURE_RATINGS_PROMISE =
    detailsPromise.then(details =>
      createRatings(details)
    );

})();
