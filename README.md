# PokeAtlas

> A Pokémon explorer for Android — search, browse, and dive deep into every Pokémon ever made.

---

## Overview

PokeAtlas is an Android application that catalogs every Pokémon in existence. You can search by name or filter by type combinations, view a full type effectiveness chart for any type matchup, and inspect any Pokémon's base stats, abilities, evolutions, and alternate forms — all in one place. Built with a modern cross-platform stack using Tauri's mobile support, React for the UI, and TypeScript for type-safe development.

---

## Features

- **Complete Pokédex** — every Pokémon available to date
- **Search by name** — instantly find any Pokémon
- **Filter by type combination** — browse by one or two types
- **Type chart** — full damage effectiveness breakdown for the selected types or Pokémon
- **Pokémon detail panel** showing:
  - Base stats
  - Abilities
  - Evolution chain
  - Alternate forms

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

- [Node.js](https://nodejs.org/) (v24.10.1 or higher)
- [pnpm](https://pnpm.io/installation)
- [Rust](https://www.rust-lang.org/tools/install)
- [Android Studio](https://developer.android.com/studio) with the Android SDK
- Tauri CLI: `cargo install tauri-cli`

Follow the official [Tauri Android setup guide](https://tauri.app/distribute/google-play/) for full environment configuration.

---

## Getting Started

### Install dependencies

```bash
pnpm install
```

### Run in development

For development, running as a web app is recommended — it has faster build times and a quicker feedback loop:

```bash
pnpm dev
```

You can also run directly on Android, though iteration is slower:

```bash
pnpm tauri android dev
```

### Build for Android

```bash
pnpm tauri android build
```

#### Android release signing

The Android Gradle build reads release-signing settings from a `.env` file in the repository root. Create that file with the values for your own keystore:

```dotenv
ANDROID_KEYSTORE_FILE=/absolute/path/to/your/upload-keystore.jks
ANDROID_KEYSTORE_PASSWORD=your-keystore-password
ANDROID_KEY_ALIAS=your-key-alias
```

The keystore password is also used as the key password. Keep `.env` local; it is ignored by Git and must not be committed. Debug builds do not require these settings, but release builds do.

---

## Project Structure

```
PokeAtlas/
├── src/                        # React + TypeScript frontend
│   ├── common/                 # Shared utility functions
│   │   └── queries/            # GraphQL queries
│   ├── components/             # UI components
│   ├── data/                   # Static Pokémon names and IDs for API calls
│   ├── hooks/                  # Custom React hooks
│   ├── store/                  # Zustand-based state stores
│   ├── styles/                 # Global SCSS mixins and variables
│   ├── types/                  # TypeScript types for Pokémon types, names, and IDs
│   └── main.tsx                # Entry point
├── src-tauri/                  # Tauri backend (Rust)
│   ├── src/
│   └── tauri.conf.json         # Tauri configuration
├── public/                     # Static assets
└── package.json
```

---

## License

This project is licensed under the [MIT License](LICENSE).
