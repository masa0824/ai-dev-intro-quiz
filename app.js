// クイズの動き（第14回：1問を出して、正解か不正解かを出す）

const questionEl = document.getElementById("question");
const choicesEl = document.getElementById("choices");
const resultEl = document.getElementById("result");

// 1問目を使う
const current = QUESTIONS[0];

// 問題文を出す
questionEl.textContent = current.question;

// 選択肢をボタンにして並べる
current.choices.forEach((choice, index) => {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "choice";
  button.textContent = choice;
  button.addEventListener("click", () => checkAnswer(index));
  choicesEl.appendChild(button);
});

// 選んだ答えを正解の番号と比べて、結果を出す
function checkAnswer(selected) {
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
    resultEl.textContent = "正解！";
    resultEl.className = "result correct";
  } else {
    const correctText = current.choices[current.answer];
    resultEl.textContent = "不正解…（正解は " + correctText + "）";
    resultEl.className = "result wrong";
  }
}
