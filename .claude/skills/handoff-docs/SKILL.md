---
name: handoff-docs
description: Rules for the working documents, one per audience — FE tasks (docs/fe-tasks.md, temporary, only while implementing), product-owner questions (docs/po-questions.md, plain language for a non-technical reader), and backend/ops asks (Jira tasks on the FG board, built on the PO's answers). Use whenever you plan or implement a feature, find a gap or contradiction in the spec, raise a question for the product owner, record an answer, or add or close a backend or ops ask.
---

# Handoff docs — one file per audience

| File | Reader | Lives |
|---|---|---|
| `docs/fe-tasks.md` | us, while building | **Only during implementation.** Deleted when empty |
| `docs/po-questions.md` | the Product Owner (not technical) | Permanent; holds **open** questions only |
| Jira, FG board (`[Web][BE…]` tasks) | the backend team (and ops) | Until done; one task per feature, assigned to the backend lead |

Never create a per-task or per-question file, and never a `docs/fe-tasks/` folder, and never a
backend-asks file in the repo (that was `docs/backend-tasks.md`, retired on 2026-12-10 when every ask
moved to Jira). `src/docs-rules.test.ts` guards what can be checked mechanically (template in the kit's
`templates/guards/`).

**Order of authority: spec → PO answers → code.** Read the product spec first (the path is in
CLAUDE.md's Reference Documents). Only a gap, an unclear passage or a contradiction in the spec
becomes a PO question. When the spec is clear, the work is FE (a task in `fe-tasks.md`) or BE (a
Jira task), never a question. Only what the spec describes becomes an ask; a field that only the
approved prototype shows is not a backend ask.

---

## 1. FE tasks: temporary, created while implementing

FE tasks are not a backlog. They exist only while a piece of work is being implemented.

**Create** `docs/fe-tasks.md` when implementation starts and the work has more than one step: a
feature, a spec sync, a set of PO answers, or a backend item that just shipped.

```markdown
# FE tasks — in progress

Working list for the implementation under way. Remove each task when it is done. Delete this file
when the list is empty.

## <What is being implemented> (started YYYY-MM-DD)

- [ ] <Concrete step: what changes, where> (source: spec section, PO answer of <date>, or Jira FG-<n>)
- [ ] …
```

**Remove** each task as soon as it is done — the code is in and typecheck plus the relevant tests
pass. Don't tick it and leave it; delete the line. Remove a heading when its last task goes. **Delete
the file** when nothing is left.

- Only FE work goes here. A step that turns out to need the backend goes to the matching Jira task
  (or a new one); a step that needs a product decision moves to `po-questions.md`.
- History lives in the code and the commit messages. Never keep a "Done" section.
- A Jira backend task's "**Then (FE)**" section is where FE work waiting on the backend sits. When
  the task ships, its FE part becomes a task here.
- If the file still exists at the end of a session, tell the user what is left in it.

---

## 2. PO questions: plain language, open questions only

The PO is not technical and cannot read keys. Write every question for someone who has never seen
the code, the API or the spec's numbering.

**Never in the question text:** requirement or section ids, Jira keys (`FG-57`), status or
error codes (`409`, `ORDER_ALREADY_SHIPPED`), endpoints (`/api/…`, `POST …`), field or enum names,
file or component names, or anything in backticks. Say what the person on screen sees and does.

Before writing one, check it is really a question: search the spec for every place that covers the
case. If a rule settles it, it's FE or BE work.

```markdown
## Q<n> — <the decision, as a short everyday phrase>

**The situation:** <who is doing what, in everyday words. One short paragraph.>

**What the spec says:** <the rule in plain words, or "nothing about this case", or "two things that
don't agree: … and …".>

**What the app does today:** <what the person sees right now.>

**What we need you to decide:**
1. <Option A, and what the person would see>
2. <Option B, and what the person would see>
<Recommend one if we have a view: "We suggest 1, because …">
```

One decision per question; give each option its effect on the user, not how it would be built.

**Numbering:** `Q<n>`, never reused. Keep a "next new question: Q<n>" line in the file's header and
update it when you add one. If the spec keeps its own question register, start after its last
number.

**Lifecycle** — a question stays only while it is open. When the PO answers:
1. Add the FE part of the answer as tasks in `fe-tasks.md` and build it.
2. If the answer needs backend work, add it to the Jira task **from the answer** (section 3).
3. If the answer changes or adds a rule the spec doesn't have, record the spec edit it needs (in the
   spec itself, or as a "spec text owed" item if the spec is owned elsewhere).
4. Delete the question. The answer now lives in the code, the Jira task and the commit message.

Self-check: read the question as the PO would. Any word that would make them ask "what does that
mean?" gets rewritten.

---

## 3. Backend and ops asks: Jira tasks on the FG board

Backend and ops asks are Jira tasks on the FG board (project `FG`), not a file in this repo. Title
`[Web][BE+FE] <feature>: <what>` (or `[Web][BE]`, `[Web][BE/Ops]`), labels `web`, `backend` (plus
`ops` where it fits), assigned to the backend lead. Group the asks of one feature in one task.
Technical detail belongs there: endpoints, fields, codes, spec sections.

**Who gets what:** a PRD decision only → a `[Web][PO]` task for the PO; anything needing the backend
(alone or with FE) → a backend task; FE-only work where the API already serves everything → a
`[Web][FE]` task. Admin-panel tasks (`[Admin]…`) belong to the admin app; leave them alone.

**Only the spec.** An ask carries out a PRD rule (cite the section). A value that only the approved
prototype shows (it fills from `prototype-fill.ts`) is not an ask; its comment says "not in the PRD,
no backend ask".

**The PO answer comes first.** Before adding to a backend task, check `po-questions.md` and the PO
tasks on the same topic:
- **Answered** → write the ask from that answer, and don't re-decide or widen it.
- **Still open** → don't specify a contract that guesses the answer; name the PO task it waits on.

Each backend task has a `### Then (FE)` section for the web work the delivery unlocks.

**Closing:** when a task ships, move its FE part into `fe-tasks.md` and build it. Code comments cite
the task as `Jira FG-<n>`.

---

## Checklist per task

- [ ] Checked the spec first. FE work, BE work, or a genuine PO question?
- [ ] FE steps are in `docs/fe-tasks.md`, each removed the moment it is done; file deleted when empty.
- [ ] PO questions carry no keys or codes and follow situation → spec → today → choices.
- [ ] Every backend ask is a PRD rule, starts from the PO's answer when one exists, and never
  guesses an open question.
- [ ] Code comments cite backend asks as `Jira FG-<n>`.
