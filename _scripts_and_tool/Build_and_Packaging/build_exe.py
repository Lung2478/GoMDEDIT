"""
GoMDEDIT — Automated Single-File Executable (.exe) Builder
Packages the React/Vite offline bundle + Python PyWebView shell into dist/GoMDEDIT.exe,
and automatically cleans up temporary build/ and .spec files to keep the root directory clean.
"""
import hashlib
import os
import shutil
import subprocess
import sys


def build() -> None:
    script_dir = os.path.dirname(os.path.abspath(__file__))
    root_dir = os.path.dirname(os.path.dirname(script_dir))
    backend_dir = os.path.join(root_dir, "backend_shell")
    frontend_dir = os.path.join(root_dir, "frontend")
    frontend_dist = os.path.join(frontend_dir, "dist")
    dist_dir = os.path.join(root_dir, "dist")
    build_temp_dir = os.path.join(root_dir, "build")

    # 1. Generate brand icon (.ico)
    sys.path.insert(0, script_dir)
    from icon_gen import generate_icon

    ico_path = generate_icon(backend_dir)
    print(f"[1/4] Generated icon: {ico_path}")

    # 2. Build latest frontend dist
    print("[2/4] Building frontend dist via npm run build...")
    subprocess.run(
        ["npm", "run", "build", "--prefix", frontend_dir],
        check=True,
        shell=True,
    )

    built_exe = os.path.join(dist_dir, "GoMDEDIT.exe")

    # If GoMDEDIT.exe is currently running on Windows, os.remove fails with WinError 5.
    # Gracefully stop the running GoMDEDIT.exe process so PyInstaller can write the new build.
    if os.path.isfile(built_exe):
        try:
            os.remove(built_exe)
        except PermissionError:
            print("      (Stopping running GoMDEDIT.exe instance to update executable...)")
            subprocess.run(
                ["taskkill", "/F", "/IM", "GoMDEDIT.exe"],
                capture_output=True,
            )
            import time
            for _ in range(10):
                time.sleep(0.3)
                try:
                    if os.path.isfile(built_exe):
                        os.remove(built_exe)
                    break
                except PermissionError:
                    continue

    try:
        # 3. Run PyInstaller --onefile --windowed
        print("[3/4] Packaging single executable dist/GoMDEDIT.exe via PyInstaller...")
        pyinstaller_cmd = [
            sys.executable,
            "-m",
            "PyInstaller",
            "--noconfirm",
            "--clean",
            "--onefile",
            "--windowed",
            "--name",
            "GoMDEDIT",
            "--icon",
            ico_path,
            "--paths",
            backend_dir,
            "--add-data",
            f"{frontend_dist};frontend_dist",
            "--add-data",
            f"{ico_path};.",
            "--distpath",
            dist_dir,
            "--workpath",
            build_temp_dir,
            "--specpath",
            build_temp_dir,
            os.path.join(backend_dir, "main.py"),
        ]

        subprocess.run(pyinstaller_cmd, check=True)
    finally:
        # 4. Clean up temporary build/ directory and any stray .spec files in root
        print("[4/4] Cleaning temporary PyInstaller build artifacts...")
        if os.path.isdir(build_temp_dir):
            shutil.rmtree(build_temp_dir, ignore_errors=True)
        stray_spec = os.path.join(root_dir, "GoMDEDIT.spec")
        if os.path.isfile(stray_spec):
            os.remove(stray_spec)
        stray_root_exe = os.path.join(root_dir, "GoMDEDIT.exe")
        if os.path.isfile(stray_root_exe):
            os.remove(stray_root_exe)

    if os.path.isfile(built_exe):
        size_mb = os.path.getsize(built_exe) / (1024 * 1024)
        print(f"\nSUCCESS! Single-file executable created at:\n  -> {built_exe} ({size_mb:.1f} MB)")

    # 5. Copy public distribution docs, licenses & interfaces/ into dist/ alongside GoMDEDIT.exe
    public_repo_dir = os.path.join(root_dir, "public_repo")
    docs_dir = os.path.join(root_dir, "docs")
    interfaces_src_dir = os.path.join(root_dir, "interfaces")

    # Remove any legacy root distribution files from prior releases
    for obsolete_name in ("LICENSE.md", "LICENSE.zh-TW.md", "AI_INTERFACE.md", "SKILL.md"):
        obsolete_path = os.path.join(dist_dir, obsolete_name)
        if os.path.isfile(obsolete_path):
            os.remove(obsolete_path)

    dist_bundle_files = [
        (
            "Quick_Start.md",
            [
                os.path.join(public_repo_dir, "Quick_Start.md"),
                os.path.join(root_dir, "Quick_Start.md"),
                os.path.join(docs_dir, "Quick_Start.md"),
            ],
        ),
        (
            "LICENSE",
            [
                os.path.join(public_repo_dir, "LICENSE"),
                os.path.join(root_dir, "LICENSE"),
            ],
        ),
        (
            "NOTICE",
            [
                os.path.join(public_repo_dir, "NOTICE"),
                os.path.join(root_dir, "NOTICE"),
            ],
        ),
        (
            "THIRD_PARTY_NOTICES.txt",
            [
                os.path.join(public_repo_dir, "THIRD_PARTY_NOTICES.txt"),
                os.path.join(root_dir, "THIRD_PARTY_NOTICES.txt"),
            ],
        ),
    ]
    bundled_rel_paths = ["GoMDEDIT.exe"]
    for out_name, candidate_srcs in dist_bundle_files:
        src = next((p for p in candidate_srcs if p and os.path.isfile(p)), None)
        dst = os.path.join(dist_dir, out_name)
        if src:
            shutil.copy2(src, dst)
            bundled_rel_paths.append(out_name)
            print(f"  -> {dst} (copied)")
        else:
            print(f"  [WARN] Distribution file missing: {out_name}")

    # Copy unified interfaces/ directory tree (AI_INTERFACE.md, MCP config, Skill, Examples)
    dist_interfaces_dir = os.path.join(dist_dir, "interfaces")
    if os.path.isdir(dist_interfaces_dir):
        shutil.rmtree(dist_interfaces_dir)
    if os.path.isdir(interfaces_src_dir):
        shutil.copytree(
            interfaces_src_dir,
            dist_interfaces_dir,
            ignore=shutil.ignore_patterns("__pycache__", "*.pyc", "*.pyo"),
        )
        for dirpath, dirnames, filenames in os.walk(dist_interfaces_dir):
            dirnames.sort()
            for fn in sorted(filenames):
                full_p = os.path.join(dirpath, fn)
                rel_posix = os.path.relpath(full_p, dist_dir).replace(os.sep, "/")
                bundled_rel_paths.append(rel_posix)
                print(f"  -> {full_p} (copied)")
    else:
        print("  [WARN] Distribution directory missing: interfaces/")

    # 6. Generate SHA256SUMS.txt for enterprise verification
    sha_lines = []
    for rel_name in bundled_rel_paths:
        fpath = os.path.join(dist_dir, rel_name.replace("/", os.sep))
        if os.path.isfile(fpath):
            h = hashlib.sha256()
            with open(fpath, "rb") as rf:
                for chunk in iter(lambda: rf.read(65536), b""):
                    h.update(chunk)
            sha_lines.append(f"{h.hexdigest()}  {rel_name}")
    sha_path = os.path.join(dist_dir, "SHA256SUMS.txt")
    with open(sha_path, "w", encoding="utf-8", newline="\n") as sf:
        sf.write("\n".join(sha_lines) + "\n")
    print(f"  -> {sha_path} (SHA-256 checksums generated)")


if __name__ == "__main__":
    build()
