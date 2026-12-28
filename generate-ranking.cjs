/* ========================================
   むうタビ！
   ランキングJSON自動生成

   ・Cloudflare Pagesのビルド時に実行
   ・47都道府県のHTMLを解析
   ・星評価を画像名から取得
   ・メイン画像を自動取得
   ・観光タイプアイコンを自動取得
   ・観光スポット名を自動取得
   ・ランキング情報をJSONにまとめる
   ・追加ライブラリ不要
======================================== */

"use strict";

const fs = require("node:fs");
const path = require("node:path");

/* ========================================
   基本設定
======================================== */

const ROOT_DIR = __dirname;

const OUTPUT_FILE = path.join(
  ROOT_DIR,
  "ranking-data.json"
);

const TOTAL_PREFECTURES = 47;

/* ========================================
   47都道府県のファイル一覧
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
   HTML文字列をデコード
======================================== */

function decodeHtml(text) {
  return String(text || "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) =>
      String.fromCodePoint(Number(n))
    )
    .replace(/&#x([0-9a-f]+);/gi, (_, n) =>
      String.fromCodePoint(parseInt(n, 16))
    );
}

/* ========================================
   HTMLタグから属性を取得
======================================== */

function getAttribute(tag, attributeName) {
  const regex = new RegExp(
    "\\b" + attributeName +
    "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)')",
    "i"
  );

  const match = tag.match(regex);

  if (!match) {
    return null;
  }

  return decodeHtml(match[1] ?? match[2]);
}

/* ========================================
   指定したクラスのHTMLタグを取得
======================================== */

function findTagByClass(
  html,
  tagName,
  className
) {
  const regex = new RegExp(
    "<" + tagName + "\\b(?:[^\"'>]|\"[^\"]*\"|'[^']*')*>",
    "gi"
  );

  const tags = html.match(regex) || [];

  return tags.find(tag => {
    const classes = (
      getAttribute(tag, "class") || ""
    ).split(/\s+/);

    return classes.includes(className);
  }) || null;
}

/* ========================================
   画像パスを整理

   ./images/xxx.png
   → images/xxx.png

   ranking.htmlから参照できる形にする
======================================== */

function normalizeImagePath(imagePath) {
  if (!imagePath) {
    return null;
  }

  const cleaned = imagePath
    .split("?")[0]
    .split("#")[0]
    .replace(/^\.?\//, "");

  if (!cleaned || cleaned.startsWith("..")) {
    return null;
  }

  return cleaned;
}

/* ========================================
   画像ファイルの存在確認
======================================== */

function imageExists(imagePath) {
  if (!imagePath) {
    return false;
  }

  try {
    const decodedPath = decodeURIComponent(imagePath);

    const fullPath = path.resolve(
      ROOT_DIR,
      decodedPath
    );

    // リポジトリの外側は参照させない
    if (
      fullPath !== ROOT_DIR &&
      !fullPath.startsWith(ROOT_DIR + path.sep)
    ) {
      return false;
    }

    return fs.existsSync(fullPath) &&
      fs.statSync(fullPath).isFile();

  } catch (error) {
    return false;
  }
}

/* ========================================
   星画像ファイル名から評価を取得

   例：
   星2.5_本文.png → 2.5
   星4.5_本文.png → 4.5
   星5_タイトル.png → 5
======================================== */

function extractRating(imagePath) {
  if (!imagePath) {
    return null;
  }

  let fileName;

  try {
    fileName = decodeURIComponent(
      imagePath.split("?")[0]
        .split("#")[0]
        .split("/")
        .pop()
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
    rating < 0 ||
    rating > 5 ||
    !Number.isInteger(rating * 2)
  ) {
    return null;
  }

  return rating;
}

/* ========================================
   HTMLから星評価を取得

   本文用を優先
   なければタイトル用

   対応画像が存在しなければ0点
======================================== */

function getRating(html) {
  const imgTags = html.match(
    /<img\b[^>]*>/gi
  ) || [];

  const candidates = imgTags
    .map(tag => {
      const src = getAttribute(tag, "src");
      const rating = extractRating(src);

      if (rating === null) {
        return null;
      }

      const filename = decodeURIComponent(
        src.split("?")[0].split("#")[0]
          .split("/").pop()
      );

      return {
        src,
        rating,
        isBody: filename.endsWith("_本文.png")
      };
    })
    .filter(Boolean);

  // 本文用を優先する
  candidates.sort((a, b) =>
    Number(b.isBody) - Number(a.isBody)
  );

  const selected = candidates[0];

  if (!selected) {
    return 0;
  }

  const imagePath = normalizeImagePath(
    selected.src
  );

  if (!imageExists(imagePath)) {
    return 0;
  }

  return selected.rating;
}

/* ========================================
   観光スポット名を取得
======================================== */

function getSpotName(html) {
  const match = html.match(
    /<h1\b([^>]*)>([\s\S]*?)<\/h1>/gi
  );

  if (!match) {
    return "";
  }

  const target = match.find(tag => {
    const openingTag = tag.match(
      /<h1\b[^>]*>/i
    );

    return openingTag &&
      (getAttribute(openingTag[0], "class") || "")
        .split(/\s+/)
        .includes("spot-title");
  });

  if (!target) {
    return "";
  }

  return decodeHtml(
    target
      .replace(/<[^>]*>/g, "")
      .trim()
  );
}

/* ========================================
   HTMLから画像の情報を取得
======================================== */

function getImageInfo(html, className) {
  const tag = findTagByClass(
    html,
    "img",
    className
  );

  if (!tag) {
    return {
      src: null,
      alt: ""
    };
  }

  const src = normalizeImagePath(
    getAttribute(tag, "src")
  );

  return {
    src: src && imageExists(src) ? src : null,
    alt: getAttribute(tag, "alt") || ""
  };
}

/* ========================================
   1都道府県の情報を取得
======================================== */

function getPrefectureData(prefecture, order) {
  const [id, name, originalFile] = prefecture;

  let file = originalFile;

  // 以前の新潟県ファイル名にも対応
  if (
    id === "niigata" &&
    !fs.existsSync(path.join(ROOT_DIR, file)) &&
    fs.existsSync(path.join(ROOT_DIR, "nigata.html"))
  ) {
    file = "nigata.html";
  }

  const filePath = path.join(
    ROOT_DIR,
    file
  );

  const emptyData = {
    id,
    name,
    file,
    url: "./" + file,
    rating: 0,
    spotName: "",
    photo: null,
    typeIcon: null,
    typeName: "",
    order,
    exists: false
  };

  // HTMLが存在しない場合は0点
  if (!fs.existsSync(filePath)) {
    console.warn(
      `[未作成] ${name}: ${file}`
    );

    return emptyData;
  }

  try {
    const html = fs.readFileSync(
      filePath,
      "utf8"
    );

    const rating = getRating(html);

    const spotName = getSpotName(html);

    const photo = getImageInfo(
      html,
      "spot-photo"
    );

    const typeIcon = getImageInfo(
      html,
      "spot-type-icon"
    );

    return {
      id,
      name,
      file,
      url: "./" + file,
      rating,
      spotName,
      photo: photo.src,
      typeIcon: typeIcon.src,
      typeName: typeIcon.alt,
      order,
      exists: true
    };

  } catch (error) {
    console.error(
      `[取得失敗] ${name}:`,
      error.message
    );

    return emptyData;
  }
}

/* ========================================
   全47都道府県の情報を取得
======================================== */

function generateRankingData() {
  const details = prefectures.map(
    (prefecture, index) =>
      getPrefectureData(prefecture, index)
  );

  const data = {
    total: TOTAL_PREFECTURES,
    generatedAt: new Date().toISOString(),
    prefectures: details
  };

  fs.writeFileSync(
    OUTPUT_FILE,
    JSON.stringify(data, null, 2) + "\n",
    "utf8"
  );

  const ratedCount = details.filter(
    item => item.rating >= 2.5
  ).length;

  console.log(
    "========================================"
  );
  console.log("むうタビ！ランキングJSON生成完了");
  console.log(`全都道府県数: ${details.length}`);
  console.log(`ランキング掲載数: ${ratedCount}`);
  console.log(`出力先: ${OUTPUT_FILE}`);
  console.log(
    "========================================"
  );
}

/* ========================================
   実行
======================================== */

generateRankingData();
