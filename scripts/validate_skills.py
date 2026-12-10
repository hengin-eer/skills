#!/usr/bin/env python3
"""Validate the small, shared contract for skills in this repository."""

# Adapted from codex-personal-skills under the MIT license.
# See skills/gh-personal-pr/LICENSE for the upstream notice.

from __future__ import annotations

import re
import sys
from pathlib import Path

import yaml


ROOT = Path(__file__).resolve().parents[1]
NAME_PATTERN = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")


def fail(message: str) -> None:
    print(f"error: {message}", file=sys.stderr)


def read_frontmatter(path: Path) -> tuple[str, str] | None:
    text = path.read_text(encoding="utf-8")
    match = re.match(r"\A---\n(.*?)\n---\n", text, re.DOTALL)
    if not match:
        fail(f"{path}: YAML frontmatter is missing")
        return None
    try:
        fields = yaml.safe_load(match.group(1))
    except yaml.YAMLError:
        fail(f"{path}: invalid YAML frontmatter")
        return None
    if not isinstance(fields, dict):
        fail(f"{path}: frontmatter must be a mapping")
        return None
    name, description = fields.get("name"), fields.get("description")
    if not isinstance(name, str) or not isinstance(description, str) or not description.strip():
        fail(f"{path}: name and description must be non-empty strings")
        return None
    return name, description


def validate_skill(skill_dir: Path) -> bool:
    valid = True
    skill_file = skill_dir / "SKILL.md"
    metadata_file = skill_dir / "agents" / "openai.yaml"
    if not skill_file.is_file():
        fail(f"{skill_file}: missing skill entry point")
        return False
    if not metadata_file.is_file():
        fail(f"{skill_dir}: agents/openai.yaml is missing")
        valid = False
    frontmatter = read_frontmatter(skill_file)
    if frontmatter is None:
        valid = False
    else:
        name, description = frontmatter
        if name != skill_dir.name:
            fail(f"{skill_file}: name {name!r} does not match directory")
            valid = False
        if not NAME_PATTERN.fullmatch(name) or len(name) > 64:
            fail(f"{skill_file}: invalid skill name {name!r}")
            valid = False
        if not 20 <= len(description) <= 1024:
            fail(f"{skill_file}: description must be 20 to 1024 characters")
            valid = False
        if "TODO" in skill_file.read_text(encoding="utf-8"):
            fail(f"{skill_file}: TODO placeholder remains")
            valid = False
    if metadata_file.is_file():
        metadata = metadata_file.read_text(encoding="utf-8")
        for key in ("display_name", "short_description", "default_prompt"):
            if not re.search(rf"^\s*{key}:\s*\S", metadata, re.MULTILINE):
                fail(f"{metadata_file}: {key} is required")
                valid = False
        if frontmatter and f"${frontmatter[0]}" not in metadata:
            fail(f"{metadata_file}: default_prompt must mention ${frontmatter[0]}")
            valid = False
    return valid


def main() -> int:
    skill_dirs = sorted(path for path in (ROOT / "skills").iterdir() if path.is_dir())
    if not skill_dirs:
        fail("no skill directories found")
        return 1
    valid = all([validate_skill(path) for path in skill_dirs])
    if valid:
        print(f"validated {len(skill_dirs)} skill(s)")
        return 0
    return 1


if __name__ == "__main__":
    sys.exit(main())
