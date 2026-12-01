#!/usr/bin/env bash
# Clones PokeAPI, builds and optimizes a standalone SQLite database in src-tauri/resources/.

set -euo pipefail

REPO_URL="https://github.com/PokeAPI/pokeapi"
DB_NAME="pokeapi.sqlite3"

# Root setup & target path in src-tauri/resources/
SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd -- "$SCRIPT_DIR/.." && pwd)"
REPO_DIR="${ROOT_DIR}/pokeapi_temp"
TARGET_DIR="${ROOT_DIR}/src-tauri/resources"
DEST_PATH="${TARGET_DIR}/${DB_NAME}"

if [ -t 1 ] || [ -t 2 ]; then
  CYAN='\033[0;36m'
  GREEN='\033[0;32m'
  YELLOW='\033[0;33m'
  RED='\033[0;31m'
  BOLD='\033[1m'
  NC='\033[0m'
else
  CYAN=''
  GREEN=''
  YELLOW=''
  RED=''
  BOLD=''
  NC=''
fi

log_step() {
  echo -e "${CYAN}>${NC} $1"
}

log_success() {
  echo -e "${BOLD}${GREEN}$1${NC}"
}

log_warning() {
  echo -e "${BOLD}${YELLOW}$1${NC}"
}

log_error() {
  echo -e "${RED}ERROR:${NC} $1" >&2
}

log_fail() {
  log_error "$1"
  exit 1
}

file_sha256() {
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$1" | awk '{print $1}'
  elif command -v shasum >/dev/null 2>&1; then
    shasum -a 256 "$1" | awk '{print $1}'
  else
    log_fail "sha256sum or shasum is required to compare database versions."
  fi
}

# ---------------------------------------------------------------------------
# 1. Check prerequisites & target directory
# ---------------------------------------------------------------------------

log_step "Checking prerequisites..."

if ! command -v git >/dev/null 2>&1; then
  log_fail "git is not installed."
fi

if ! command -v uv >/dev/null 2>&1; then
  log_warning "'uv' package manager not found. Installing now..."
  curl -LsSf https://astral.sh/uv/install.sh | sh
  export PATH="$HOME/.local/bin:$HOME/.cargo/bin:$PATH"

  if ! command -v uv >/dev/null 2>&1; then
    log_fail "uv installation completed, but 'uv' is not available on PATH."
  fi
fi

# Ensure output directory exists
mkdir -p "$TARGET_DIR"

log_success "Prerequisites OK (git: $(git --version), uv: $(uv --version))"

# ---------------------------------------------------------------------------
# 2. Clone repository
# ---------------------------------------------------------------------------

if [ -d "$REPO_DIR" ]; then
  log_step "Existing build directory '$REPO_DIR' found. Removing for a clean build..."
  rm -rf "$REPO_DIR"
fi

log_step "Cloning $REPO_URL..."
git clone --quiet --depth 1 --no-recurse-submodules "$REPO_URL" "$REPO_DIR"

cd "$REPO_DIR"
log_step "Build directory: $(pwd)"

# ---------------------------------------------------------------------------
# 3. Environment & Dependencies
# ---------------------------------------------------------------------------

log_step "Installing Python environment via uv..."
UV_NO_PROGRESS=1 uv sync --quiet
PYTHON_VERSION="$(uv run --quiet python --version 2>&1 | awk '{print $2}')"
log_success "Python ready: CPython ${PYTHON_VERSION}"

export DJANGO_SETTINGS_MODULE="config.local"
DJANGO_SQLITE_FILE="db.sqlite3"

if [ -f "$DJANGO_SQLITE_FILE" ]; then
  rm -f "$DJANGO_SQLITE_FILE"
fi

# ---------------------------------------------------------------------------
# 4. Django Migrations & Base Build
# ---------------------------------------------------------------------------

log_step "Running Django database migrations..."
uv run --quiet python manage.py migrate --verbosity 0

log_step "Populating database from data/v2/csv..."
uv run --quiet python manage.py shell >/dev/null <<'EOF'
from data.v2.build import build_all
build_all()
EOF

# ---------------------------------------------------------------------------
# 5. Remove unused tables to reduce file size
# ---------------------------------------------------------------------------

KEEP_LANGUAGES="(1, 2, 9)"  # 1=ja-Hrkt, 2=ja, 9=en

log_step "Trimming database..."

if ! command -v sqlite3 >/dev/null 2>&1; then
  log_fail "sqlite3 CLI is required for trimming but was not found."
fi

# Keep only the selected languages in every table that has a language_id column.
TABLES=$(sqlite3 "$DJANGO_SQLITE_FILE" "
  SELECT m.name FROM sqlite_master m
  JOIN pragma_table_info(m.name) p
  WHERE m.type = 'table' AND p.name = 'language_id';
")

for TABLE in $TABLES; do
  sqlite3 "$DJANGO_SQLITE_FILE" "DELETE FROM $TABLE WHERE language_id NOT IN $KEEP_LANGUAGES;"
done

# Keep only moves for the latest version group.
sqlite3 "$DJANGO_SQLITE_FILE" "DELETE FROM pokemon_v2_pokemonmove
WHERE version_group_id != (SELECT MAX(id) FROM pokemon_v2_versiongroup);"

# Keep only the latest flavor text per species and language.
sqlite3 "$DJANGO_SQLITE_FILE" "
DELETE FROM pokemon_v2_pokemonspeciesflavortext
WHERE id NOT IN (
  SELECT id FROM (
    SELECT id, ROW_NUMBER() OVER (
      PARTITION BY pokemon_species_id, language_id
      ORDER BY version_id DESC
    ) AS rn
    FROM pokemon_v2_pokemonspeciesflavortext
  ) WHERE rn = 1
);
"

log_step "Dropping unused data..."
# Add tables that can be safely removed to this list for future builds.
sqlite3 "$DJANGO_SQLITE_FILE" "DROP TABLE IF EXISTS pokemon_v2_encounter;"
sqlite3 "$DJANGO_SQLITE_FILE" "DROP TABLE IF EXISTS pokemon_v2_encounterconditionvaluemap;"
sqlite3 "$DJANGO_SQLITE_FILE" "DROP TABLE IF EXISTS pokemon_v2_pokemongameindex;"
sqlite3 "$DJANGO_SQLITE_FILE" "DROP TABLE IF EXISTS pokemon_v2_pokemonsprites;"

sqlite3 "$DJANGO_SQLITE_FILE" "
DROP TABLE IF EXISTS pokemon_v2_moveflavortext;
DROP TABLE IF EXISTS pokemon_v2_itemflavortext;
DROP TABLE IF EXISTS pokemon_v2_itemeffecttext;
DROP TABLE IF EXISTS pokemon_v2_itemsprites;
DROP TABLE IF EXISTS pokemon_v2_moveeffecteffecttext;
DROP TABLE IF EXISTS pokemon_v2_pokemoncries;
DROP TABLE IF EXISTS pokemon_v2_pokemonformsprites;
DROP TABLE IF EXISTS pokemon_v2_abilityflavortext;
"
sqlite3 "$DJANGO_SQLITE_FILE" "VACUUM;"

log_step "Normalizing migration timestamps for reproducible output..."
sqlite3 "$DJANGO_SQLITE_FILE" \
  "UPDATE django_migrations SET applied = '2000-01-01 00:00:00';"

# ---------------------------------------------------------------------------
# 6. Database Optimization & Copy to src-tauri/resources/
# ---------------------------------------------------------------------------

if [ ! -f "$DJANGO_SQLITE_FILE" ]; then
  log_fail "Database build failed: $DJANGO_SQLITE_FILE was not created."
fi

log_step "Optimizing SQLite storage footprint (VACUUM)..."
if command -v sqlite3 >/dev/null 2>&1; then
  sqlite3 "$DJANGO_SQLITE_FILE" "VACUUM;"
fi

NEW_DB_HASH="$(file_sha256 "$DJANGO_SQLITE_FILE")"
CURRENT_DB_HASH=""
if [ -f "$DEST_PATH" ]; then
  CURRENT_DB_HASH="$(file_sha256 "$DEST_PATH")"
fi

if [ "$NEW_DB_HASH" != "$CURRENT_DB_HASH" ]; then
  log_step "Database hash changed; copying database to $DEST_PATH"
  cp "$DJANGO_SQLITE_FILE" "$DEST_PATH"

  if [ ! -f "$DEST_PATH" ]; then
    log_fail "Target file $DEST_PATH missing after build."
  fi
fi

# ---------------------------------------------------------------------------
# 7. Cleanup & Verification
# ---------------------------------------------------------------------------

cd "$ROOT_DIR"
log_step "Cleaning up temporary build folder: $REPO_DIR"
rm -rf "$REPO_DIR"

if [ "$NEW_DB_HASH" != "$CURRENT_DB_HASH" ]; then
  DB_VERSION_DATE="$(date +%d/%m/%Y)"
  DB_VERSION_FILE="${ROOT_DIR}/src-tauri/src/lib.rs"
  log_step "Updating DB_VERSION to $DB_VERSION_DATE..."
  DB_VERSION_MATCHES="$(grep -Ec '^const DB_VERSION: &str = "[^"]*";$' "$DB_VERSION_FILE" || true)"
  if [ "$DB_VERSION_MATCHES" -ne 1 ]; then
    log_fail "Expected one DB_VERSION constant in $DB_VERSION_FILE, found $DB_VERSION_MATCHES."
  fi

  DB_VERSION_TEMP="$(mktemp "${DB_VERSION_FILE}.XXXXXX")"
  cp -p "$DB_VERSION_FILE" "$DB_VERSION_TEMP"
  if ! sed -E \
    "s|^const DB_VERSION: &str = \"[^\"]*\";$|const DB_VERSION: \&str = \"${DB_VERSION_DATE}\";|" \
    "$DB_VERSION_FILE" > "$DB_VERSION_TEMP"; then
    rm -f "$DB_VERSION_TEMP"
    log_fail "Failed to update DB_VERSION in $DB_VERSION_FILE."
  fi
  mv "$DB_VERSION_TEMP" "$DB_VERSION_FILE"

  SIZE=$(du -h "$DEST_PATH" | cut -f1)
  log_success "Build complete! New database generated at $DEST_PATH ($SIZE)"
else
  log_warning "Database unchanged; resource and DB_VERSION were left unchanged."
fi