// クイズの動き
// 最初に分野を選ぶ。選んだ分野の問題を1問ずつ出し、全問を解いたら点数を出して、
// 分野ごとの記録をブラウザ（localStorage）に残す。
// 問題は毎回ランダムな順に出す（選択肢の並びはそのまま）。

const categoryScreenEl = document.getElementById("category-screen");
const categoriesEl = document.getElementById("categories");

const quizScreenEl = document.getElementById("quiz-screen");
const quizCategoryEl = document.getElementById("quiz-category");
const quitButton = document.getElementById("quit-button");
const progressEl = document.getElementById("progress");
const questionEl = document.getElementById("question");
const choicesEl = document.getElementById("choices");
const resultEl = document.getElementById("result");
const nextButton = document.getElementById("next-button");

const resultScreenEl = document.getElementById("result-screen");
const resultTitleEl = document.getElementById("result-title");
const resultCategoryEl = document.getElementById("result-category");
const scoreEl = document.getElementById("score");
const lastScoreEl = document.getElementById("last-score");
const bestScoreEl = document.getElementById("best-score");
const saveErrorEl = document.getElementById("save-error");
const retryButton = document.getElementById("retry-button");
const changeCategoryButton = document.getElementById("change-category-button");

// 選べる分野（「すべて」のほかは、questions.js の category と同じ名前にする）
const ALL_CATEGORY = "すべて";
const CATEGORIES = [ALL_CATEGORY, "HTML", "CSS", "JavaScript", "Git"];

// 記録を残すときの名前（キー）
// 「すべて」はこの名前のまま、ほかの分野は後ろに「-HTML」のように分野の名前を付ける。
const STORAGE_KEY = "ai-dev-intro-quiz";

let currentCategory = ALL_CATEGORY; // 今選んでいる分野
let currentIndex = 0; // 今が何問目か（0から数える）
let correctCount = 0; // 正解した数
let quizQuestions = []; // 今回の出題の順に並べた問題

// 配列の並びを入れ替えた写しを返す（フィッシャー–イェーツ）
// 元の配列（QUESTIONS）は変えない。
function shuffle(list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const temp = copy[i];
    copy[i] = copy[j];
    copy[j] = temp;
  }
  return copy;
}

// 分野の問題だけを取り出す（「すべて」なら全問）
function getQuestions(category) {
  if (category === ALL_CATEGORY) {
    return QUESTIONS;
  }
  return QUESTIONS.filter((item) => item.category === category);
}

// 分野のボタンを、問題の数を付けて並べる
function createCategoryButtons() {
  CATEGORIES.forEach((category) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "choice";
    button.textContent = category + "（" + getQuestions(category).length + "問）";
    button.addEventListener("click", () => startQuiz(category));
    categoriesEl.appendChild(button);
  });
}

// 分野を選ぶ画面に戻る（問題の途中で戻ったときは、記録を保存しない）
function showCategoryScreen() {
  quizScreenEl.hidden = true;
  resultScreenEl.hidden = true;
  categoryScreenEl.hidden = false;
  categoriesEl.querySelector("button").focus();
}

// 選んだ分野の問題を、順を入れ替えて最初から出す
function startQuiz(category) {
  currentCategory = category;
  quizQuestions = shuffle(getQuestions(category));
  currentIndex = 0;
  correctCount = 0;

  quizCategoryEl.textContent = "分野：" + category;
  categoryScreenEl.hidden = true;
  resultScreenEl.hidden = true;
  quizScreenEl.hidden = false;
  showQuestion();
}

// 今の問題を出す
function showQuestion() {
  const current = quizQuestions[currentIndex];

  progressEl.textContent = "第" + (currentIndex + 1) + "問 / 全" + quizQuestions.length + "問";
  questionEl.textContent = current.question;

  // 前の問題の選択肢・正誤の表示を消す
  choicesEl.textContent = "";
  resultEl.textContent = "";
  resultEl.className = "result";
  nextButton.hidden = true;

  // 選択肢をボタンにして並べる
  current.choices.forEach((choice, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "choice";
    button.textContent = choice;
    button.addEventListener("click", () => checkAnswer(index));
    choicesEl.appendChild(button);
  });

  // キーボードの位置（フォーカス）を問題文に移す
  questionEl.focus();
}

// 選んだ答えを正解の番号と比べて、結果を出す
function checkAnswer(selected) {
  const current = quizQuestions[currentIndex];

  // 答えた後は選択肢を押せないようにし、
  // 正解のボタンは緑、選んだボタンが不正解なら赤にする
  const buttons = choicesEl.querySelectorAll("button");
  buttons.forEach((button, index) => {
    button.disabled = true;
    if (index === current.answer) {
      button.classList.add("is-correct");
    } else if (index === selected) {
      button.classList.add("is-wrong");
    }
    // 自分が選んだボタンには印を付ける（枠を太くする）
    if (index === selected) {
      button.classList.add("is-selected");
    }
  });

  if (selected === current.answer) {
    correctCount++;
    resultEl.textContent = "正解！";
    resultEl.className = "result correct";
  } else {
    const correctText = current.choices[current.answer];
    resultEl.textContent = "不正解…（正解は " + correctText + "）";
    resultEl.className = "result wrong";
  }

  // 次へ進むボタンを出す（最後の問題では「結果を見る」）
  const isLast = currentIndex === quizQuestions.length - 1;
  nextButton.textContent = isLast ? "結果を見る" : "次の問題";
  nextButton.hidden = false;
  nextButton.focus();
}

// 「次の問題」「結果を見る」を押したとき
nextButton.addEventListener("click", () => {
  currentIndex++;
  if (currentIndex < quizQuestions.length) {
    showQuestion();
  } else {
    showResult();
  }
});

// 今の分野の記録の名前（キー）を返す
function getStorageKey() {
  return currentCategory === ALL_CATEGORY ? STORAGE_KEY : STORAGE_KEY + "-" + currentCategory;
}

// 今の分野の記録を読む（無いとき・読めないときは null）
function loadRecord() {
  try {
    const text = localStorage.getItem(getStorageKey());
    return text ? JSON.parse(text) : null;
  } catch (error) {
    return null;
  }
}

// 今の分野の記録を書く（書けたら true）
function saveRecord(record) {
  try {
    localStorage.setItem(getStorageKey(), JSON.stringify(record));
    return true;
  } catch (error) {
    return false;
  }
}

// 「〇問中 〇問」の文にする
function formatScore(result) {
  return result.total + "問中 " + result.score + "問";
}

// 正解の割合（後で問題の数が変わっても比べられるように）
function rate(result) {
  return result.total > 0 ? result.score / result.total : 0;
}

// 全問を解いた後：点数を出し、記録を更新して、前回の点数と最高点を出す
function showResult() {
  const now = { score: correctCount, total: quizQuestions.length };

  // 今回の結果を保存する前に、前の記録を読む
  const record = loadRecord();
  const last = record && record.last ? record.last : null;
  const best = record && record.best ? record.best : null;

  // 最高点は今回の点数も含めて一番よいもの
  const newBest = best && rate(best) >= rate(now) ? best : now;

  const saved = saveRecord({ last: now, best: newBest });

  resultCategoryEl.textContent = "分野：" + currentCategory;
  scoreEl.textContent = formatScore(now) + " 正解";
  lastScoreEl.textContent = last
    ? "前回の点数：" + formatScore(last) + " 正解"
    : "前回の記録はありません";
  bestScoreEl.textContent = "最高点：" + formatScore(newBest) + " 正解";
  saveErrorEl.hidden = saved;

  quizScreenEl.hidden = true;
  resultScreenEl.hidden = false;

  // キーボードの位置（フォーカス）を「結果」の見出しに移す
  resultTitleEl.focus();
}

// 「もう一度」を押したとき：同じ分野を、出題の順を入れ替えて最初から解き直す
retryButton.addEventListener("click", () => startQuiz(currentCategory));

// 「分野を選び直す」（問題の画面・結果の画面）を押したとき：分野を選ぶ画面に戻る
quitButton.addEventListener("click", showCategoryScreen);
changeCategoryButton.addEventListener("click", showCategoryScreen);

// 分野のボタンを並べる（最初は分野を選ぶ画面が出ている）
createCategoryButtons();
