# RepoExe

A Termux package repository distributing standalone CLI, TUI, and GUI tools as native `.deb` (APT) packages, with compiled packages built against Android NDK r30 in reproducible CI pipelines.

- **Package Registry:** [orgexe.github.io/RepoExe](https://orgexe.github.io/RepoExe/)
- **Supported Architectures:** `aarch64`, `arm`, `x86_64`, `i686`, `all`
- **APT Suites:** `apt-main/` and `apt-gui/` (flat Deb822 format, hosted via GitHub Releases)

## Features

- **Native APT Repository:** Distributes `.deb` packages compatible with Termux `apt` and `pkg`, configured via `$PREFIX/etc/apt/sources.list.d/repoexe.sources` with an inlined PGP signing key.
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

| Path                   | Description                                                        |
| :--------------------- | :----------------------------------------------------------------- |
| `pkg/<name>/recipe.ts` | Declarative package recipes and optional `patches/`                |
| `scripts/cli/`         | Build, audit, sharding, indexing, ABI check, and update CLIs       |
| `scripts/core/`        | Recipe types, parser, dependency resolver, fetcher, and versioning |
| `scripts/builders/`    | `.deb` archive builder (`debian.ts`)                               |
| `scripts/sanitizer/`   | ELF and shebang sanitizers for Android Bionic                      |
| `scripts/docker/`      | NDK builder and Bionic tester Dockerfiles and NDK patches          |
| `scripts/site/`        | Frontend registry and `install` script sources                     |
| `.github/workflows/`   | CI build, Docker, package update, and repo sync workflows          |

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
