<!-- markdownlint-disable MD033 -->
<h1 align="center">
  <img src="app-icon.png" width="100" alt="PokeAtlas Pokémon Pokédex app icon">
  <div align="center">PokeAtlas: Pokémon Pokédex for Android</div>
</h1>
<!-- markdownlint-enable MD033 -->

> An Android Pokémon Pokédex to search species, compare type matchups, and explore categories, gender ratios, stats, abilities, evolutions, forms, and artwork.

---

## Overview

PokeAtlas is an open-source Pokémon Pokédex app for Android. Look up Pokémon by name or type, see each Pokémon's category and gender ratio, check type effectiveness, and explore base stats, abilities, evolution chains, alternate forms, and artwork. Its bundled Pokédex database is generated from [PokeAPI](https://github.com/PokeAPI/pokeapi). The app is built with Tauri, React, and TypeScript.

---

## Pokémon Pokédex features

- **Complete Pokémon Pokédex** — browse every Pokémon available to date
- **Pokémon search** — find Pokémon by name
- **Type filters** — browse Pokémon by one or two types
- **Type effectiveness chart** — see damage matchups for selected types or a Pokémon
- **Pokémon species category and gender ratio** — view a Pokémon's category label and female-to-male ratio, or see when its gender is unknown
- **Pokémon detail panel** showing:
  - Base stats and abilities
  - Official artwork, Pokémon HOME renders, or sprites, including shiny variants
  - Evolution chains and alternate forms
  - Full image viewer with zoom and download capability

---

## Tech Stack

| Layer           | Technology                                    |
| --------------- | --------------------------------------------- |
| Framework       | [Tauri 2](https://tauri.app/)                 |
| Frontend        | [React](https://react.dev/)                   |
| Language        | [TypeScript](https://www.typescriptlang.org/) |
| Styling         | [SCSS](https://sass-lang.com/)                |
| Target Platform | Android                                       |

---

## Prerequisites

Before you begin, make sure you have the following installed:

- [Node.js](https://nodejs.org/) 24.x
- [pnpm](https://pnpm.io/installation) 9.15.9
- [Rust](https://www.rust-lang.org/tools/install) (stable)
- JDK 17
- [Android Studio](https://developer.android.com/studio) with Android SDK Platform 36, Build Tools 36.0.0, and NDK 27.0.12077973
- Tauri CLI: `cargo install tauri-cli`

Follow the official [Tauri Android setup guide](https://tauri.app/distribute/google-play/) for full environment configuration.

---

## Getting Started

### Install dependencies

```bash
pnpm install
```

### Formatting

Pre-commit hooks format staged frontend and configuration files with Prettier and Rust files with rustfmt. They are installed by `pnpm install`.

### Update app version

Run the version updater to display the current version and enter the new one:

```bash
pnpm version:update
```

It updates `package.json`, `src-tauri/Cargo.toml`, and `src-tauri/tauri.conf.json`. Cargo updates `src-tauri/Cargo.lock` automatically when the manifest change is resolved.

### Regenerate the bundled database

To rebuild the bundled SQLite database from PokeAPI, run:

```bash
pnpm sqlite:generate
```

The script requires Git, `uv`, and the `sqlite3` CLI.

### Run in development

For development, running as a web app is recommended — it has faster build times and a quicker feedback loop:

```bash
pnpm dev
```

You can also run directly on Android, though iteration is slower:

```bash
export JAVA_HOME=$(/usr/libexec/java_home -v 17)
export PATH="$JAVA_HOME/bin:$PATH"
pnpm tauri android dev
```

Use JDK 17 for Android development; newer Android Studio JDKs may not be supported by the Kotlin Gradle tooling.

### Build for Android

```bash
pnpm android:build
```

This creates APK and AAB files under `src-tauri/gen/android/app/build/outputs/apk/universal/release/` and copies the APK to `dist/`.

#### Android release signing

The Android Gradle build reads release-signing settings from a `.env` file in the repository root. Create that file with the values for your own keystore:

```dotenv
ANDROID_KEYSTORE_FILE=/absolute/path/to/your/upload-keystore.jks
ANDROID_KEYSTORE_PASSWORD=your-keystore-password
ANDROID_KEY_ALIAS=your-key-alias
```

The keystore password is also used as the key password. Keep `.env` local; it is ignored by Git and must not be committed. Debug builds do not require these settings, but release builds do.

The Android APK workflow builds on pushes to `main` and can also be started manually. Manual runs build the APK without publishing a release.

After a successful `main` build, CI creates a GitHub release with the APK and detailed commit-message bodies when `package.json` has a version that does not already have a release tag. Keep the app version updated before merging a release.

### Pull request checks

Pull requests run frontend lint, TypeScript/build, Rust formatting, and Rust tests. Require the `Frontend` and `Rust` status checks in `main` branch protection to block merges on failure. Run them locally with:

```bash
pnpm exec eslint src vite.config.ts
pnpm build
cargo fmt --manifest-path src-tauri/Cargo.toml --all -- --check
cargo test --manifest-path src-tauri/Cargo.toml
```

### Build for Windows from Linux

This project cross-compiles to Windows using the x86_64-pc-windows-msvc target via cargo-xwin, which downloads the MSVC CRT/SDK headers so you don't need a Windows machine or Wine.

#### 1. Install system dependencies

```bash
sudo apt install clang lld llvm
```

This provides `clang` (used as `clang-cl`, the MSVC-compatible C/C++ compiler), `lld` (used as `lld-link`, the MSVC-compatible linker), and the `llvm-rc`/`llvm-ar` tools.

#### 2. Symlink the LLVM tools to their MSVC-style names

`cargo-xwin` expects tools named `clang-cl`, `lld-link`, `llvm-lib`, and `llvm-rc`. On
Debian/Ubuntu these ship as versioned binaries (e.g. `clang-18`), so create symlinks
pointing to whatever version you have installed:

```bash
# Check your installed versions first
ls /usr/bin/clang-* /usr/bin/lld-* /usr/bin/llvm-ar-* /usr/bin/llvm-rc-*

# Adjust the version numbers below to match, then run:
sudo ln -sv /usr/bin/clang-18   /usr/local/bin/clang-cl
sudo ln -sv /usr/bin/lld-18     /usr/local/bin/lld-link
sudo ln -sv /usr/bin/llvm-ar-18 /usr/local/bin/llvm-lib
sudo ln -sv /usr/bin/llvm-rc-18 /usr/local/bin/llvm-rc
```

Verify they resolve:

```bash
which clang-cl lld-link llvm-lib llvm-rc
```

#### 3. Install Rust's Windows MSVC target

```bash
rustup target add x86_64-pc-windows-msvc
```

#### 4. Install `cargo-xwin`

```bash
cargo install cargo-xwin
```

The first build will download the Windows SDK/CRT headers into `~/.cache/cargo-xwin` (one-time download, a few hundred MB).

#### 5. Build

This will generate a standalone .exe (no installer):

```bash
pnpm windows:build
```

---

## Project Structure

```text
pokeatlas/
├── public/                     # Static web assets
├── scripts/                    # Build and packaging scripts
├── src/                         # React + TypeScript frontend
│   ├── assets/                  # Fonts, icons, and Poké Ball SVGs
│   ├── common/
│   │   └── graphql/             # GraphQL query definitions
│   ├── components/
│   ├── config/                  # Frontend configuration
│   ├── data/                    # Pokémon names and IDs
│   ├── hooks/
│   ├── store/                   # Zustand stores
│   ├── styles/
│   ├── types/
│   ├── App.tsx
│   └── main.tsx
├── src-tauri/                   # Tauri backend
│   ├── capabilities/
│   ├── icons/
│   ├── resources/               # Bundled Pokémon SQLite database
│   ├── src/                     # Rust app and GraphQL resolvers
│   └── tauri.conf.json
├── .husky/pre-commit            # Staged-file formatting hook
├── .prettierrc.json
├── rustfmt.toml
└── package.json
```

---

## License

This project is licensed under the [MIT License](LICENSE).

## Pokémon IP and data attribution

PokeAtlas uses Pokémon data from [PokeAPI](https://github.com/PokeAPI/pokeapi), an independent community project. Pokémon and related names, characters, artwork, and other intellectual property belong to their respective owners, including Nintendo, Creatures Inc., GAME FREAK inc., and The Pokémon Company. PokeAtlas is an unofficial fan project and is not affiliated with, endorsed by, or sponsored by these companies.

The PokeAPI attribution does not imply that Pokémon intellectual property is licensed for use by this project.
