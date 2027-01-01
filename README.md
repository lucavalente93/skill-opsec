# skill-opsec (SOPS)

**Public Beta · v0.1.0-beta.1**

Stage, audit, and manage AI coding skills (`SKILL.md`, `references/`, `scripts/`) across agents. SOPS stages remote skills at a pinned Git commit, keeps inactive skills in a read-only vault, and provides optional runtime hooks for supported agents.

The core workflow works end to end. Stage a skill at an exact commit, scan and inspect its files, then enable it, quarantine it, or bring it back later. The nine automated tests passed. This beta is an opportunity to validate SOPS across more real-world environments and agents, especially because runtime hook coverage varies by agent.

- **Website:** [skill-opsec documentation](https://skill-opsec.vercel.app/) · [HTML source](./site/index.html)
- **Agent Specification (`llms.txt`):** [`site/llms.txt`](./site/llms.txt)

The static website lives in `site/`. Set the Vercel project's Root Directory to `site` when deploying from Git.

---

## Features & Measured Achievements

- **POSIX `/bin/sh` hook fast path:** Routine commands can skip starting Python. See the [hook benchmark](#hook-benchmark) for a reproducible measurement.
- **One vault, agent-specific coverage:** **Claude Code**, **Cursor**, and **Antigravity** have native runtime hooks. The coverage table below lists the filesystem and integrity checks for the other supported paths.
- **No required npm packages:** The core uses the Python standard library and POSIX shell. Remote staging uses Git, and SkillScan is optional. The built-in scanner flags known patterns for human review.
- **`-83.3%` in the example catalog:** Parking `22` unused skills reduced modeled catalog lines from `12,896 B` to `2,157 B` and moved `4.45 MB` of companion markdown out of the active directories.

---

## Mental Model: Airlock vs. ON / OFF Vault

`sops` separates **vetting new downloads** from **toggling skills you already own**:

1. **Track A — The Airlock (`stage` → `scan` → `enable`) for new GitHub skills:**
   Fetches an exact 40-character Git commit SHA (hooks, `file://`, and submodules disabled) into an isolated `0700` folder (`~/.agents/opsec/staging/`) so you audit every file (`SKILL.md`, `references/`, `scripts/`, dotfiles) offline before any agent sees it.
2. **Track B — The ON / OFF Vault (`enable` ↔ `quarantine`) for skills you keep:**
   `quarantine` is an **OFF switch** (cold storage without `rm -rf`). Moving a skill to `~/.agents/opsec/quarantine/` unlinks it from every agent's `skills/` directory (`0 B` in system prompt, `0` script surface) while preserving its read-only `chmod -R a-w` lock and SHA-256 manifest entry so `sops enable <name>` turns it back ON whenever a project needs it.

---

## Install

```bash
install -Dm755 bin/sops ~/.local/bin/sops
install -Dm755 bin/sops-hook ~/.local/bin/sops-hook

sops install-hooks
sops lock
sops status
```

For an existing installation, running `sops install-hooks` after installing the two executables updates hook entries created by the previous release.

`sops status` groups quarantined copies by vault scope and puts integrity warnings above the inventory. A project vault lists copies stored under that project’s name. To check which skills are available in a workspace, inspect its skill directories. Use `sops status --details` to see SHA-256 prefixes and the vault path, or `sops status --json` for scripts. Set `NO_COLOR=1` to disable terminal colors.

---

## Playbooks

### A. Stage & enable a new external skill (Airlock — replaces `npx skills add`)
```bash
git ls-remote https://github.com/<owner>/<repo>.git HEAD
sops stage https://github.com/<owner>/<repo>.git \
  --ref <40-char-commit-sha> \
  --subpath skills/<skill-name> \
  --name <skill-name>

sops scan <skill-name>
sops inspect <skill-name>
sops enable <skill-name>
```

### B. Toggle an owned skill OFF (`quarantine`) and back ON (`enable`)
```bash
sops quarantine <skill-name>               # turn OFF (park in read-only cold vault)
sops enable <skill-name>                   # turn back ON globally
sops enable <skill-name> --target claude   # or turn ON for one agent only
```

`enable` and `quarantine` stop if a copy with the same name already exists at the destination. Add `--replace` to discard that copy explicitly.

### C. Deliberate human edits on a locked skill & first-party exclusions
```bash
sops unlock <skill-name>
# make local edits...
sops scan <skill-name> && sops lock

# Exempt actively authored first-party skills from write-locks:
sops config --add-protected my-local-skill --add-mutable-root ~/my-repo/skills
```

---

## Quarantine Mechanics & Context Trimming Proof (`sops cost`)

Coding agents can discover skills by their metadata and load the full instructions on demand. `cost` models each catalog line as `- <name> (<active path>/SKILL.md): <description>`. The actual prompt contribution depends on the client and its context budget.

Because `sops` is agent-agnostic and zero-dependency (no `tiktoken` or model API calls), different model tokenizers (Claude BPE, OpenAI `o200k_base`, Gemini `SentencePiece`) vary by `±8–15%`. `sops cost` therefore reports **exact UTF-8 byte lengths** first and `ceil(chars / 3.8)` **`~` heuristic token estimates** second:

```bash
sops cost                # Exact UTF-8 discovery bytes & ~token estimates across active vs. quarantined skills
sops cost <skill-name>   # Single-skill frontmatter vs. full-tree byte & ~token breakdown
```

---

## Multi-Agent Coverage

| Ecosystem | Skill Directory | Enforcement Layer |
| :--- | :--- | :--- |
| **Shared `.agents` Hub** | `~/.agents/skills` | Canonical SHA-256 manifest + POSIX `chmod -R a-w` write-lock |
| **Claude Code** | `~/.claude/skills` | Symlink sync + `~/.claude/settings.json` `SessionStart` & `PreToolUse` hooks |
| **Codex CLI** | `~/.codex/skills` | Per-target quarantine + kernel `chmod -R a-w` write-locks & SHA-256 verification |
| **Cursor** | `~/.cursor/skills` | Symlink sync + `~/.cursor/hooks.json` `beforeShellExecution` & `beforeFileEdit` hooks |
| **OpenCode** | `~/.config/opencode/skills` | Symlink sync + POSIX `chmod -R a-w` write-locks |
| **Antigravity** | `~/.gemini/antigravity-cli/skills`, `~/.gemini/config/skills` | Symlink sync + `~/.gemini/config/hooks.json` `SessionStart` & `PreToolUse` hooks |

After upgrading, review agent-specific skills before running `sops lock` to record their baseline. Older manifests only tracked the global directory, so `verify` reports existing standalone skills as untracked until the baseline is recorded.

## Hook benchmark

From the repository root, run the following command. It times 30 new processes per variant using the same Claude Code `PreToolUse` event for `pwd` and checks that both return the same response. Times include process startup and input/output.

```bash
python3 -B - <<'PY'
import statistics
import subprocess
import time

payload = b'{"hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"pwd"}}'
commands = {
    "shell wrapper": ["/bin/sh", "bin/sops-hook"],
    "Python hook": ["python3", "-B", "bin/sops", "hook", "pre-tool-use"],
}
samples = {name: [] for name in commands}
for _ in range(30):
    for name, command in commands.items():
        start = time.perf_counter_ns()
        result = subprocess.run(command, input=payload, capture_output=True, check=True)
        samples[name].append((time.perf_counter_ns() - start) / 1_000_000)
        assert result.stdout == b"{}\n", (name, result.stdout)

for name, times in samples.items():
    print(f"{name}: median={statistics.median(times):.2f} ms, n={len(times)}")
PY
```

On Linux 6.18.71 x86-64 with an Intel Core i3-6006U, `/bin/sh` pointing to Bash, and Python 3.14.10, the measured medians were **8.81 ms** for the shell wrapper and **311.26 ms** for the Python hook. Latency varies with the host and its load.

## License

[MIT](LICENSE).
