# MyLifeOS — Contributing Guidelines

Thank you for your interest contributing to MyLifeOS. This project is an original software conception and development by **Don Babu**. All contributions are welcome, but please respect the project's copyright and licensing terms.

## 🛠️ Development Setup

1. **Fork the repository** on GitHub: https://github.com/DonBabu-ux/MY-LIFE-OS
2. **Clone your fork**:
   ```bash
   git clone https://github.com/<your-username>/MY-LIFE-OS.git
   cd MY-LIFE-OS
   ```
3. **Create a feature branch** using a descriptive name:
   ```bash
   git checkout -b feature/amazing-feature
   # or
   git checkout -b fix/critical-bug
   ```
4. **Install dependencies**:
   ```bash
   npm install
   ```
5. **Verify the build**:
   ```bash
   npm run app:typecheck
   npm run app:test
   npm run app:lint
   ```

## 📝 Commit Message Conventions

Follow [Conventional Commits](https://conventionalcommits.org/):

```
<type>(<scope>): <description>

[optional body]

[optional footer(s)]
```

**Types:**
- `feat` — New feature
- `fix` — Bug fix
- `docs` — Documentation changes
- `style` — Formatting, missing semi-colons, etc.
- `refactor` — Code restructuring
- `test` — Adding missing tests
- `chore` — Routine maintenance

**Examples:**
```
feat(permissions): add runtime notification permission check
fix(crypto): resolve AES-CBC padding edge case
docs(readme): update developer attribution section
```

## 📂 Branch Naming

- Features: `feature/short-description`
- Bug fixes: `fix/short-description`
- Hotfixes: `hotfix/short-description`
- Documentation: `docs/short-description`

## 🔀 Pull Request Requirements

1. **Branch must be up-to-date** with `main` before opening PR
2. **All checks must pass**:
   - `npm run app:typecheck` — TypeScript type checking
   - `npm run app:test` — All 7 test suites passing (23 tests)
   - `npm run app:lint` — Zero new errors (pre-existing warnings OK)
3. **Code quality**:
   - No `any` types where specific types suffice
   - All original copyright headers preserved
   - No removal of existing attribution notices
4. **Functionality**:
   - All existing tests continue to pass
   - No breaking changes to public APIs without major version bump
   - Offline-first behavior preserved

## ⚖️ Copyright and Licensing

- This project is copyrighted by **Don Babu (2026)**.
- All original source files retain the copyright notice:
  ```
  * MyLifeOS
  * Original Author: Don Babu
  * Original Repository: https://github.com/DonBabu-ux/MY-LIFE-OS
  * Copyright (c) 2026 Don Babu.
  ```
- Third-party dependencies retain their own individual licenses (see NOTICE).
- Contributions must retain applicable copyright and license notices.
- **Do not** remove or modify existing copyright headers on source files.
- **Do not** add attribution to generated/minified code.

## 📄 License

By contributing, you agree that your contributions may be used in accordance with the
project's license (Apache-2.0). You represent that you have the legal right to
contribute and that your contributions are original or covered by an appropriate
open-source license.

## 🐛 Reporting Issues

- Use the GitHub Issues tab for bug reports and feature requests.
- Include version information, platform, and steps to reproduce.
- Check existing issues before creating duplicates.

## 🔒 Security Vulnerabilities

**Do NOT report security vulnerabilities via GitHub Issues.**

Instead, please email security concerns to: [don.babu@example.com]

See [SECURITY.md](SECURITY.md) for full details.

---

## 🙏 Acknowledgments

Contributors who make meaningful contributions will be acknowledged in the
project's release notes and [CHANGELOG](CHANGELOG.md) (if created).

---

## 📬 Contact

- **GitHub**: https://github.com/DonBabu-ux
- **Project**: https://github.com/DonBabu-ux/MY-LIFE-OS