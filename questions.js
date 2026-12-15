// 問題のデータ
// 1問ごとに「問題文・選択肢・正解の番号（0から数える）・分野」を書く。
// HTML・CSS・JavaScript・Git を2問ずつ、全8問。
// 分野は、分野を選んで解くときに使う（app.js の CATEGORIES と同じ名前にする）。
const QUESTIONS = [
  {
    question: "HTML で、いちばん大きな見出しを表すタグはどれ？",
    choices: ["<h1>", "<h6>", "<head>", "<title>"],
    answer: 0,
    category: "HTML",
  },
  {
    question: "HTML で、ほかのページへのリンクを作るタグはどれ？",
    choices: ["<p>", "<img>", "<link>", "<a>"],
    answer: 3,
    category: "HTML",
  },
  {
    question: "CSS で、文字の色を変えるプロパティはどれ？",
    choices: ["background", "font-weight", "color", "border"],
    answer: 2,
    category: "CSS",
  },
  {
    question: "CSS で、文字の大きさを変えるプロパティはどれ？",
    choices: ["color", "font-size", "margin", "text-align"],
    answer: 1,
    category: "CSS",
  },
  {
    question: "JavaScript で、開発者ツールのコンソールに文字を出す命令はどれ？",
    choices: ["alert()", "console.log()", "document.title", "print()"],
    answer: 1,
    category: "JavaScript",
  },
  {
    question: "JavaScript で、あとから値を入れ替えない入れ物（定数）を作る言葉はどれ？",
    choices: ["let", "var", "const", "function"],
    answer: 2,
    category: "JavaScript",
  },
  {
    question: "Git で、どのファイルが変わったか、今の状態を見るコマンドはどれ？",
    choices: ["git push", "git add", "git init", "git status"],
    answer: 3,
    category: "Git",
  },
  {
    question: "Git で、手元の記録を GitHub に送るコマンドはどれ？",
    choices: ["git pull", "git push", "git commit", "git clone"],
    answer: 1,
    category: "Git",
  },
];
