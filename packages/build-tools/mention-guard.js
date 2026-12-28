/**
 * Stops an agent from writing a persona's name as an `@` mention on GitHub.
 *
 * Real people own those handles, and this repo is public. A mention notifies them and subscribes them to the
 * thread, and deleting the text takes neither back, so it has to be caught before it is sent. The rule is in
 * the root `CLAUDE.md`, under "Agent skills".
 *
 * `.claude/settings.json` runs this before each shell command Claude Code makes. When the command writes to
 * GitHub, or makes a commit, it looks for a mention in the command and in any file the command sends. A name
 * inside backticks passes, because GitHub does not notify for code.
 *
 * It does not see a file whose path the shell works out when it runs (`"$DIR"/body.md`), a commit message
 * typed in an editor, or a GitHub tool other than `gh`. It imports only Node's own modules, so it works in a
 * checkout that has not run `npm ci`.
 */
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** The agents under `plugins/`. A test fails when this list and those files disagree. */
export const PERSONAS = ["anna", "daniel", "esther", "joseph", "sarah"];

/** `@name` as GitHub reads it: not part of an address, a longer handle, a package or a path. */
const MENTION = new RegExp(
  `(?<![\\w\`/.@-])@(${PERSONAS.join("|")})(?![\\w/-]|\\.\\w)`,
  "i"
);

const GH_WRITE =
  /\bgh\s[^\n]*?\b(create|edit|comment|review|close|reopen|merge|api)\b/;
const COMMIT = /\bgit\s[^\n]*?\b(commit|tag|merge|notes)\b/;

/** The flags of `gh` and `git` that name a file to send, and `gh api`'s `field=@file`. */
const FILE =
  /(?:\s(?:--body-file|--notes-file|--input|--file|-F)[=\s]\s*|=@)("[^"\n]+"|'[^'\n]+'|[^\s"'`;&|<>()]+)/g;

/** The first persona mention in `text`, or `null`. */
export function findMention(text) {
  const prose = text
    // In a double-quoted shell string a backtick is written \`.
    .replace(/\\`/g, "`")
    .replace(/^(\s*)(```+|~~~+)[^\n]*\n[\s\S]*?^\s*\2/gm, "$1")
    .replace(/(`+)[^`\n]+\1/g, "``");
  return prose.match(MENTION)?.[0] ?? null;
}

/**
 * @param {string} command The shell command about to run.
 * @param {string} cwd The directory it runs in.
 * @param {(path: string) => string} readFile Reads a file the command sends.
 * @returns {string | null} Why the command is refused, or `null` to leave it alone.
 */
export function judge(command, cwd, readFile) {
  if (!GH_WRITE.test(command) && !COMMIT.test(command)) {
    return null;
  }
  const refuse = (mention, where) =>
    `${where} has "${mention}", which notifies a stranger on GitHub who owns that handle. Write the plain name, "${mention.slice(
      1
    )}", or put it in backticks. See "Agent skills" in CLAUDE.md.`;

  const typed = findMention(command);
  if (typed) {
    return refuse(typed, "This command");
  }
  const [, dir] = command.match(/^\s*cd\s+("[^"]+"|'[^']+'|[^\s;&]+)/) ?? [];
  const path = (word) =>
    word
      .replace(/^[\w[\]]+=@/, "")
      .replace(/^(["'])(.*)\1$/, "$2")
      .replace(/^~(?=\/|$)/, homedir());
  const base = dir ? resolve(cwd, path(dir)) : cwd;
  for (const [, word] of command.matchAll(FILE)) {
    let text;
    try {
      text = readFile(resolve(base, path(word)));
    } catch {
      // Not a file: `-F` also takes a `gh api` field, and stdin is `-`, whose text is in the command.
      continue;
    }
    const sent = findMention(text);
    if (sent) {
      return refuse(sent, path(word));
    }
  }
  return null;
}

function main() {
  const { tool_input: input, cwd } = JSON.parse(readFileSync(0, "utf8"));
  const reason = judge(input?.command ?? "", cwd, (file) =>
    readFileSync(file, "utf8")
  );
  if (reason) {
    console.log(
      JSON.stringify({
        hookSpecificOutput: {
          hookEventName: "PreToolUse",
          permissionDecision: "deny",
          permissionDecisionReason: reason,
        },
      })
    );
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}
