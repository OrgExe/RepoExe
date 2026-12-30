# RepoExe

A Termux package repository distributing standalone CLI, TUI, and GUI tools as native `.deb` (APT) and `.pkg.tar.zst` (Pacman) packages, built against Android NDK r30 in reproducible CI pipelines.

- **Package Registry:** [orgexe.github.io/RepoExe](https://orgexe.github.io/RepoExe/)
- **Supported Architectures:** `aarch64`, `arm` (`armv7h`), `x86_64`, `i686`, `all`
- **APT Suites:** `apt-main/` and `apt-gui/` (flat Deb822 format, hosted via GitHub Releases)
- **Pacman Repos:** `pacman-main-<arch>` and `pacman-gui-<arch>` (`aarch64`, `armv7h`, `x86_64`, `i686`, embedded `%PGPSIG%` signatures)

## Features

- **Native APT & Pacman Repositories:** Distributes `.deb` packages via `$PREFIX/etc/apt/sources.list.d/repoexe.sources` (inlined PGP signing key) and `.pkg.tar.zst` packages via `$PREFIX/etc/pacman.d/repoexe.conf` (included from `$PREFIX/etc/pacman.conf`).
- **Declarative TypeScript Recipes:** Packages are defined in `pkg/<name>/recipe.ts` using `defineRecipe()` and orchestrated with Bun.
- **Independent CI/CD Pipelines:** Dynamic matrix sharding, DAG dependency resolution, Bionic ELF/shebang sanitization, smoke testing, and automated upstream updates.
- **Hermetic Docker Environments:** Reproducible cross-compilation with Android NDK r30 builder and Bionic tester images.

## Installation & Management

Install or re-sync the repository configuration on Termux:

```bash
curl -sL https://orgexe.github.io/RepoExe/install | sh
```

Install the `repoexe` management CLI:

```bash
pkg update && pkg install repoexe
```

Manage the repository integration:

```bash
# Check repository status
repoexe status          # or: repoexe -s, repoexe --status

# Enable or disable repository integration
repoexe enable          # or: repoexe -e, repoexe --enable
repoexe disable         # or: repoexe -d, repoexe --disable

# Completely remove repository integration
repoexe remove          # or: repoexe -r, repoexe --remove

# View version or help
repoexe --version       # or: repoexe -v
repoexe --help          # or: repoexe -h
```

## Repository Structure

| Path                   | Description                                                                        |
| :--------------------- | :--------------------------------------------------------------------------------- |
| `pkg/<name>/recipe.ts` | Declarative package recipes and optional `patches/`                                |
| `scripts/cli/`         | Build, audit, sharding, indexing, ABI check, and update CLIs                       |
| `scripts/core/`        | Recipe types, parser, dependency resolver, fetcher, and versioning                 |
| `scripts/builders/`    | `.deb` (`debian.ts`) and `.pkg.tar.zst` / ALPM repo (`pacman.ts`) builders         |
| `scripts/sanitizer/`   | ELF and shebang sanitizers for Android Bionic                                      |
| `scripts/docker/`      | Builder, APT/Pacman tester Dockerfiles, AppArmor profile, and NDK/crossenv patches |
| `scripts/site/`        | Frontend registry and `install` script sources                                     |
| `.github/workflows/`   | CI build, Docker, package update, and repo sync workflows                          |

## Local Development

RepoExe uses **Bun** exclusively:

```bash
bun install --frozen-lockfile --silent
bun check && bun lint && bun fmt --check
bun test --parallel
bun run audit
```

See [CONTRIBUTING.md](.github/CONTRIBUTING.md) for the PR workflow and recipe reference.

## Contributing & Security

- **Contributors:** Read [CONTRIBUTING.md](.github/CONTRIBUTING.md) before opening a pull request.
- **AI Agents & Maintainers:** Read [AGENTS.md](AGENTS.md) for architectural invariants and CI constraints.
- **Security Reports:** See [SECURITY.md](.github/SECURITY.md) for private disclosure instructions.
