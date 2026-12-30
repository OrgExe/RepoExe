# Security Policy

## Supported Versions

RepoExe operates on a rolling release model via CI/CD. Security fixes are applied to the latest `main` branch components only; older releases are not supported for backports.

## Scope

Security reports cover:

- Package recipes and patches under `pkg/`
- Build orchestration, dependency resolution, and sanitizers under `scripts/`
- Repository installation script (`scripts/site/install`) and web registry (`scripts/site/`)
- CI/CD workflows under `.github/workflows/`

For vulnerabilities inside upstream software distributed by RepoExe, please report them to the upstream project as well so a patched version can be packaged.

## Verification & Integrity

- APT metadata suites (`apt-main/`, `apt-gui/`) are signed with the repository PGP key, inlined in `$PREFIX/etc/apt/sources.list.d/repoexe.sources`.
- Pacman repositories (`pacman-main-<arch>`, `pacman-gui-<arch>`) embed PGP signatures via `%PGPSIG%` inside `.db` metadata; `$PREFIX/etc/pacman.d/repoexe.conf` is configured with `SigLevel = Optional TrustAll`.
- Upstream source archives are verified against `sha256` checksums when provided in `recipe.ts`.

## Reporting a Vulnerability

If you discover a security vulnerability within RepoExe packages, build scripts, or CI workflows, please do not disclose it publicly until it has been addressed.

Report vulnerabilities via:

1. A **private security advisory** on the [GitHub repository](https://github.com/OrgExe/RepoExe/security/advisories).
2. Emailing **sjnexecontact@gmail.com** directly.

Include a clear description, affected package/file/workflow, reproduction steps, and potential impact. We will endeavor to respond within 48 hours and work with you to resolve the issue promptly.
