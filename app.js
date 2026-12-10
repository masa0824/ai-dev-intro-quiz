// クイズの動き
// 問題を1問ずつ出し、全問を解いたら点数を出して、記録をブラウザ（localStorage）に残す。
// 出題の順は毎回入れ替える（選択肢の並びはそのまま）。

const quizScreenEl = document.getElementById("quiz-screen");
const progressEl = document.getElementById("progress");
const questionEl = document.getElementById("question");
const choicesEl = document.getElementById("choices");
const resultEl = document.getElementById("result");
const nextButton = document.getElementById("next-button");

const resultScreenEl = document.getElementById("result-screen");
const scoreEl = document.getElementById("score");
const lastScoreEl = document.getElementById("last-score");
const bestScoreEl = document.getElementById("best-score");
const saveErrorEl = document.getElementById("save-error");
const retryButton = document.getElementById("retry-button");

// 記録を残すときの名前（キー）
const STORAGE_KEY = "ai-dev-intro-quiz";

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

// 記録を読む（無いとき・読めないときは null）
function loadRecord() {
  try {
    const text = localStorage.getItem(STORAGE_KEY);
    return text ? JSON.parse(text) : null;
  } catch (error) {
    return null;
  }
}

// 記録を書く（書けたら true）
function saveRecord(record) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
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

  scoreEl.textContent = formatScore(now) + " 正解";
  lastScoreEl.textContent = last
    ? "前回の点数：" + formatScore(last) + " 正解"
    : "前回の記録はありません";
  bestScoreEl.textContent = "最高点：" + formatScore(newBest) + " 正解";
  saveErrorEl.hidden = saved;

  quizScreenEl.hidden = true;
  resultScreenEl.hidden = false;
  retryButton.focus();
}

// 「もう一度」を押したとき：出題の順を入れ替えて、最初から解き直す
retryButton.addEventListener("click", () => {
  quizQuestions = shuffle(QUESTIONS);
  currentIndex = 0;
  correctCount = 0;
  resultScreenEl.hidden = true;
  quizScreenEl.hidden = false;
  showQuestion();
});

// 出題の順を入れ替えて、最初の問題を出す
quizQuestions = shuffle(QUESTIONS);
showQuestion();
