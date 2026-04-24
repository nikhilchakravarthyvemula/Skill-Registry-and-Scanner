# Skill Registry and Scanner

A monorepo containing three packages:

| Package | Language | Purpose |
|---------|----------|---------|
| `scanner/` | Go | Security scanner binary — scores skill files for risk |
| `cli/` | TypeScript / Node.js | CLI to install, manage, and scan AI agent skills |
| `frontend/` | Next.js | Web marketplace UI |

---

## Monorepo Structure

```
/
├── scanner/                    # Go binary source
│   ├── cmd/skill-scanner/      # main.go entry point
│   ├── internal/               # detectors, scoring, model, parser
│   ├── bin/                    # compiled binaries (generated — not committed)
│   ├── testdata/               # test skill files
│   ├── Makefile
│   ├── go.mod / go.sum
│   └── scanner_test.go
├── cli/                        # Node.js CLI
│   ├── src/
│   │   ├── commands/           # install, search, scan, sync, …
│   │   ├── skills/             # fetch, install, remove logic
│   │   ├── utils/scanner.ts    # invokes the Go binary
│   │   └── index.ts
│   ├── bin/                    # Go binaries copied here during build (shipped in npm)
│   ├── dist/                   # bundled JS output
│   ├── build.mjs               # esbuild + Go compile + binary copy
│   └── package.json
├── frontend/                   # Next.js marketplace
└── package.json                # workspace root
```

---

## Building the Binary

### Prerequisites

| Tool | Required for |
|------|-------------|
| Node.js ≥ 18 | CLI build |
| Go ≥ 1.22 | Scanner binary compilation |

### Commands

**Build everything (scanner + CLI):**
```bash
npm run build
```
This runs `make build` in `scanner/` first, then bundles the TypeScript CLI and copies the binary into `cli/bin/`.

**Build only the scanner binary (current platform):**
```bash
cd scanner && make build
# output: scanner/bin/skill-scanner
```

**Build scanner for all platforms (for publishing):**
```bash
cd scanner && make build-all
# output:
#   scanner/bin/skill-scanner-darwin-arm64
#   scanner/bin/skill-scanner-darwin-amd64
#   scanner/bin/skill-scanner-linux-amd64
#   scanner/bin/skill-scanner   (generic fallback)
```

**Build CLI only (compiles Go binary automatically if Go is installed):**
```bash
npm run build:cli
# or from the cli/ workspace:
cd cli && npm run build
```
`build.mjs` detects whether Go is installed:
- **Go present** — compiles `skill-scanner` for the current platform, copies to `cli/bin/`
- **Go absent** — skips compilation and uses any existing binaries in `scanner/bin/`

**Run CLI without building:**
```bash
npm run dev:cli -- --help
# or:
cd cli && npx tsx src/index.ts --help
```

---

## Publishing to npm

The published package ships the Go binaries inside it — no separate install step required for end users. The `files` field in `cli/package.json` includes both `dist/` and `bin/`.

```
ai-skills-registry-cli/
├── dist/index.js                   # bundled CLI (92 KB)
├── bin/skill-scanner               # Go binary — generic fallback
├── bin/skill-scanner-darwin-arm64  # macOS Apple Silicon
├── bin/skill-scanner-darwin-amd64  # macOS Intel
└── bin/skill-scanner-linux-amd64   # Linux x86-64
```

To publish:
```bash
# 1. Cross-compile for all platforms
cd scanner && make build-all

# 2. Build CLI (copies fresh binaries into cli/bin/)
npm run build:cli

# 3. Publish
npm publish --workspace=cli --access public
```

---

## CLI Usage

### Install a Skill
```bash
# From the registry
ai-skills install frontend-design

# From GitHub
ai-skills install https://github.com/anthropics/skills --skill frontend-design

# From a specific subdirectory
ai-skills install user/repo --skill my-skill

# Target specific agents only
ai-skills install frontend-design --targets cursor,claude-code

# Install to all supported agents
ai-skills install frontend-design --all
```

### Scan a Skill for Security Risk
```bash
# Local path
ai-skills scan ./path/to/skill

# GitHub URL — scans a specific skill (searches whole repo if skills/ not at root)
ai-skills scan https://github.com/owner/repo --skill my-skill

# GitHub tree URL pointing directly to a skills directory
ai-skills scan https://github.com/owner/repo/tree/main/source/skills --skill my-skill

# Scan all skills in a repo (auto-discovers any directory containing SKILL.md)
ai-skills scan https://github.com/owner/repo
ai-skills scan https://github.com/owner/repo/tree/main/source/skills

# Raw JSON output (pipe-friendly, exits 2 if BLOCK)
ai-skills scan ./path/to/skill --json
```

The scanner accepts any of these URL forms and handles repos where skills are kept at any folder depth — dot folders (`.git`, `.github`, etc.) are always ignored during discovery.

Example output:
```
┌─ frontend-design ────────────────────────────────────────────────┐
│                                                                   │
│  ████░░░░░░░░░░░░░░░░  LOW  2.20/10                              │
│                                                                   │
│  Action   ✓ ALLOW                                                 │
│  Domains  Frontend · Data & AI                                    │
│                                                                   │
│  ── Dimensions ──────────────────────────────────                 │
│                                                                   │
│  Execution       ███░░░░░░░   3/10                                │
│  Intent          ░░░░░░░░░░   0/10                                │
│  Data            ░░░░░░░░░░   0/10                                │
│  Privilege       ░░░░░░░░░░   0/10                                │
│  Supply Chain    ██████░░░░   6/10 ●                              │
│  Trust           ███████░░░   7/10 ●                              │
│                                                                   │
└───────────────────────────────────────────────────────────────────┘
```

Risk levels: `MINIMAL` → `LOW` → `MODERATE` → `HIGH` → `CRITICAL`
Actions: `ALLOW` (silent) | `WARN` (warns, installs anyway) | `BLOCK` (aborts install, exits 2)

Scanning also runs automatically on every `install` — a BLOCK prevents installation.

### Other Commands
```bash
ai-skills search react              # search the registry
ai-skills list                      # list installed skills
ai-skills list --verbose
ai-skills remove my-skill           # remove a skill
ai-skills validate ./my-skill       # validate SKILL.md
ai-skills sync                      # re-sync all skills to agents
ai-skills scan ./skill.md --json    # security scan, JSON output
ai-skills config show               # show current config
ai-skills config target add cursor claude-code
ai-skills update-registry           # refresh registry cache
```

### Install from Private Repos
```bash
# SSH (auto-detects SSH keys)
ai-skills install git@github.com:team/private-repo.git

# HTTPS with token
ai-skills install https://github.com/private/repo --token ghp_xxxx
GITHUB_TOKEN=ghp_xxxx ai-skills install https://github.com/private/repo

# GitLab / Bitbucket
ai-skills install https://gitlab.com/team/repo --skill my-skill
```

---

## Scanner (Go) — Standalone Usage

The binary can also be used directly, independent of the CLI:

```bash
# Scan a single skill file
./scanner/bin/skill-scanner skill.md

# Scan a directory of skills
./scanner/bin/skill-scanner skills/

# JSON output
./scanner/bin/skill-scanner -json skill.md

# Multiple targets
./scanner/bin/skill-scanner skill1.md skill2.md skills/

# Exit codes: 0 = all ALLOW/WARN, 2 = at least one BLOCK
```

### Risk Dimensions

| Dim | Name | What it detects |
|-----|------|----------------|
| E | Execution | Shell commands, code execution, process spawning |
| I | Intent | Deceptive phrasing, prompt injection patterns |
| D | Data | PII access, exfiltration, secrets handling |
| P | Privilege | Elevated permissions, admin operations |
| S | Supply Chain | Unpinned dependencies, external fetches |
| T | Trust | Missing signature, content hash, scan status |

---

## Development

```bash
# Install all dependencies
npm install

# Run CLI in dev mode (no build needed)
npm run dev:cli -- install --help

# Run tests
npm run test          # CLI tests (vitest)
npm run test:scanner  # Go tests

# Type-check CLI
npm run typecheck -w ai-skills-registry-cli

# Run frontend locally
npm run dev           # http://localhost:3000
```

---

## SKILL.md Format

Every skill must have a `SKILL.md` at its root:

```yaml
---
name: my-skill
description: What this skill does
version: 1.0.0
author: Your Name
agents:
  - cursor
  - claude-code
tags:
  - react
  - ui
repository: https://github.com/you/my-skill
license: MIT
---

# My Skill

Instructions for the AI agent go here.
```

---

## Supported Agents (45+)

### Primary (10)
| Agent | Project Folder | Global Folder |
|-------|---------------|---------------|
| Cursor | `.cursor/skills/` | `~/.cursor/skills/` |
| Claude Code | `.claude/skills/` | `~/.claude/skills/` |
| OpenCode | `.opencode/skills/` | `~/.config/opencode/skills/` |
| Windsurf | `.windsurf/skills/` | `~/.codeium/windsurf/skills/` |
| GitHub Copilot | `.github/skills/` | `~/.copilot/skills/` |
| OpenAI Codex | `.agents/skills/` | `~/.agents/skills/` |
| Gemini CLI | `.gemini/skills/` | `~/.gemini/skills/` |
| Antigravity | `.agent/skills/` | `~/.gemini/antigravity/skills/` |
| Cline | `.cline/skills/` | `~/.cline/skills/` |
| Zed | `.zed/skills/` | `~/.config/zed/skills/` |

### Additional (35+)
Amp, Kilo, Roo, Goose, CodeBuddy, Continue, Crush, Clawdbot, Droid, Kiro, MCPJam, Mux, OpenHands, Pi, Qoder, Qwen Code, Trae, Trae-CN, Zencoder, Neovate, Command Code, Ara, Aide, Alex, BB, CodeStory, Helix AI, Meekia, Pear AI, Adal, Pochi, Sourcegraph Cody, Void AI, iFlow CLI, Kimi CLI, Replit, Flow

---

## License

MIT
