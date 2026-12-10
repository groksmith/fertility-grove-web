---
name: slides
description: Create strategic HTML presentations with Chart.js, design tokens, responsive layouts, copywriting formulas, and contextual slide strategies.
argument-hint: "[topic] [slide-count]"
metadata:
  author: claudekit
  version: "1.0.0"
---

> **⚠️ Fertility Grove project overrides** (vendored from `nextlevelbuilder/ui-ux-pro-max-skill`, 2026-12-10 — `.claude/CLAUDE.md` wins on any conflict):
> - Inside this app the design system is **fixed**. Ignore this skill's own palettes, fonts, font weights, colour, shadow and gradient recipes, and any "pick a style" step: colour = the fixed fertilitygrove.com palette, as the semantic tokens in `src/styles/theme.css` (no Tailwind palette classes, no raw hex), type = Instrument Serif for display and titles and Instrument Sans for text, light only (no `dark:`), the gouache art in `src/components/art/` is backdrop only and never supplies UI colours, UI is built from the project's own primitives in `src/components/ui/` (no shadcn) and the `shared` / `common` components. `DESIGN.md` is the design system.
> - No new dependencies (UI, icon or animation libraries, fonts, CDNs) and no new token layer or theme. Motion stays CSS + native browser APIs (`motion` skill); reduced motion is the global block in `src/app/globals.css`.
> - Use it for its judgement: hierarchy, spacing, layout, restraint, UX and accessibility rules, plain copy, and spotting generic AI output.
> - Built for brand and marketing material (logos, banners, decks, identity). Use it only for work outside the app; inside the app the brand already exists in `theme.css`, the logo in `src/components/icons/Logo.tsx` and the art in `public/assets/`.


# Slides

Strategic HTML presentation design with data visualization.

## When to Use

- Marketing presentations and pitch decks
- Data-driven slides with Chart.js
- Strategic slide design with layout patterns
- Copywriting-optimized presentation content

## Subcommands

| Subcommand | Description | Reference |
|------------|-------------|-----------|
| `create` | Create strategic presentation slides | `references/create.md` |

## Script Paths

Script paths in this skill and its `references/` are relative to the directory that contains this SKILL.md, not to the project: `scripts/<file>` is this skill's own `scripts/` folder, and `../<skill>/scripts/<file>` is a sibling sub-skill installed alongside it. Build the full path from that directory (Claude Code reports it as the skill's base directory when the skill loads) and keep the working directory at the project root — the scripts read and write project files such as `docs/brand-guidelines.md`, `assets/design-tokens.json` or `src/` relative to it.

## References (Knowledge Base)

| Topic | File |
|-------|------|
| Layout Patterns | `references/layout-patterns.md` |
| HTML Template | `references/html-template.md` |
| Copywriting Formulas | `references/copywriting-formulas.md` |
| Slide Strategies | `references/slide-strategies.md` |

## Routing

1. Parse subcommand from `$ARGUMENTS` (first word)
2. Load corresponding `references/{subcommand}.md`
3. Execute with remaining arguments
