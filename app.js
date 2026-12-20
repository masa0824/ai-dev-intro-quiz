// クイズの動き
// 最初に分野を選ぶ。選んだ分野の問題を1問ずつ出し、全問を解いたら点数を出して、
// 分野ごとの記録をブラウザ（localStorage）に残す。
// 問題は毎回ランダムな順に出す（選択肢の並びはそのまま）。
// 1問ごとに制限時間（タイマー）を付けられる。時間が切れたら不正解にする。

const categoryScreenEl = document.getElementById("category-screen");
const categoriesEl = document.getElementById("categories");
const timerCheckbox = document.getElementById("timer-checkbox");
const timerSettingTextEl = document.getElementById("timer-setting-text");

const quizScreenEl = document.getElementById("quiz-screen");
const quizCategoryEl = document.getElementById("quiz-category");
const quitButton = document.getElementById("quit-button");
const progressEl = document.getElementById("progress");
const timerEl = document.getElementById("timer");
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
const missedEl = document.getElementById("missed");
const missedListEl = document.getElementById("missed-list");
const retryButton = document.getElementById("retry-button");
const changeCategoryButton = document.getElementById("change-category-button");

// 選べる分野（「すべて」のほかは、questions.js の category と同じ名前にする）
const ALL_CATEGORY = "すべて";
const CATEGORIES = [ALL_CATEGORY, "HTML", "CSS", "JavaScript", "Git"];

// 記録を残すときの名前（キー）
// 「すべて」はこの名前のまま、ほかの分野は後ろに「-HTML」のように分野の名前を付ける。
const STORAGE_KEY = "ai-dev-intro-quiz";

// 1問の制限時間（秒）。変えるときはここだけを直す（画面の文字もこの数字から作る）
const TIME_LIMIT_SECONDS = 20;

// 残りがこの秒数以下になったら、残りの秒数に is-low を付ける
const LOW_TIME_SECONDS = 5;

// 「制限時間を付ける」の設定を残すときの名前（キー）。点数の記録とは別に残す
const TIMER_SETTING_KEY = "ai-dev-intro-quiz-timer-enabled";

let currentCategory = ALL_CATEGORY; // 今選んでいる分野
let currentIndex = 0; // 今が何問目か（0から数える）
let correctCount = 0; // 正解した数
let missedQuestions = []; // まちがえた問題（時間切れも入れる）
let quizQuestions = []; // 今回の出題の順に並べた問題
let timerId = null; // 動いている時計の番号（止まっているときは null）
let timerEndTime = 0; // 今の問題の時間が切れる時刻（ミリ秒）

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

// 分野のボタンを、問題の数を付けて並べる（0問の分野は押せないようにする）
function createCategoryButtons() {
  CATEGORIES.forEach((category) => {
    const count = getQuestions(category).length;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "choice";
    button.textContent = category + "（" + count + "問）";
    button.disabled = count === 0;
    button.addEventListener("click", () => startQuiz(category));
    categoriesEl.appendChild(button);
  });
}

// 「制限時間を付ける」の設定を読む（無いとき・読めないときは、付ける）
function loadTimerSetting() {
  try {
    return localStorage.getItem(TIMER_SETTING_KEY) !== "off";
  } catch (error) {
    return true;
  }
}

// 「制限時間を付ける」の設定を書く（書けなくても、ページを開いている間は選んだとおりに動く）
function saveTimerSetting(enabled) {
  try {
    localStorage.setItem(TIMER_SETTING_KEY, enabled ? "on" : "off");
  } catch (error) {
    // 次に開いたときに元に戻るだけなので、何もしない
  }
}

// 時計を始める（「制限時間を付ける」が外れているときは、残りの秒数を隠して何もしない）
function startTimer() {
  stopTimer();
  timerEl.hidden = !timerCheckbox.checked;
  if (!timerCheckbox.checked) {
    return;
  }
  timerEndTime = Date.now() + TIME_LIMIT_SECONDS * 1000;
  timerId = setInterval(updateTimer, 200);
  updateTimer();
}

// 時計を止める（残りの秒数の表示は、止めたときのまま残す）
function stopTimer() {
  clearInterval(timerId);
  timerId = null;
}

// 残りの秒数を出し、0になったら時間切れにする
// 1ずつ引くと、ほかのタブを見ている間にずれるので、時間が切れる時刻と今の時刻の差で出す。
function updateTimer() {
  const leftSeconds = Math.max(0, Math.ceil((timerEndTime - Date.now()) / 1000));
  timerEl.textContent = "残り " + leftSeconds + "秒";
  timerEl.classList.toggle("is-low", leftSeconds <= LOW_TIME_SECONDS);
  if (leftSeconds === 0) {
    checkAnswer(null);
  }
}

// 分野を選ぶ画面に戻る（問題の途中で戻ったときは、記録を保存しない）
function showCategoryScreen() {
  stopTimer();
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
  missedQuestions = [];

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

  startTimer();
}

// 選んだ答えを正解の番号と比べて、結果を出す（時間切れのときは selected を null にして呼ぶ）
function checkAnswer(selected) {
  stopTimer();

  const current = quizQuestions[currentIndex];
  const isTimeUp = selected === null;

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
    missedQuestions.push(current);
    const correctText = current.choices[current.answer];
    resultEl.textContent = (isTimeUp ? "時間切れ" : "不正解") + "…（正解は " + correctText + "）";
    resultEl.className = "result wrong";
  }

  // 次へ進むボタンを出す（最後の問題では「結果を見る」）
  const isLast = currentIndex === quizQuestions.length - 1;
  nextButton.textContent = isLast ? "結果を見る" : "次の問題";
  nextButton.hidden = false;

  // キーボードの位置（フォーカス）を「次の問題」に移す。
  // 時間切れのときは問題文に移す（同時に Enter を押して、正解を見ないまま進まないように）
  if (isTimeUp) {
    questionEl.focus();
  } else {
    nextButton.focus();
  }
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

// 1回分の結果が正しい形か（問題の数が1以上の整数で、正解の数が0からその数までの整数か）
function isValidResult(result) {
  return (
    Boolean(result) &&
    Number.isInteger(result.total) &&
    Number.isInteger(result.score) &&
    result.total >= 1 &&
    result.score >= 0 &&
    result.score <= result.total
  );
}

// 今の分野の記録を読む（無いとき・読めないとき・形がおかしいときは null）
function loadRecord() {
  try {
    const text = localStorage.getItem(getStorageKey());
    const record = text ? JSON.parse(text) : null;
    // 前回（last）と最高点（best）は必ずいっしょに保存するので、両方が正しい形のときだけ使う
    return record && isValidResult(record.last) && isValidResult(record.best) ? record : null;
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

// まちがえた問題と正解を、一覧にして出す（全部正解のときは、一覧を隠す）
function showMissedQuestions() {
  missedListEl.textContent = "";
  missedQuestions.forEach((item) => {
    const li = document.createElement("li");
    li.textContent = item.question + "（正解は " + item.choices[item.answer] + "）";
    missedListEl.appendChild(li);
  });
  missedEl.hidden = missedQuestions.length === 0;
}

// 全問を解いた後：点数を出し、記録を更新して、前回の点数と最高点とまちがえた問題を出す
function showResult() {
  stopTimer();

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
  showMissedQuestions();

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

// 「制限時間を付ける」のチェックを変えたとき：設定を残す
timerCheckbox.addEventListener("change", () => saveTimerSetting(timerCheckbox.checked));

// ほかのタブから戻ったとき：残りの秒数をすぐに出し直す
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && timerId !== null) {
    updateTimer();
  }
});

// 「制限時間を付ける」の文字に秒数を入れ、前に選んだ設定に合わせる
timerSettingTextEl.textContent = "制限時間を付ける（1問" + TIME_LIMIT_SECONDS + "秒）";
timerCheckbox.checked = loadTimerSetting();

// 分野のボタンを並べる（最初は分野を選ぶ画面が出ている）
createCategoryButtons();
