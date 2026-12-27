/* ========================================
   47都道府県 おすすめ情報自動取得

   ・各HTMLの星画像ファイル名から評価抽出
   ・0～5点、0.5刻みに対応
   ・本文用の星画像を優先
   ・画像がなければ0点
   ・HTMLが存在しなければ0点
   ・メイン画像を自動取得
   ・タイプアイコンを自動取得
   ・観光スポット名を自動取得
   ・全47都道府県をランキング計算に含める
======================================== */

(function () {
  "use strict";

  /* ========================================
     47都道府県の基本情報

     id：data-prefectureに設定する値
     name：ランキングに表示する都道府県名
     file：都道府県HTMLのファイル名
  ======================================== */

  const prefectures = [
    // 北海道・東北
    ["hokkaido", "北海道", "hokkaido.html"],
    ["aomori", "青森県", "aomori.html"],
    ["iwate", "岩手県", "iwate.html"],
    ["miyagi", "宮城県", "miyagi.html"],
    ["akita", "秋田県", "akita.html"],
    ["yamagata", "山形県", "yamagata.html"],
    ["fukushima", "福島県", "fukushima.html"],

    // 関東
    ["ibaraki", "茨城県", "ibaraki.html"],
    ["tochigi", "栃木県", "tochigi.html"],
    ["gunma", "群馬県", "gunma.html"],
    ["saitama", "埼玉県", "saitama.html"],
    ["chiba", "千葉県", "chiba.html"],
    ["tokyo", "東京都", "tokyo.html"],
    ["kanagawa", "神奈川県", "kanagawa.html"],

    // 中部
    ["niigata", "新潟県", "niigata.html"],
    ["toyama", "富山県", "toyama.html"],
    ["ishikawa", "石川県", "ishikawa.html"],
    ["fukui", "福井県", "fukui.html"],
    ["yamanashi", "山梨県", "yamanashi.html"],
    ["nagano", "長野県", "nagano.html"],
    ["gifu", "岐阜県", "gifu.html"],
    ["shizuoka", "静岡県", "shizuoka.html"],
    ["aichi", "愛知県", "aichi.html"],

    // 近畿
    ["mie", "三重県", "mie.html"],
    ["shiga", "滋賀県", "shiga.html"],
    ["kyoto", "京都府", "kyoto.html"],
    ["osaka", "大阪府", "osaka.html"],
    ["hyogo", "兵庫県", "hyogo.html"],
    ["nara", "奈良県", "nara.html"],
    ["wakayama", "和歌山県", "wakayama.html"],

    // 中国
    ["tottori", "鳥取県", "tottori.html"],
    ["shimane", "島根県", "shimane.html"],
    ["okayama", "岡山県", "okayama.html"],
    ["hiroshima", "広島県", "hiroshima.html"],
    ["yamaguchi", "山口県", "yamaguchi.html"],

    // 四国
    ["tokushima", "徳島県", "tokushima.html"],
    ["kagawa", "香川県", "kagawa.html"],
    ["ehime", "愛媛県", "ehime.html"],
    ["kochi", "高知県", "kochi.html"],

    // 九州・沖縄
    ["fukuoka", "福岡県", "fukuoka.html"],
    ["saga", "佐賀県", "saga.html"],
    ["nagasaki", "長崎県", "nagasaki.html"],
    ["kumamoto", "熊本県", "kumamoto.html"],
    ["oita", "大分県", "oita.html"],
    ["miyazaki", "宮崎県", "miyazaki.html"],
    ["kagoshima", "鹿児島県", "kagoshima.html"],
    ["okinawa", "沖縄県", "okinawa.html"]
  ];

  /* ========================================
     画像パスを絶対URLに変換
  ======================================== */

  function resolveImagePath(imagePath, pageUrl) {
    if (!imagePath) {
      return null;
    }

    try {
      return new URL(imagePath, pageUrl).href;
    } catch (error) {
      return null;
    }
  }

  /* ========================================
     星画像ファイル名から評価を抽出

     星2.5_本文.png → 2.5
     星4.5_タイトル.png → 4.5
  ======================================== */

  function extractRating(imagePath) {
    if (!imagePath) {
      return null;
    }

    let fileName;

    try {
      const url = new URL(
        imagePath,
        document.baseURI
      );

      fileName = decodeURIComponent(
        url.pathname.split("/").pop()
      );
    } catch (error) {
      return null;
    }

    const match = fileName.match(
      /^星([0-5](?:\.5)?)_(本文|タイトル)\.png$/
    );

    if (!match) {
      return null;
    }

    const rating = Number(match[1]);

    if (
      !Number.isFinite(rating) ||
      rating < 0 ||
      rating > 5 ||
      !Number.isInteger(rating * 2)
    ) {
      return null;
    }

    return rating;
  }

  /* ========================================
     HTMLから評価画像を取得

     本文用を優先
     なければタイトル用
  ======================================== */

  function findRatingImage(htmlDocument) {
    const images = Array.from(
      htmlDocument.querySelectorAll("img[src]")
    );

    const bodyImage = images.find(image => {
      const src = image.getAttribute("src");

      if (extractRating(src) === null) {
        return false;
      }

      try {
        const fileName = decodeURIComponent(
          new URL(src, document.baseURI)
            .pathname.split("/").pop()
        );

        return fileName.endsWith("_本文.png");
      } catch (error) {
        return false;
      }
    });

    if (bodyImage) {
      return bodyImage.getAttribute("src");
    }

    const titleImage = images.find(image => {
      return extractRating(
        image.getAttribute("src")
      ) !== null;
    });

    return titleImage
      ? titleImage.getAttribute("src")
      : null;
  }

  /* ========================================
     画像ファイルが実在するか確認
  ======================================== */

  async function imageExists(imageUrl) {
    if (!imageUrl) {
      return false;
    }

    try {
      const response = await fetch(imageUrl, {
        method: "HEAD"
      });

      return response.ok;
    } catch (error) {
      return false;
    }
  }

  /* ========================================
     1都道府県の詳細情報を取得
  ======================================== */

  async function getPrefectureDetails(
    prefecture,
    order
  ) {
    const [id, name, file] = prefecture;

    const pageUrl = new URL(
      "./" + file,
      document.baseURI
    );

    const emptyData = {
      id: id,
      name: name,
      file: file,
      url: pageUrl.href,
      rating: 0,
      spotName: "",
      photo: null,
      typeIcon: null,
      typeName: "",
      order: order,
      exists: false
    };

    try {
      let htmlDocument;

      // 現在表示中の県は再取得しない
      if (document.body.dataset.prefecture === id) {
        htmlDocument = document;
      } else {
        const response = await fetch(pageUrl);

        if (!response.ok) {
          return emptyData;
        }

        const htmlText = await response.text();

        htmlDocument = new DOMParser().parseFromString(
          htmlText,
          "text/html"
        );
      }

      /* ========================================
         観光スポット名
      ======================================== */

      const spotTitleElement =
        htmlDocument.querySelector(".spot-title");

      const spotName = spotTitleElement
        ? spotTitleElement.textContent.trim()
        : "";

      /* ========================================
         メイン画像
      ======================================== */

      const photoElement =
        htmlDocument.querySelector(".spot-photo");

      const photo = photoElement
        ? resolveImagePath(
            photoElement.getAttribute("src"),
            pageUrl
          )
        : null;

      /* ========================================
         観光タイプアイコン
      ======================================== */

      const typeElement =
        htmlDocument.querySelector(".spot-type-icon");

      const typeIcon = typeElement
        ? resolveImagePath(
            typeElement.getAttribute("src"),
            pageUrl
          )
        : null;

      const typeName = typeElement
        ? typeElement.getAttribute("alt") || ""
        : "";

      /* ========================================
         星評価
      ======================================== */

      const ratingImagePath =
        findRatingImage(htmlDocument);

      let rating = 0;

      if (ratingImagePath) {
        const extractedRating =
          extractRating(ratingImagePath);

        if (extractedRating !== null) {
          const ratingImageUrl = resolveImagePath(
            ratingImagePath,
            pageUrl
          );

          const exists = await imageExists(
            ratingImageUrl
          );

          if (exists) {
            rating = extractedRating;
          }
        }
      }

      return {
        id: id,
        name: name,
        file: file,
        url: pageUrl.href,
        rating: rating,
        spotName: spotName,
        photo: photo,
        typeIcon: typeIcon,
        typeName: typeName,
        order: order,
        exists: true
      };

    } catch (error) {
      console.warn(
        `${name}の情報取得に失敗しました。`,
        error
      );

      return emptyData;
    }
  }

  /* ========================================
     全47都道府県の詳細情報を取得
  ======================================== */

  async function loadAllDetails() {
    const results = await Promise.all(
      prefectures.map(
        async (prefecture, index) => {
          const details = await getPrefectureDetails(
            prefecture,
            index
          );

          return [details.id, details];
        }
      )
    );

    return Object.fromEntries(results);
  }

  /* ========================================
     評価データだけを抽出

     既存のranking.jsとの互換性を維持
  ======================================== */

  const detailsPromise = loadAllDetails();

  window.PREFECTURE_DETAILS_PROMISE =
    detailsPromise;

  window.PREFECTURE_RATINGS_PROMISE =
    detailsPromise.then(details => {
      const ratings = {};

      for (const [id, prefecture] of Object.entries(details)) {
        ratings[id] = prefecture.rating;
      }

      return ratings;
    });

})();
