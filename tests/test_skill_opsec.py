import json
import os
from pathlib import Path
import shutil
import stat
import subprocess
import sys
import tempfile
import unittest


CLI = Path(__file__).resolve().parents[1] / "bin" / "sops"


class SkillOpsecTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.addCleanup(self.unlock_test_directories)
        self.home = self.root / "profile"
        self.home.mkdir()
        self.opsec = self.home / ".agents/opsec"
        self.manifest = self.opsec / "manifest.sha256.json"

    def unlock_test_directories(self):
        for directory, _, _ in os.walk(self.root):
            Path(directory).chmod(0o700)

    def run_cli(self, *args, expected=0):
        env = dict(os.environ, HOME=str(self.home), PATH="/usr/bin:/bin")
        result = subprocess.run(
            [sys.executable, str(CLI), *args], cwd=self.root, env=env,
            capture_output=True, text=True, check=False,
        )
        self.assertEqual(result.returncode, expected, result.stdout + result.stderr)
        return result.stdout

    def source(self, name):
        source = self.root / "sources" / name
        source.mkdir(parents=True)
        (source / "SKILL.md").write_text(
            f"---\nname: {name}\ndescription: Summarize inventory.\n---\nUse short sentences.\n"
        )
        return source

    def test_staging_is_private_and_requires_skill_file(self):
        staging = self.opsec / "staging"
        staging.mkdir(parents=True, mode=0o755)
        self.run_cli("stage", str(self.source("example")))
        self.assertEqual(stat.S_IMODE(staging.stat().st_mode), 0o700)
        empty = self.root / "empty"
        empty.mkdir()
        self.run_cli("stage", str(empty), expected=1)
        (staging / "empty").mkdir()
        self.run_cli("enable", "empty", "--allow-risky", expected=1)
        self.assertTrue((staging / "example/SKILL.md").is_file())

    def test_skill_lifecycle_does_not_invoke_external_scanner(self):
        external_scanner = self.home / ".local/bin/skillscan"
        external_scanner.parent.mkdir(parents=True)
        external_scanner.write_text('#!/bin/sh\ntouch "$HOME/external-scanner-called"\n')
        external_scanner.chmod(0o700)

        self.run_cli("stage", str(self.source("example")))
        report = json.loads(self.run_cli("scan", "example", "--json"))
        self.assertFalse(report["blocked"])
        self.assertNotIn("skillscan", report)
        self.run_cli("enable", "example")
        self.assertFalse((self.home / "external-scanner-called").exists())

    def test_codex_drift_is_detected_and_survives_unrelated_enable(self):
        self.run_cli("stage", str(self.source("example")))
        self.run_cli("enable", "example", "--target", "codex")
        self.assertIn("codex:example", json.loads(self.manifest.read_text())["active"])
        self.run_cli("verify")

        active = self.home / ".codex/skills/example/SKILL.md"
        active.chmod(0o644)
        result = json.loads(self.run_cli("verify", "--json", expected=1))
        self.assertEqual(result["unlocked"], ["codex:example"])
        active.write_text("A revised skill.\n")
        self.run_cli("stage", str(self.source("other")))
        self.run_cli("enable", "other")
        result = json.loads(self.run_cli("verify", "--json", expected=1))
        self.assertEqual(result["drifted"], ["codex:example"])
        status = self.run_cli("status", expected=1)
        self.assertIn("INTEGRITY ALERT", status)
        self.assertLess(status.index("Integrity warnings"), status.index("Active skills"))

    def test_legacy_manifest_and_codex_quarantine_cycle(self):
        self.run_cli("stage", str(self.source("example")))
        self.run_cli("enable", "example", "--target", "codex")
        old_manifest = json.loads(self.manifest.read_text())
        old_manifest["active"] = {}
        self.manifest.chmod(0o600)
        self.manifest.write_text(json.dumps(old_manifest))
        result = json.loads(self.run_cli("verify", "--json", expected=1))
        self.assertEqual(result["untracked"], ["codex:example"])
        self.run_cli("lock")
        self.run_cli("verify")
        self.run_cli("quarantine", "example", "--target", "codex")
        self.run_cli("verify")
        self.run_cli("enable", "example", "--target", "codex")
        self.run_cli("verify")

    def test_global_quarantine_removes_explicit_mirror(self):
        (self.home / ".codex").mkdir()
        self.run_cli("stage", str(self.source("example")))
        self.run_cli("enable", "example", "--agents", "codex")
        mirror = self.home / ".codex/skills/example"
        self.assertTrue(mirror.is_symlink())
        self.run_cli("verify")
        self.run_cli("quarantine", "example")
        self.assertFalse(mirror.is_symlink())
        self.run_cli("verify")

    def test_enable_and_quarantine_require_replace_on_name_collision(self):
        source = self.source("example")
        self.run_cli("stage", str(source))
        self.run_cli("enable", "example")
        active = self.home / ".agents/skills/example/SKILL.md"
        staged = self.opsec / "staging/example/SKILL.md"
        parked = self.opsec / "quarantine/global/example/SKILL.md"
        original = active.read_text()
        updated = original + "Use active voice.\n"
        (source / "SKILL.md").write_text(updated)
        self.run_cli("stage", str(source))

        manifest = self.manifest.read_bytes()
        self.run_cli("enable", "example", expected=2)
        self.assertEqual(active.read_text(), original)
        self.assertEqual(staged.read_text(), updated)
        self.assertEqual(self.manifest.read_bytes(), manifest)

        self.run_cli("quarantine", "example")
        self.run_cli("enable", "example")
        manifest = self.manifest.read_bytes()
        self.run_cli("quarantine", "example", expected=2)
        self.assertEqual(active.read_text(), updated)
        self.assertEqual(parked.read_text(), original)
        self.assertEqual(self.manifest.read_bytes(), manifest)

        self.run_cli("quarantine", "example", "--replace")
        self.assertFalse(active.exists())
        self.assertEqual(parked.read_text(), updated)
        self.run_cli("enable", "example")
        (source / "SKILL.md").write_text(original)
        self.run_cli("stage", str(source))
        self.run_cli("enable", "example", "--replace")
        self.assertFalse(staged.exists())
        self.assertEqual(active.read_text(), original)
        self.run_cli("verify")

    def test_cost_uses_the_active_path_for_parked_skills(self):
        self.run_cli("stage", str(self.source("example")))
        self.run_cli("enable", "example", "--target", "codex")
        before = json.loads(self.run_cli("cost", "--json"))
        self.run_cli("quarantine", "example", "--target", "codex")
        after = json.loads(self.run_cli("cost", "--json"))
        self.assertEqual(after["active_discovery_bytes_per_turn"], 0)
        self.assertEqual(
            before["active_discovery_bytes_per_turn"],
            after["quarantined_discovery_bytes_saved_per_turn"],
        )

    def test_status_groups_quarantine_and_shows_hashes_on_request(self):
        self.run_cli("stage", str(self.source("example")))
        self.run_cli("enable", "example", "--target", "codex")
        self.run_cli("quarantine", "example", "--target", "codex")
        project_vault = self.opsec / "quarantine/projects/example-project"
        project_vault.mkdir(parents=True)
        shutil.copytree(self.source("parked"), project_vault / "parked")
        self.run_cli("lock")

        summary = self.run_cli("status")
        self.assertIn("Quarantined copies (2)", summary)
        self.assertIn("Agent vault: codex (1)\n    example", summary)
        self.assertIn("Project vault: example-project (1)\n    parked", summary)
        self.assertNotIn("projects/example-project", summary)
        self.assertNotIn("sha256:", summary)
        self.assertNotIn("\x1b", summary)

        details = self.run_cli("status", "--details")
        self.assertIn("example  sha256:", details)
        self.assertIn(str(self.opsec / "quarantine"), details)
        data = json.loads(self.run_cli("status", "--json"))
        self.assertEqual(data["quarantined_skills"], ["codex/example", "projects/example-project/parked"])

    def test_hooks_merge_preserves_modes_and_is_idempotent(self):
        old_bin = self.home / ".local/bin/skill-opsec"
        old_wrapper = self.home / ".local/bin/skill-opsec-hook"
        original = {
            ".claude/settings.json": {"hooks": {"PreToolUse": [{"matcher": "Bash", "hooks": [
                {"type": "command", "command": "/bin/true"}
            ]}, {"matcher": "Bash|Write|Edit|MultiEdit", "hooks": [
                {"type": "command", "command": str(old_wrapper), "timeout": 5}
            ]}]}},
            ".cursor/hooks.json": {"version": 1, "hooks": {"beforeFileEdit": [
                {"command": f"{old_bin} hook pre-tool-use"}, {"command": "/bin/true"}
            ]}},
            ".gemini/config/hooks.json": {
                "local": {"enabled": False},
                "skill-opsec-guard": {"SessionStart": [
                    {"type": "command", "command": f"{old_bin} hook session-start --agent antigravity", "timeout": 5}
                ]},
            },
        }
        (self.home / ".gemini/antigravity-cli").mkdir(parents=True)
        for relative, config in original.items():
            path = self.home / relative
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(json.dumps(config))
            path.chmod(0o400)
        self.run_cli("install-hooks", "--dry-run")
        for relative, config in original.items():
            path = self.home / relative
            self.assertEqual(path.read_text(), json.dumps(config))
            self.assertEqual(stat.S_IMODE(path.stat().st_mode), 0o400)

        self.run_cli("install-hooks")
        updated = {}
        for relative in original:
            path = self.home / relative
            updated[relative] = path.read_text()
            self.assertEqual(stat.S_IMODE(path.stat().st_mode), 0o400)
            self.assertIn("hook pre-tool-use", updated[relative])
            self.assertNotIn(str(old_bin), updated[relative])
        for relative in (".claude/settings.json", ".cursor/hooks.json"):
            self.assertIn("/bin/true", updated[relative])
        self.assertFalse(json.loads(updated[".gemini/config/hooks.json"])["local"]["enabled"])

        self.run_cli("install-hooks")
        for relative, content in updated.items():
            self.assertEqual((self.home / relative).read_text(), content)

        invalid = self.home / ".cursor/hooks.json"
        invalid.chmod(0o600)
        invalid.write_text("{")
        self.run_cli("install-hooks", "--agent", "cursor", expected=1)
        self.assertEqual(invalid.read_text(), "{")

    def test_installed_wrapper_forwards_sops_commands_for_approval(self):
        install_dir = self.home / ".local/bin"
        install_dir.mkdir(parents=True)
        shutil.copy(CLI, install_dir)
        wrapper = install_dir / "sops-hook"
        shutil.copy(CLI.with_name(wrapper.name), wrapper)
        (self.home / ".cursor").mkdir()
        self.run_cli("install-hooks", "--agent", "cursor")
        config = json.loads((self.home / ".cursor/hooks.json").read_text())
        self.assertEqual(config["hooks"]["beforeShellExecution"], [{"command": str(wrapper)}])

        result = subprocess.run(
            [wrapper], env=dict(os.environ, HOME=str(self.home)),
            input=json.dumps({"cursor_version": "test", "command": "sops enable example"}),
            capture_output=True, text=True, check=True,
        )
        self.assertEqual(json.loads(result.stdout)["permission"], "ask")
