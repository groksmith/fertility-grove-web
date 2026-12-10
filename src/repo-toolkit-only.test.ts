import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { check } from "../.claude/hooks/repo-toolkit-only.mjs";

/**
 * `.claude/hooks/repo-toolkit-only.mjs` — every dev works with the same skills and agents: the
 * repo's and Claude Code's own; nothing one dev added for themselves (`.claude/CLAUDE.md`, "Only
 * what every dev has"). The project side runs against the REAL `.claude/` folder, so a repo skill
 * renamed or removed shows up here; the personal side is a fixture `~/.claude`.
 */
const HOOK = path.resolve(__dirname, "../.claude/hooks/repo-toolkit-only.mjs");
const PROJECT = path.resolve(__dirname, "../.claude");
let personal: string;

beforeAll(() => {
  personal = fs.mkdtempSync(path.join(os.tmpdir(), "personal-claude-"));
  fs.mkdirSync(path.join(personal, "skills", "my-helper"), { recursive: true });
  fs.writeFileSync(
    path.join(personal, "skills", "my-helper", "SKILL.md"),
    "---\nname: my-helper\n---\n",
  );
  // The same name as a repo skill — the repo's copy must still be usable.
  fs.mkdirSync(path.join(personal, "skills", "animate"), { recursive: true });
  fs.writeFileSync(
    path.join(personal, "skills", "animate", "SKILL.md"),
    "---\nname: animate\n---\n",
  );
  fs.mkdirSync(path.join(personal, "commands"), { recursive: true });
  fs.writeFileSync(path.join(personal, "commands", "my-command.md"), "Do a thing.");
  fs.mkdirSync(path.join(personal, "agents"), { recursive: true });
  fs.writeFileSync(path.join(personal, "agents", "my-agent.md"), "---\nname: my-agent\n---\n");
});

afterAll(() => {
  fs.rmSync(personal, { recursive: true, force: true });
});

const skill = (name: string) =>
  check({ tool_name: "Skill", tool_input: { skill: name } }, PROJECT, personal);
const agent = (type?: string) =>
  check({ tool_name: "Agent", tool_input: type ? { subagent_type: type } : {} }, PROJECT, personal);

describe("repo-toolkit-only hook — skills", () => {
  it.each([
    ["a repo skill, by folder", "animate"],
    ["a repo skill, by its frontmatter name", "vercel-react-best-practices"],
    ["a project skill of this repo", "figma-designer"],
    ["a leading slash, as typed", "/tanstack"],
    ["a skill bundled with Claude Code", "code-review"],
    ["a bundled skill this test has never heard of", "some-future-builtin"],
  ])("allows %s", (_, name) => {
    expect(skill(name)).toBeNull();
  });

  it.each([
    ["an account-uploaded plugin", "design-skills:animate"],
    ["a plugin this repo does not enable", "remotion:remotion"],
    ["account-synced skills", "anthropic-skills:pdf"],
    ["a plugin a dev installed for themselves", "someone-else:deploy"],
  ])("refuses %s", (_, name) => {
    expect(skill(name)).toMatch(/plugin or account this repo doesn't share/);
  });

  it.each([
    ["a personal skill", "my-helper"],
    ["a personal command", "my-command"],
  ])("refuses %s", (_, name) => {
    expect(skill(name)).toMatch(/personal skill/);
  });
});

describe("repo-toolkit-only hook — agents", () => {
  it.each([
    ["a repo agent", "forms"],
    ["a built-in agent", "Explore"],
    ["the default built-in agent", "general-purpose"],
    ["an agent built in later", "some-future-agent"],
  ])("allows %s", (_, name) => {
    expect(agent(name)).toBeNull();
  });

  it("allows a call with no type (the built-in default)", () => {
    expect(agent()).toBeNull();
  });

  it("refuses a personal agent", () => {
    expect(agent("my-agent")).toMatch(/personal agent/);
  });

  it("refuses a plugin agent the repo doesn't share", () => {
    expect(agent("someone-else:reviewer")).toMatch(/plugin agent this repo doesn't share/);
  });
});

describe("repo-toolkit-only hook — as Claude Code runs it", () => {
  const run = (stdin: string) =>
    spawnSync("node", [HOOK], { input: stdin, encoding: "utf8", env: { ...process.env } });

  it("answers a refused call with a PreToolUse deny", () => {
    const out = run(
      JSON.stringify({ tool_name: "Skill", tool_input: { skill: "design-skills:x" } }),
    );
    expect(out.status).toBe(0);
    expect(JSON.parse(out.stdout).hookSpecificOutput).toMatchObject({
      hookEventName: "PreToolUse",
      permissionDecision: "deny",
    });
  });

  it("says nothing for an allowed call or another tool", () => {
    const allowed = { tool_name: "Skill", tool_input: { skill: "forms" } };
    const other = { tool_name: "Bash", tool_input: { command: "ls" } };
    expect(run(JSON.stringify(allowed)).stdout).toBe("");
    expect(run(JSON.stringify(other)).stdout).toBe("");
  });

  it("fails open on input it cannot read", () => {
    const out = run("not json");
    expect(out.status).toBe(0);
    expect(out.stdout).toBe("");
  });
});
