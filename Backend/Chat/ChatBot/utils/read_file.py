import os


def read_file(file_path: str) -> str:
    """
    Read a file. If `file_path` is a simple filename (no path separators),
    try to resolve it from the root agent prompts folder:
      ../prompts/root_agent_prompts/<file_path>[.md]
    Falls back to resolving relative to this utils folder.
    """
    base_dir = os.path.dirname(__file__)

    # If caller passed a bare name (no path separators), try root_agent_prompts first
    if os.path.sep not in file_path and '/' not in file_path:
        prompts_dir = os.path.normpath(os.path.join(base_dir, "..", "prompts", "root_agent_prompts"))
        # try with .md if no extension
        candidate = os.path.join(prompts_dir, file_path)
        if not os.path.splitext(candidate)[1]:
            candidate_md = candidate + ".md"
            if os.path.exists(candidate_md):
                file_path_resolved = candidate_md
            elif os.path.exists(candidate):
                file_path_resolved = candidate
            else:
                # fallback to original relative path
                file_path_resolved = os.path.join(base_dir, file_path)
        else:
            if os.path.exists(candidate):
                file_path_resolved = candidate
            else:
                file_path_resolved = os.path.join(base_dir, file_path)
    else:
        # Special-case: paths referencing prompts/root_agent_prompts should be
        # resolved from the repository prompts folder (one level up), not under utils.
        if "prompts" in file_path:
            parts = file_path.split("prompts", 1)[1].lstrip(os.path.sep).lstrip("/")
            file_path_resolved = os.path.normpath(os.path.join(base_dir, "..", "prompts", parts))
        else:
            # provided a path (relative or absolute) — resolve relative to utils folder
            if os.path.isabs(file_path):
                file_path_resolved = file_path
            else:
                file_path_resolved = os.path.join(base_dir, file_path)

    if not os.path.exists(file_path_resolved):
        raise FileNotFoundError(f"read_file: file not found: {file_path_resolved}")

    with open(file_path_resolved, "r", encoding="utf-8") as f:
        return f.read()