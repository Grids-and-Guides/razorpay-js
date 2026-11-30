# Contributing to razorpay-js

Thanks for helping! This guide covers everything from setup to release.

## Prerequisites

- **Node.js 22 or 24** (`.nvmrc` pins 24: run `nvm use`)
- **pnpm**: run `corepack enable`. The exact version comes from `packageManager` in `package.json`.

## Setup

1. **Fork** the repository: click **Fork** on
   [Grids-and-Guides/razorpay-js](https://github.com/Grids-and-Guides/razorpay-js).
2. **Clone your fork** and add the original repository as `upstream`:

   ```bash
   git clone https://github.com/<your-username>/razorpay-js.git
   cd razorpay-js
   git remote add upstream https://github.com/Grids-and-Guides/razorpay-js.git
   ```

   With the [GitHub CLI](https://cli.github.com), `gh repo fork Grids-and-Guides/razorpay-js --clone`
   does both steps and sets up `upstream` for you.

3. **Install and check** that everything works:

   ```bash
   corepack enable
   pnpm install      # also installs the git hooks
   pnpm build
   pnpm test
   ```

Maintainers with write access can clone `Grids-and-Guides/razorpay-js` directly and push branches
to it instead of using a fork. Everything else below is the same.

## Repository layout

```
packages/core     @razorpay-js/core   framework-agnostic loader, checkout helpers, types
packages/react    @razorpay-js/react  React hook (re-exports everything from core)
tooling/          shared tsconfig and ESLint config (private)
examples/         example apps; examples/server is the shared order + verify API
.changeset/       pending release notes
```

## Everyday commands

| Command                                 | What it does                                     |
| --------------------------------------- | ------------------------------------------------ |
| `pnpm dev`                              | Rebuilds every package on change                 |
| `pnpm test`                             | Runs all tests once                              |
| `pnpm test:watch`                       | Vitest watch mode (no build needed)              |
| `pnpm test:coverage`                    | Tests with a coverage report in `coverage/`      |
| `pnpm lint` / `pnpm lint:fix`           | ESLint                                           |
| `pnpm format`                           | Prettier                                         |
| `pnpm typecheck`                        | `tsc --noEmit` in every package                  |
| `pnpm build`                            | Builds packages to `dist/`                       |
| `pnpm check:exports`                    | publint + arethetypeswrong on the built packages |
| `pnpm size`                             | Checks bundle size budgets                       |
| `pnpm --filter @razorpay-js/react test` | Runs one package's script                        |

## Working on an issue

We don't assign issues. Anyone can work on any open issue, and we review pull requests in the order
they arrive.

- Comment on the issue to say you're working on it, so others can avoid duplicate work.
- Open a pull request early. A draft PR is fine and shows that the work is moving.
- If you stop, leave a comment so someone else can pick it up.
- If an issue already has an active PR, help review or test it instead of opening a competing one.

Issues labelled `good first issue` are a good place to start.

## Making a change

1. **Pick an issue** (see [Working on an issue](#working-on-an-issue)). For anything bigger than a
   bug fix, agree on the approach in the issue first.
2. **Create a branch from the latest `develop`** (the default branch). PRs target `develop`; `main`
   only receives releases.

   ```bash
   git fetch upstream
   git switch -c fix/retry-script-load upstream/develop
   ```

   Name branches `<type>/<short-description>`, using the same types as commits, for example
   `feat/vue-adapter` or `docs/react-vite-example`.

3. **Write tests** alongside the change. Tests live in each package's `test/` folder. Use the fake
   `window.Razorpay` in `packages/core/test/helpers.ts`. Tests must never load the real `checkout.js`.
4. **Add a changeset** if you changed a published package:
   ```bash
   pnpm changeset
   ```
   Pick the packages and bump type (`patch` = fix, `minor` = new feature, `major` = breaking),
   then write one or two sentences for the changelog, aimed at users.
5. **Commit** using [Conventional Commits](https://www.conventionalcommits.org/), e.g.
   `fix(react): keep status after remount`. A commit hook checks this.
6. **Push to your fork** and open a PR:

   ```bash
   git push -u origin fix/retry-script-load
   ```

   On GitHub, open the PR against `Grids-and-Guides/razorpay-js` with **`develop`** as the base
   branch. Keep **Allow edits by maintainers** ticked so we can push small fixes. Write
   `Closes #123` in the description to link the issue.

7. **CI and review.** CI must pass, and a maintainer reviews the PR. On your first PR, a maintainer
   has to approve the CI run before it starts (a GitHub safety rule for forks). We squash-merge, so
   the PR title must also be a conventional commit.
8. **Stay up to date.** If `develop` moves on or there's a conflict, rebase and force-push:

   ```bash
   git fetch upstream
   git rebase upstream/develop
   git push --force-with-lease
   ```

The pre-commit hook runs ESLint and Prettier on staged files.

## Testing against real Razorpay

Use **test mode** keys from the Razorpay Dashboard (`rzp_test_…`). Never commit keys. Example
apps read them from `.env` files, which git ignores. Razorpay's
[test card and UPI details](https://razorpay.com/docs/payments/payments/test-card-details/)
let you simulate success and failure.

## Code guidelines

- Public API changes need an issue and maintainer agreement first.
- `@razorpay-js/core` has **zero runtime dependencies** and no framework imports.
- No `console.*`, `alert()`, or other side effects in library code. Report errors through typed
  errors (`RazorpayError` subclasses) or returned state.
- Every exported function and type needs a TSDoc comment. These show up in users' editors.
- Keep within the size budgets in the root `package.json`.

## Adding a framework adapter

Open a "Feature request" issue first. A new adapter (e.g. `packages/vue`) needs:
a maintainer willing to own it in `CODEOWNERS`, tests at the same level as React, a README, and an
example app. Copy `packages/react` as a template; the adapter should be a thin layer over
`@razorpay-js/core`.

## Releasing (maintainers)

We use two long-lived branches:

| Branch    | Purpose                                                                             |
| --------- | ----------------------------------------------------------------------------------- |
| `develop` | Default branch. All PRs merge here.                                                 |
| `main`    | Release branch. Every push to `main` publishes whatever versions aren't on npm yet. |

Cutting a release:

1. As PRs with changesets land on `develop`, the **Release** workflow keeps a
   **"chore: version packages"** PR open against `develop`. It bumps versions and writes the CHANGELOGs.
2. When you're ready to release, merge that PR into `develop`.
3. Open a PR from `develop` → `main` titled `chore: release` and merge it with a **merge commit**
   (not squash), so `main` and `develop` keep the same history.
4. The push to `main` publishes to npm using
   [trusted publishing](https://docs.npmjs.com/trusted-publishers) with provenance, then creates
   git tags and GitHub releases. No npm token is stored anywhere.

The publish job refuses to run if unversioned changesets reach `main`, so step 2 can't be skipped by accident.
Because versioning happens on `develop`, there's nothing to merge back from `main` afterwards.

Prereleases: `pnpm changeset pre enter next` publishes to the `next` dist-tag until `pnpm changeset pre exit`.

### Release GitHub App

The version PR is opened by the **razorpay-js release** GitHub App instead of the default
`GITHUB_TOKEN`, because PRs opened with `GITHUB_TOKEN` don't trigger CI. That way the version PR gets
its required checks and goes through review like any other PR.

| Setting                                 | Value                                                                 |
| --------------------------------------- | --------------------------------------------------------------------- |
| Owner                                   | `Grids-and-Guides` org, installed only on `razorpay-js`               |
| Repository permissions                  | Contents: read & write · Pull requests: read & write · Metadata: read |
| Webhook                                 | Off                                                                   |
| `release-pr` environment (develop only) | variable `RELEASE_APP_CLIENT_ID`, secret `RELEASE_APP_PRIVATE_KEY`    |

To rotate the key: generate a new private key in the App's settings, replace `RELEASE_APP_PRIVATE_KEY`,
then delete the old key from the App.

### npm trusted publishing

Publishing uses [npm trusted publishing](https://docs.npmjs.com/trusted-publishers): the Release
workflow proves its identity to npm with GitHub's OIDC token, so **no npm token is stored anywhere**,
and every release gets a provenance attestation.

Each package has a trusted publisher on npmjs.com (package → _Settings_ → _Trusted Publisher_) with:

| Field                             | Value                                                                          |
| --------------------------------- | ------------------------------------------------------------------------------ |
| Publisher                         | GitHub Actions                                                                 |
| Organization or user / Repository | `Grids-and-Guides` / `razorpay-js`                                             |
| Workflow filename                 | `release.yml`                                                                  |
| Environment                       | `npm`                                                                          |
| Allowed actions                   | `npm publish` (and the always-allowed `npm stage publish`); `npm dist-tag` off |

**Adding a new package** (e.g. a framework adapter): npm only allows a trusted publisher on a package
that already exists. Publish its first version manually with 2FA (`pnpm publish --access public` from
the package folder), then add the trusted publisher above. A new connection stays "Pending validation"
until the workflow publishes through it, and must be validated within npm's deadline.

Never add an `NPM_TOKEN` secret back to the repository.
