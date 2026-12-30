# RepoExe Agent Guidelines

## 🧪 Testing & Verification Commands

- **Unit Tests (Bun Test):** `bun test --parallel`
- **Type Check (Bun Check):** `bun check`
- **Lint (Bun Lint):** `bun lint`
- **Code Formatter (Bun Format):** `bun fmt --check` (or `bun fmt --staged`)
- **Recipe & Health Audit:** `bun run audit`
- **Build CLI:** `bun run build`
- **Generate Shards:** `bun run shards`
- **ABI Check:** `bun run abi-check`
- **Index (Site Prep):** `bun run index` (runs `prepareSite()` locally unless `--publish-apt` or `--publish-pacman` is passed)
- **Site Build / Serve:** `bun run build:site`, `bun run serve:site`

## 📦 Release & Publication Commands (Destructive)

- **Prune Remote Assets:** `bun run prune` deletes orphaned GitHub Releases/tags and superseded `.deb` / Pacman repo assets. Outside CI (`CI`/`GITHUB_ACTIONS` unset), it defaults to dry-run unless `--force` is passed (and `--dry-run` forces dry-run anywhere). Only run it with `--force` **after** `bun scripts/cli/index_gen.ts --publish-apt` and `--publish-pacman` succeed so published APT/Pacman metadata never references deleted files.

## 🏗️ Architectural Constraints

1.  **Site Directory:** The root `site/` folder is strictly for generated build artifacts (like `packages.json` and registry index HTML files) and is ignored in `.gitignore`. **All source files for the frontend (HTML/JS/CSS) and installation scripts must go in `scripts/site/`.** `scripts/cli/index_gen.ts` copies them over during CI.
2.  **Staging Directories:** Any temporary directories created during generation (like `apt_staging`) must be added to `.gitignore`.
3.  **Docker Builders:** All Docker configurations (`Dockerfile.builder`, `Dockerfile.tester`, `Dockerfile.pacman-tester`, `apparmor-repoexe-builder`, `ndk-patches/`, `crossenv-patches/`) must remain in `scripts/docker/` and are triggered by `.github/workflows/docker.yml`. Tester images exclusively target Bionic libc (`x11-repo`, `root-repo`) without `glibc-repo` or `glibc-runner`. Builder/tester runs enforce least-privilege hardening (`--cap-drop ALL`, `--security-opt no-new-privileges:true`, `--pids-limit`, AppArmor profile on runners, `--network none` on testers, and `--read-only` on `pacman-tester`). Modifying `scripts/docker/` files returns an empty package matrix `[]` in `scripts/cli/generate_shards.ts` so package rebuilds are not falsely triggered.
4.  **No `__init__.py` in Deb Roots:** When building `.deb` packages via `scripts/builders/debian.ts`, ensure source recipe metadata (`recipe.ts`, `pkg.yml`, `__init__.py`) are excluded from the archive root to prevent `dpkg` read-only errors on Termux.
5.  **GitHub Releases:** When using `gh release create` programmatically, do not pass `--clobber`. It is invalid for creation operations and causes silent failures.
6.  **Binary Dependency Invariants:** Binary `DEBIAN/control` files strictly forbid architecture qualifiers (`[arch]`). All architecture qualifiers must be filtered and stripped at packaging time via `scripts/core/dependencies.ts`. Supported package formats are `apt` (`.deb`) and `pacman` (`.pkg.tar.zst`).
7.  **Bionic Compatibility Invariants:** All polyfill functions in `scripts/compat/bionic_compat.c` must compile with `-fvisibility=hidden` (`visibility("hidden")`) to prevent dynamically linked executables from exporting them and interposing over `libc.so` or external runtimes. External Bionic libc imports (`environ`, `__errno`, `__get_h_errno`) referenced inside hidden visibility regions must explicitly declare `visibility("default")`. Mathematical polyfills (`sincos`, `sincosf`) must use `optnone` / `optimize("O0")` to prevent compiler optimization loops.
8.  **Bionic Guile i18n Invariant:** Android Bionic's `<langinfo.h>` lacks `GROUPING` and `MON_GROUPING`. Cross-compiled GNU Guile bytecode (`ice-9/i18n.go`) calls `nl-langinfo(GROUPING)`, causing `number->locale-string` to throw `Unbound variable: GROUPING` on Android. Applications embedding Guile on Android must guard or monkey-patch `(ice-9 i18n)`'s `number->locale-string` (or fallback to `number->string`) to prevent unhandled runtime exceptions.
9.  **APT & Pacman Release & Asset Invariant:** Package release tags are named by package name (`${pkgName}`), containing `.deb` and `.pkg.tar.zst` assets. Flat APT metadata suites live on release tags `apt-main` and `apt-gui`; Deb822 sources point `URIs:` to `https://github.com/OrgExe/RepoExe/releases/download/` with flat `Suites: apt-main/ apt-gui/` (no `Components:`) and relative `Filename: <releaseTag>/<debName>`. Pacman metadata repos are split per architecture on release tags `pacman-<component>-<arch>` (`aarch64`, `armv7h`, `x86_64`, `i686`) with `Server = https://github.com/OrgExe/RepoExe/releases/download/$repo-$arch` in `$PREFIX/etc/pacman.d/repoexe.conf` (included from `$PREFIX/etc/pacman.conf`) and PGP signatures embedded via `%PGPSIG%` inside `.db` (no standalone `.sig` uploads). Programmatic downloads of release assets with authentication tokens must query the GitHub release asset API endpoint (`asset.url`) with header `Accept: application/octet-stream` rather than `browser_download_url` to prevent authentication redirection failures.
10. **Modern Deb822 Repository & Inline Signed-By Invariant:** The repository configuration strictly uses modern Deb822 format (`$PREFIX/etc/apt/sources.list.d/repoexe.sources`) with an inlined ASCII-armored PGP public key in `Signed-By:`. Legacy `.list` files and standalone keyrings in `$PREFIX/etc/apt/trusted.gpg.d/` are deprecated and must never be generated. In Deb822 multiline fields, continuation lines must begin with a space, and blank lines must be encoded as ` .` (a space followed by a dot) to prevent APT from treating them as stanza delimiters.
11. **Strict PR-Only Workflow Invariant:** Direct pushes to `main` are strictly prohibited by repository rulesets (`current_user_can_bypass: "never"`). All modifications must be developed on a dedicated feature/fix branch, pushed remotely (`git push -q origin <branch>`), and merged strictly via Pull Requests (`gh pr create`).
12. **Compact Commit/PR Naming, Labels & CI Skip Flags:** All commits and PR titles follow compact formats with no redundant prose and a single space after `:`: new packages use `addpkg(<pkg>): <ver>` (e.g., `addpkg(adns): 1.7.0`), other changes use `<type>(<scope>): <summary>`. Automated package update PRs use `bump(bulk): <N> packages`, `bump(<pkg>): <ver>`, `revbump(bulk): <N> packages`, and `revbump(<pkg>): r<rev>` without `[auto-update]` prefixes, sorted via labels (`auto-update`, `update:bulk`, `update:heavy`, `update:abi`). Commit-body CI skip flags strictly accept standalone lines `%ci:skip-build` and `%ci:skip-upload-test` (never PR-title flags or legacy `[skip build]` / `[no-ci]` aliases). AI-assisted commits include trailer `Assisted by: [LLM] [TOOL]` (LLM required, tool optional) in the commit message only, never in PR descriptions.

## 🚀 Workflows & Runners

- All orchestration, compilation, and audit jobs (`Matrix`, `Lint`, `Types`, `Format`, `Audit`, `Tests`, `Upload Preflight`, `build-prereqs`, `build`, `Upload Check`, `Publish`, `Deploy`, `Verify`, `Alert`) execute strictly on standard x86_64 runners via `ubuntu-latest`.
- Required status checks on `main`: `Matrix`, `Lint`, `Tests`, `Verify`.
- Builder and tester containers are compiled for `linux/amd64` using the official Google Android NDK cross-toolchain.
- Cross-architecture verification and smoke tests utilize QEMU user emulation (`docker/setup-qemu-action@v3`) seamlessly on the x86_64 host.
