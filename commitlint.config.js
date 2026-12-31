/*
 * What a commit message looks like here: https://www.conventionalcommits.org, and one line that says what is true now
 * that wasn't before. Read by commitlint (the commit-msg hook, and CI) and by the questions of `pnpm commit`.
 */

/** @type {[kind: string, when: string][]} */
const KINDS = [
  ["feat", "it can do something it couldn't"],
  ["fix", "it did something wrong, and doesn't anymore"],
  ["docs", "only what people read about it"],
  ["test", "tests and labs"],
  ["perf", "the same, faster"],
  ["refactor", "the same, written better"],
  ["style", "only the looks of the code"],
  ["build", "how it is built, and what it depends on"],
  ["ci", "what runs on GitHub"],
  ["chore", "whatever is left"],
  ["revert", "takes an earlier commit back"],
];

/** Tools and bots that put their own name under a commit. GitHub then lists them as contributors, for good. */
const TOOL =
  /^co-authored-by:.*<[^>]*(@anthropic\.com|@openai\.com|@cursor\.com|\+copilot@users\.noreply\.github\.com|\[bot\]@users\.noreply\.github\.com)>/im;

export default {
  extends: ["@commitlint/config-conventional"],
  plugins: [
    {
      rules: {
        "only-people-sign": ({ raw }) => [
          !TOOL.test(raw ?? ""),
          "only people sign: take out the Co-Authored-By line of the assistant or bot",
        ],
      },
    },
  ],
  rules: {
    "type-enum": [2, "always", KINDS.map(([kind]) => kind)],
    // "docs: Nagnet, with new pictures" starts with a name
    "subject-case": [0],
    // links are as long as they are
    "body-max-line-length": [0],
    "footer-max-line-length": [0],
    "only-people-sign": [2, "always"],
  },
  /** @type {import("cz-git").CommitizenGitOptions} */
  prompt: {
    messages: {
      type: "What kind of change is it?",
      scope: "Only one part of the repository? (optional)",
      customScope: "Which part?",
      subject: "What is true now that wasn't before?\n",
      body: "Why, if the line above doesn't say it (optional, | starts a new line):\n",
      footerPrefixesSelect: "Does it close an issue? (optional)",
      customFooterPrefix: "What comes before the number?",
      footer: "Which one? For example #31:\n",
      confirmCommit: "Commit it like this?",
    },
    types: KINDS.map(([value, when]) => ({ value, name: `${value.padEnd(9)} ${when}` })),
    scopes: ["lab", "desk"],
    emptyScopesAlias: "no, all of it",
    customScopesAlign: "top",
    allowCustomIssuePrefix: false,
    issuePrefixes: [{ value: "Closes", name: "Closes    it is done with this" }],
    // a website has no versions to break
    skipQuestions: ["breaking"],
  },
};
