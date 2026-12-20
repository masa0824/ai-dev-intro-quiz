// クイズの自動テスト
// tests.html をブラウザで開くと動く。本物の questions.js と app.js を読み込み、
// ボタンを押して、画面に出た文字が「こうなってほしい動き」と同じかを確かめる。
//
// 全体を (() => { ... })() で囲むのは、ここで付けた名前が app.js の名前とぶつからないようにするため。
(() => {
  // ---------- 1. 利用者の記録を守る ----------

  // テスト用の「にせの保存場所」。ページを閉じると消える
  const fakeData = new Map();
  const fakeStorage = {
    getItem: (key) => (fakeData.has(key) ? fakeData.get(key) : null),
    setItem: (key, value) => {
      fakeData.set(key, String(value));
    },
    removeItem: (key) => {
      fakeData.delete(key);
    },
    clear: () => {
      fakeData.clear();
    },
  };

  // app.js が動く前に、本物の保存場所（localStorage）を、にせの保存場所に差し替える。
  // 本物には一度も書かないので、途中でエラーが起きても、点数の記録と設定は変わらない。
  function replaceStorage() {
    try {
      Object.defineProperty(window, "localStorage", { value: fakeStorage });
      return window.localStorage === fakeStorage;
    } catch (error) {
      return false;
    }
  }

  const isStorageReplaced = replaceStorage();

  // ---------- 2. 待たずに時間を進める「にせの時計」 ----------

  // app.js の時計が使っている3つの命令を、テストの間だけ差し替える
  const realNow = Date.now;
  const realSetInterval = window.setInterval;
  const realClearInterval = window.clearInterval;

  let fakeTime = 0; // にせの今の時刻（ミリ秒）
  let nextTimerId = 1;
  const fakeTimers = new Map(); // 動いている時計（番号 → 次に動く時刻など）

  function useFakeClock() {
    fakeTimers.clear();
    Date.now = () => fakeTime;
    window.setInterval = (callback, delay) => {
      const id = nextTimerId;
      nextTimerId++;
      fakeTimers.set(id, { callback: callback, delay: delay, nextTime: fakeTime + delay });
      return id;
    };
    window.clearInterval = (id) => {
      fakeTimers.delete(id);
    };
  }

  function useRealClock() {
    Date.now = realNow;
    window.setInterval = realSetInterval;
    window.clearInterval = realClearInterval;
  }

  // にせの時刻を進める。その間に動くはずの時計を、早い順に動かす
  function advanceSeconds(seconds) {
    const goal = fakeTime + seconds * 1000;
    while (true) {
      const timers = Array.from(fakeTimers.values()).filter((timer) => timer.nextTime <= goal);
      if (timers.length === 0) {
        break;
      }
      timers.sort((a, b) => a.nextTime - b.nextTime);
      const timer = timers[0];
      fakeTime = timer.nextTime;
      timer.nextTime += timer.delay;
      timer.callback();
    }
    fakeTime = goal;
  }

  // ---------- 3. 値を比べる ----------

  // 期待した値と実際の値が違ったときのエラー
  class CheckError extends Error {
    constructor(expected, actual) {
      super("期待した値と実際の値が違います");
      this.expected = expected;
      this.actual = actual;
    }
  }

  // 実際の値が期待した値と同じかを確かめる（label は、何の値かを表す文字）
  function check(label, actual, expected) {
    if (actual !== expected) {
      throw new CheckError(label + "：" + expected, label + "：" + actual);
    }
  }

  // ---------- 4. 利用者の代わりに画面を使う ----------

  const ALL = "すべて";
  const CATEGORY_NAMES = ["HTML", "CSS", "JavaScript", "Git"];
  const NO_RECORD = "前回の記録はありません";

  function byId(id) {
    return document.getElementById(id);
  }

  function getText(id) {
    return byId(id).textContent;
  }

  // ボタンを押す（隠れているボタンと押せないボタンは、利用者も押せないのでエラーにする）
  function press(button) {
    if (button.disabled || button.hidden || button.closest("section").hidden) {
      throw new Error("「" + button.textContent + "」のボタンを押せません");
    }
    button.click();
  }

  // 分野の問題の数
  function countQuestions(category) {
    return QUESTIONS.filter((item) => category === ALL || item.category === category).length;
  }

  // 「すべて」と、問題が1問以上ある分野
  function getPlayableCategories() {
    return [ALL].concat(CATEGORY_NAMES).filter((category) => countQuestions(category) > 0);
  }

  function getCategoryButton(category) {
    const buttons = Array.from(byId("categories").querySelectorAll("button"));
    const found = buttons.find((button) => button.textContent.startsWith(category + "（"));
    if (!found) {
      throw new Error("分野「" + category + "」のボタンがありません");
    }
    return found;
  }

  function goToCategoryScreen() {
    if (!byId("quiz-screen").hidden) {
      press(byId("quit-button"));
    } else if (!byId("result-screen").hidden) {
      press(byId("change-category-button"));
    }
  }

  function startCategory(category) {
    goToCategoryScreen();
    press(getCategoryButton(category));
  }

  function getChoiceButtons() {
    return Array.from(byId("choices").querySelectorAll("button"));
  }

  // 今、画面に出ている問題を、問題のデータから探す（問題文と選択肢の両方で比べる）
  function getShownQuestion() {
    const choices = getChoiceButtons().map((button) => button.textContent).join("\n");
    const found = QUESTIONS.find(
      (item) => item.question === getText("question") && item.choices.join("\n") === choices
    );
    if (!found) {
      throw new Error("画面の問題が questions.js にありません：" + getText("question"));
    }
    return found;
  }

  // 今の問題に答える（isCorrect が false なら、わざと間違える）
  function answerQuestion(isCorrect) {
    const buttons = getChoiceButtons();
    const correctIndex = getShownQuestion().answer;
    press(buttons[isCorrect ? correctIndex : (correctIndex + 1) % buttons.length]);
  }

  // 今の問題から最後まで解き、結果の画面を出す。
  // 最初の correctCount 問だけ正解し、残りは間違える。出た問題を配列で返す。
  function finishQuiz(correctCount) {
    const shown = [];
    while (byId("result-screen").hidden) {
      // アプリがおかしくて問題が終わらないときに、ここで打ち切る
      if (shown.length > QUESTIONS.length) {
        throw new Error("問題が終わらず、結果の画面が出ません");
      }
      shown.push(getShownQuestion());
      answerQuestion(shown.length <= correctCount);
      press(byId("next-button"));
    }
    return shown;
  }

  function solve(category, correctCount) {
    startCategory(category);
    return finishQuiz(correctCount);
  }

  // 画面に出るはずの点数の文
  function scoreText(total, score) {
    return total + "問中 " + score + "問 正解";
  }

  // 結果の画面の「前回の点数」と「最高点」を確かめる
  function checkRecord(label, expectedLast, expectedBest) {
    check(label, getText("last-score"), expectedLast);
    check(label, getText("best-score"), expectedBest);
  }

  // 結果の画面の「まちがえた問題」の一覧に出ている文
  function getMissedTexts() {
    return Array.from(byId("missed-list").querySelectorAll("li")).map((item) => item.textContent);
  }

  // ---------- 5. テストの中身 ----------

  // 全部の問題を調べて、よくない問題が無いことを確かめる
  function checkAllQuestions(label, isGood) {
    check("問題の数", QUESTIONS.length > 0 ? "1問以上" : "0問", "1問以上");
    const bad = [];
    for (let i = 0; i < QUESTIONS.length; i++) {
      if (!isGood(QUESTIONS[i])) {
        bad.push(i + 1 + "問目");
      }
    }
    check(label, bad.length > 0 ? bad.join("・") : "なし", "なし");
  }

  function isFilledText(value) {
    return typeof value === "string" && value.trim() !== "";
  }

  // 分野のボタンを、今の QUESTIONS から作り直す
  function rebuildCategoryButtons() {
    byId("categories").textContent = "";
    createCategoryButtons();
  }

  const tests = [
    {
      name: "問題のデータ：どの問題にも、問題文がある",
      run: () => {
        checkAllQuestions("問題文が無い問題", (item) => isFilledText(item.question));
      },
    },
    {
      name: "問題のデータ：どの問題にも、選択肢が4つある",
      run: () => {
        checkAllQuestions(
          "選択肢が4つそろっていない問題",
          (item) =>
            Array.isArray(item.choices) &&
            item.choices.length === 4 &&
            [0, 1, 2, 3].every((index) => isFilledText(item.choices[index]))
        );
      },
    },
    {
      name: "問題のデータ：どの問題も、正解の番号が0〜3のどれかになっている",
      run: () => {
        checkAllQuestions("正解の番号が0〜3ではない問題", (item) => [0, 1, 2, 3].includes(item.answer));
      },
    },
    {
      name: "問題のデータ：どの問題も、分野が HTML・CSS・JavaScript・Git のどれかになっている",
      run: () => {
        checkAllQuestions("分野の名前がおかしい問題", (item) => CATEGORY_NAMES.includes(item.category));
      },
    },
    {
      name: "出題の順：入れ替えても、問題が減らない・重ならない",
      run: () => {
        // 並びは毎回変わるので、100回くり返して確かめる
        for (let i = 0; i < 100; i++) {
          const shuffled = shuffle(QUESTIONS);
          check("入れ替えた後の問題の数", shuffled.length, QUESTIONS.length);
          check("重なりを除いた問題の数", new Set(shuffled).size, QUESTIONS.length);
          check(
            "元のデータに無い問題の数",
            shuffled.filter((item) => !QUESTIONS.includes(item)).length,
            0
          );
        }
      },
    },
    {
      name: "出題の順：入れ替えても、元の配列は変わらない",
      run: () => {
        const before = JSON.stringify(QUESTIONS);
        for (let i = 0; i < 100; i++) {
          shuffle(QUESTIONS);
          startCategory(ALL);
          check(
            "元の配列（QUESTIONS）",
            JSON.stringify(QUESTIONS) === before ? "変わらない" : "変わった",
            "変わらない"
          );
        }
      },
    },
    {
      name: "分野：選んだ分野の問題だけが出る（「すべて」は全部の問題が出る）",
      run: () => {
        getPlayableCategories().forEach((category) => {
          const shown = solve(category, 0);
          const others = shown.filter((item) => category !== ALL && item.category !== category);
          const label = "「" + category + "」を選んだとき";
          check(label + "に出た、ほかの分野の問題の数", others.length, 0);
          check(label + "に出た問題の数", shown.length, countQuestions(category));
          check(label + "に出た、重なりを除いた問題の数", new Set(shown).size, countQuestions(category));
        });
      },
    },
    {
      name: "採点：正解は点数に入る",
      run: () => {
        const total = countQuestions(ALL);
        solve(ALL, total);
        check("全問正解したときの点数", getText("score"), scoreText(total, total));
        solve(ALL, 1);
        check("1問だけ正解したときの点数", getText("score"), scoreText(total, 1));
      },
    },
    {
      name: "採点：不正解は点数に入らない",
      run: () => {
        solve(ALL, 0);
        check("全問不正解のときの点数", getText("score"), scoreText(countQuestions(ALL), 0));
      },
    },
    {
      name: "採点：時間切れは点数に入らない",
      run: () => {
        const total = countQuestions(ALL);
        startCategory(ALL);

        // 時間が切れる1秒前までは、まだ答えられる
        advanceSeconds(TIME_LIMIT_SECONDS - 1);
        check("時間が切れる1秒前の、正誤の表示", getText("result"), "");

        advanceSeconds(1);
        const resultHead = getText("result").slice(0, "時間切れ".length);
        check("時間が切れたときの、正誤の表示の最初の4文字", resultHead, "時間切れ");

        // 残りの問題は全部正解する
        press(byId("next-button"));
        finishQuiz(total - 1);
        check("1問だけ時間切れのときの点数", getText("score"), scoreText(total, total - 1));
      },
    },
    {
      name: "点数の記録：分野ごとに分かれる",
      run: () => {
        const categories = getPlayableCategories();
        const total = countQuestions(ALL);

        // どの分野も、初めて解いたときは前回の記録が無い（ほかの分野の記録が混ざらない）
        categories.forEach((category) => {
          solve(category, 0);
          check("「" + category + "」を初めて解いたとき", getText("last-score"), NO_RECORD);
        });

        // 「すべて」で全問正解しても、ほかの分野の記録は0問のまま
        solve(ALL, total);
        categories.slice(1).forEach((category) => {
          solve(category, 0);
          const zero = scoreText(countQuestions(category), 0);
          checkRecord("「" + category + "」を2回目に解いたとき", "前回の点数：" + zero, "最高点：" + zero);
        });

        // 「すべて」の記録も、ほかの分野を解いた後に残っている
        solve(ALL, 0);
        const full = scoreText(total, total);
        checkRecord("「すべて」をもう一度解いたとき", "前回の点数：" + full, "最高点：" + full);
      },
    },
    {
      name: "点数の記録：前回の点数と最高点が正しい",
      run: () => {
        const total = countQuestions(ALL);
        const zero = scoreText(total, 0);
        const one = scoreText(total, 1);
        const full = scoreText(total, total);

        solve(ALL, 1);
        checkRecord("1回目（1問正解）", NO_RECORD, "最高点：" + one);
        solve(ALL, total);
        checkRecord("2回目（全問正解）", "前回の点数：" + one, "最高点：" + full);
        solve(ALL, 0);
        checkRecord("3回目（0問正解）", "前回の点数：" + full, "最高点：" + full);
        solve(ALL, 1);
        checkRecord("4回目（1問正解）", "前回の点数：" + zero, "最高点：" + full);
      },
    },
    {
      name: "制限時間：チェックを外すと、時間の制限が無い",
      run: () => {
        byId("timer-checkbox").click(); // 始めは付いているので、外れる
        check("チェック", byId("timer-checkbox").checked ? "付いている" : "外れている", "外れている");

        startCategory(ALL);
        check("残りの秒数", byId("timer").hidden ? "出ていない" : "出ている", "出ていない");

        advanceSeconds(TIME_LIMIT_SECONDS * 10);
        check("制限時間の10倍待った後の、正誤の表示", getText("result"), "");

        answerQuestion(true);
        check("その後で正解を選んだときの、正誤の表示", getText("result"), "正解！");
      },
    },
    {
      name: "0問の分野：問題が0問の分野は、ボタンが押せない",
      run: () => {
        // 今は0問の分野が無いので、テストの間だけ、読み込んだデータから Git の問題を抜く
        const emptyCategory = "Git";
        const allQuestions = QUESTIONS.slice();
        const rest = allQuestions.filter((item) => item.category !== emptyCategory);
        try {
          QUESTIONS.splice(0, QUESTIONS.length, ...rest);
          rebuildCategoryButtons();
          check(
            "問題が0問の「" + emptyCategory + "」のボタン",
            getCategoryButton(emptyCategory).disabled ? "押せない" : "押せる",
            "押せない"
          );
          // 問題がある分野のボタンは、押せるまま
          getPlayableCategories().forEach((category) => {
            check(
              "問題がある「" + category + "」のボタン",
              getCategoryButton(category).disabled ? "押せない" : "押せる",
              "押せる"
            );
          });
        } finally {
          // 失敗したときも、抜いた問題とボタンを必ず元に戻す
          QUESTIONS.splice(0, QUESTIONS.length, ...allQuestions);
          rebuildCategoryButtons();
        }
      },
    },
    {
      name: "こわれた記録：記録の形がおかしいときは、記録が無いときと同じに扱う",
      run: () => {
        const brokenRecords = [
          '{"last":{}}',
          '{"best":{}}',
          '{"last":{"score":1}}',
          '{"last":{},"best":{}}',
          "[]",
          "こわれた文字",
        ];
        const zero = scoreText(countQuestions(ALL), 0);

        brokenRecords.forEach((broken) => {
          // 「すべて」の記録に、こわれた記録を入れてから解く
          fakeStorage.clear();
          fakeStorage.setItem(STORAGE_KEY, broken);
          solve(ALL, 0);

          const label = "記録が " + broken + " のとき";
          checkRecord(label, NO_RECORD, "最高点：" + zero);
          check(
            label + "の結果の画面の「undefined」",
            getText("result-screen").includes("undefined") ? "出ている" : "出ていない",
            "出ていない"
          );
        });
      },
    },
    {
      name: "まちがえた問題：不正解と時間切れの問題だけが、正解といっしょに結果の画面に出る",
      run: () => {
        startCategory(ALL);

        // 1問目は時間切れ、2問目は不正解にして、残りの問題は全部正解する
        const missed = [getShownQuestion()];
        advanceSeconds(TIME_LIMIT_SECONDS);
        press(byId("next-button"));
        missed.push(getShownQuestion());
        answerQuestion(false);
        press(byId("next-button"));
        finishQuiz(countQuestions(ALL));

        check("「まちがえた問題」の一覧", byId("missed").hidden ? "出ていない" : "出ている", "出ている");
        check("一覧に出た問題の数", getMissedTexts().length, missed.length);
        missed.forEach((item, index) => {
          const text = item.question + "（正解は " + item.choices[item.answer] + "）";
          check("一覧の" + (index + 1) + "つ目", getMissedTexts()[index], text);
        });
      },
    },
    {
      name: "まちがえた問題：全部正解したときは、一覧が出ない（1回前の一覧も残らない）",
      run: () => {
        const total = countQuestions(ALL);
        solve(ALL, 0);
        check("全問不正解のときの、一覧の問題の数", getMissedTexts().length, total);
        solve(ALL, total);
        check("全問正解のときの一覧", byId("missed").hidden ? "出ていない" : "出ている", "出ていない");
        check("全問正解のときの、一覧の問題の数", getMissedTexts().length, 0);
      },
    },
  ];

  // ---------- 6. テストを動かして、結果を出す ----------

  // ボタンを押したときなどに app.js の中で起きたエラー
  let appErrors = [];
  window.addEventListener("error", (event) => {
    appErrors.push(event.message);
  });

  // どのテストも同じ状態から始める（分野を選ぶ画面・制限時間あり・記録なし）
  function resetApp() {
    goToCategoryScreen();
    if (!byId("timer-checkbox").checked) {
      byId("timer-checkbox").click();
    }
    fakeStorage.clear();
  }

  // 1件を動かす。エラーが起きても「失敗」として返すので、残りのテストは続く
  function runTest(test) {
    appErrors = [];
    useFakeClock();
    try {
      resetApp();
      test.run();
      if (appErrors.length > 0) {
        throw new Error("app.js の中でエラーが起きました");
      }
      return { name: test.name, ok: true };
    } catch (error) {
      const isCheckError = error instanceof CheckError;
      const detail = appErrors.length > 0 ? "（app.js のエラー：" + appErrors.join("、") + "）" : "";
      return {
        name: test.name,
        ok: false,
        expected: isCheckError ? error.expected : "エラーが起きない",
        actual: (isCheckError ? error.actual : "エラー：" + error.message) + detail,
      };
    } finally {
      useRealClock();
    }
  }

  function addElement(parent, tagName, text) {
    const element = document.createElement(tagName);
    element.textContent = text;
    parent.appendChild(element);
    return element;
  }

  // 1件の結果を、画面の一覧に足す
  function showTestResult(result) {
    const item = addElement(byId("test-list"), "li", "");
    item.className = result.ok ? "is-pass" : "is-fail";
    addElement(item, "span", result.ok ? "成功" : "失敗").className = "mark";
    addElement(item, "span", result.name);
    if (!result.ok) {
      const details = addElement(item, "dl", "");
      addElement(details, "dt", "期待した値");
      addElement(details, "dd", result.expected);
      addElement(details, "dt", "実際の値");
      addElement(details, "dd", result.actual);
    }
  }

  // いちばん上の文と、ページの題名に、同じ文を出す
  function showSummary(text) {
    byId("test-summary").textContent = text;
    document.title = text;
  }

  function runAllTests() {
    if (!isStorageReplaced) {
      showSummary("点数の記録を守るしくみが動かないため、テストを始めませんでした");
      return;
    }
    const results = tests.map(runTest);
    results.forEach(showTestResult);
    const okCount = results.filter((result) => result.ok).length;
    const failCount = results.length - okCount;
    showSummary(results.length + "件中 " + okCount + "件 成功・" + failCount + "件 失敗");
  }

  // questions.js と app.js の読み込みが終わってから始める
  window.addEventListener("load", runAllTests);
})();
