#!/usr/bin/env node
/**
 * PreToolUse hook — every dev works with the same skills and agents (`.claude/CLAUDE.md`, "Only what
 * every dev has").
 *
 * Allowed: what the repo carries, and what ships with Claude Code itself — both are the same for
 * every dev. Refused: what one dev added for themselves, which nobody else has.
 *
 *   Skill
 *     ✅ a folder in `.claude/skills/` (or its frontmatter `name`), a command in `.claude/commands/`
 *     ✅ `<plugin>:<skill>` of a plugin `.claude/settings.json` enables
 *     ⛔ any other `<prefix>:<skill>` — an account upload (`design-skills:`), account-synced skills
 *        (`anthropic-skills:`), a plugin a dev installed for themselves
 *     ⛔ a personal skill or command: `~/.claude/skills/<name>/`, `~/.claude/commands/<name>.md`
 *     ✅ any other bare name — a skill bundled with Claude Code (`code-review`, `simplify`, `run`, …)
 *   Agent
 *     ✅ an agent in `.claude/agents/` (file name or frontmatter `name`)
 *     ✅ `<plugin>:<agent>` of a plugin the repo enables; ⛔ any other prefixed agent
 *     ⛔ a personal agent: `~/.claude/agents/<name>.md`
 *     ✅ any other bare type — an agent built into Claude Code (`general-purpose`, `Explore`, …)
 *
 * ⚠️ Built-ins are recognised by being NOTHING ELSE, not by a list of their names: Claude Code adds
 * and renames them between versions, and a hard-coded list would refuse a new one. Plugin and account
 * skills always carry their prefix; personal ones are found where they live.
 *
 * ⚠️ The repo wins a name clash. A personal skill with a repo skill's name is not refused (that would
 * lock the dev out of the repo's own) — the dev should delete their copy.
 *
 * ⚠️ Fails open on its own errors (unreadable input, missing folders): a broken guard must not lock
 * every dev out of the repo. Guarded by `src/repo-toolkit-only.test.ts`.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const projectClaudeDir = path.join(process.env.CLAUDE_PROJECT_DIR || process.cwd(), ".claude");
const personalClaudeDir = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), ".claude");

/** `name:` from a markdown file's frontmatter, if any. */
function frontmatterName(file) {
  try {
    const text = fs.readFileSync(file, "utf8");
    const match = text.match(/^---\n([\s\S]*?)\n---/);
    const name = match?.[1].match(/^name:\s*["']?([^"'\n]+?)["']?\s*$/m)?.[1];
    return name?.trim() || null;
  } catch {
    return null;
  }
}

function listDir(dir) {
  try {
    return fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
}

/** Skill folders (by folder and frontmatter name) and command files under one `.claude` dir. */
function skillNames(dir) {
  const names = new Set();
  for (const entry of listDir(path.join(dir, "skills"))) {
    if (!entry.isDirectory()) continue;
    const skillFile = path.join(dir, "skills", entry.name, "SKILL.md");
    if (!fs.existsSync(skillFile)) continue;
    names.add(entry.name);
    const declared = frontmatterName(skillFile);
    if (declared) names.add(declared);
  }
  for (const entry of listDir(path.join(dir, "commands"))) {
    if (entry.isFile() && entry.name.endsWith(".md")) names.add(entry.name.slice(0, -3));
  }
  return names;
}

/** Agent files (by file and frontmatter name) under one `.claude` dir. */
function agentNames(dir) {
  const names = new Set();
  for (const entry of listDir(path.join(dir, "agents"))) {
    if (!entry.isFile() || !entry.name.endsWith(".md")) continue;
    names.add(entry.name.slice(0, -3));
    const declared = frontmatterName(path.join(dir, "agents", entry.name));
    if (declared) names.add(declared);
  }
  return names;
}

/** Plugin names the repo enables — `remotion@remotion` → `remotion`. */
function enabledPlugins(dir) {
  try {
    const settings = JSON.parse(fs.readFileSync(path.join(dir, "settings.json"), "utf8"));
    return new Set(
      Object.entries(settings.enabledPlugins ?? {})
        .filter(([, on]) => on)
        .map(([id]) => id.split("@")[0]),
    );
  } catch {
    return new Set();
  }
}

const SEE = 'See "Only what every dev has" in .claude/CLAUDE.md.';

/**
 * The refusal reason, or null when the call is allowed. `project` / `personal` are the two `.claude`
 * dirs — parameters so tests can point them at fixtures.
 */
export function check(input, project = projectClaudeDir, personal = personalClaudeDir) {
  const tool = input?.tool_name;
  const args = input?.tool_input ?? {};

  if (tool === "Skill") {
    const name = String(args.skill ?? "")
      .trim()
      .replace(/^\//, "");
    if (!name || skillNames(project).has(name)) return null;
    const colon = name.indexOf(":");
    if (colon > 0) {
      if (enabledPlugins(project).has(name.slice(0, colon))) return null;
      return `"${name}" comes from a plugin or account this repo doesn't share, so other devs don't have it. Use a skill from .claude/skills/, or vendor this one there. ${SEE}`;
    }
    if (skillNames(personal).has(name)) {
      return `"${name}" is a personal skill (in your own ~/.claude), so other devs don't have it. Use a skill from .claude/skills/, or move this one there. ${SEE}`;
    }
    return null; // bundled with Claude Code — the same for every dev
  }

  if (tool === "Agent" || tool === "Task") {
    const name = String(args.subagent_type ?? "").trim();
    if (!name || agentNames(project).has(name)) return null;
    const colon = name.indexOf(":");
    if (colon > 0) {
      if (enabledPlugins(project).has(name.slice(0, colon))) return null;
      return `"${name}" is a plugin agent this repo doesn't share, so other devs don't have it. Use an agent from .claude/agents/. ${SEE}`;
    }
    if (agentNames(personal).has(name)) {
      return `"${name}" is a personal agent (in your own ~/.claude), so other devs don't have it. Use an agent from .claude/agents/, or move this one there. ${SEE}`;
    }
    return null; // built into Claude Code — the same for every dev
  }

  return null;
}

function main() {
  let raw = "";
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", (chunk) => {
    raw += chunk;
  });
  process.stdin.on("end", () => {
    let reason = null;
    try {
      reason = check(JSON.parse(raw));
    } catch {
      process.exit(0); // fail open — see the header
    }
    if (reason) {
      process.stdout.write(
        JSON.stringify({
          hookSpecificOutput: {
            hookEventName: "PreToolUse",
            permissionDecision: "deny",
            permissionDecisionReason: reason,
          },
        }),
      );
    }
    process.exit(0);
  });
}

// ⚠️ Compared as file URLs: a path with a space ("current projects") is %20 in `import.meta.url`.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
