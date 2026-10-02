#!/usr/bin/env bash
# Clones PokeAPI, builds a standalone SQLite database, seeds sprite URLs,
# optimizes the file size, and outputs directly into src-tauri/resources/.

set -euo pipefail

REPO_URL="https://github.com/PokeAPI/pokeapi"
REPO_DIR="pokeapi_temp"
DB_NAME="pokeapi.sqlite3"

# Root setup & target path in src-tauri/resources/
ROOT_DIR="$(pwd)"
TARGET_DIR="${ROOT_DIR}/src-tauri/resources"
DEST_PATH="${TARGET_DIR}/${DB_NAME}"

log() {
  echo -e "\n>>> $1\n"
}

fail() {
  echo -e "\nERROR: $1\n" >&2
  exit 1
}

# ---------------------------------------------------------------------------
# 1. Check prerequisites & target directory
# ---------------------------------------------------------------------------

log "Checking prerequisites..."

if ! command -v git >/dev/null 2>&1; then
  fail "git is not installed."
fi

if ! command -v uv >/dev/null 2>&1; then
  log "'uv' package manager not found. Installing now..."
  curl -LsSf https://astral.sh/uv/install.sh | sh
  export PATH="$HOME/.local/bin:$HOME/.cargo/bin:$PATH"

  if ! command -v uv >/dev/null 2>&1; then
    fail "uv installation completed, but 'uv' is not available on PATH."
  fi
fi

# Ensure output directory exists
mkdir -p "$TARGET_DIR"

log "Prerequisites OK (git: $(git --version), uv: $(uv --version))"

# ---------------------------------------------------------------------------
# 2. Clone repository
# ---------------------------------------------------------------------------

if [ -d "$REPO_DIR" ]; then
  log "Existing build directory '$REPO_DIR' found. Removing for a clean build..."
  rm -rf "$REPO_DIR"
fi

log "Cloning $REPO_URL..."
git clone --depth 1 --recurse-submodules "$REPO_URL" "$REPO_DIR"

cd "$REPO_DIR"
log "Build directory: $(pwd)"

# ---------------------------------------------------------------------------
# 3. Environment & Dependencies
# ---------------------------------------------------------------------------

log "Installing Python environment via uv..."
uv sync

export DJANGO_SETTINGS_MODULE="config.local"
DJANGO_SQLITE_FILE="db.sqlite3"

if [ -f "$DJANGO_SQLITE_FILE" ]; then
  rm -f "$DJANGO_SQLITE_FILE"
fi

# ---------------------------------------------------------------------------
# 4. Django Migrations & Base Build
# ---------------------------------------------------------------------------

log "Running Django database migrations..."
uv run python manage.py migrate

log "Populating database from data/v2/csv..."
uv run python manage.py shell <<'EOF'
from data.v2.build import build_all
build_all()
EOF

# ---------------------------------------------------------------------------
# 5. Populate Sprite URLs
# ---------------------------------------------------------------------------

# log "Generating GitHub raw sprite URLs..."
# uv run python manage.py shell <<'EOF'
# import json
# from pokemon_v2.models import Pokemon, PokemonSprites

# BASE_URL = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon"

# pokemons = Pokemon.objects.all()
# existing_sprites = {s.pokemon_id: s for s in PokemonSprites.objects.all()}

# sprites_to_create = []
# sprites_to_update = []

# for pokemon in pokemons:
#     p_id = pokemon.id
#     sprite_json = json.dumps({
#         "front_default": f"{BASE_URL}/{p_id}.png",
#         "front_shiny": f"{BASE_URL}/shiny/{p_id}.png",
#         "back_default": f"{BASE_URL}/back/{p_id}.png",
#         "back_shiny": f"{BASE_URL}/back/shiny/{p_id}.png",
#         "front_female": f"{BASE_URL}/female/{p_id}.png",
#         "front_shiny_female": f"{BASE_URL}/shiny/female/{p_id}.png",
#         "back_female": f"{BASE_URL}/back/female/{p_id}.png",
#         "back_shiny_female": f"{BASE_URL}/back/shiny/female/{p_id}.png",
#         "other": {
#             "official-artwork": {
#                 "front_default": f"{BASE_URL}/other/official-artwork/{p_id}.png",
#                 "front_shiny": f"{BASE_URL}/other/official-artwork/shiny/{p_id}.png"
#             },
#             "home": {
#                 "front_default": f"{BASE_URL}/other/home/{p_id}.png",
#                 "front_shiny": f"{BASE_URL}/other/home/shiny/{p_id}.png"
#             }
#         }
#     })

#     if p_id in existing_sprites:
#         s_obj = existing_sprites[p_id]
#         s_obj.sprites = sprite_json
#         sprites_to_update.append(s_obj)
#     else:
#         sprites_to_create.append(PokemonSprites(pokemon_id=p_id, sprites=sprite_json))

# if sprites_to_create:
#     PokemonSprites.objects.bulk_create(sprites_to_create)
# if sprites_to_update:
#     PokemonSprites.objects.bulk_update(sprites_to_update, ['sprites'])

# print(f"Processed sprite URLs for {len(pokemons)} Pokémon.")
# EOF

# ---------------------------------------------------------------------------
# 6. Remove unused tables to reduce file size
# ---------------------------------------------------------------------------

KEEP_LANGUAGES="(1, 2, 9)"  # 1=ja-Hrkt, 2=ja, 9=en

log "Trimming database to languages $KEEP_LANGUAGES..."

if ! command -v sqlite3 >/dev/null 2>&1; then
  fail "sqlite3 CLI is required for trimming but was not found."
fi

TABLES=$(sqlite3 "$DJANGO_SQLITE_FILE" "
  SELECT m.name FROM sqlite_master m
  JOIN pragma_table_info(m.name) p
  WHERE m.type = 'table' AND p.name = 'language_id';
")

for TABLE in $TABLES; do
  log "  - trimming $TABLE"
  sqlite3 "$DJANGO_SQLITE_FILE" "DELETE FROM $TABLE WHERE language_id NOT IN $KEEP_LANGUAGES;"
done

log "Trimming Pokémon Moves table to latest version group..."
sqlite3 "$DJANGO_SQLITE_FILE" "DELETE FROM pokemon_v2_pokemonmove
WHERE version_group_id != (SELECT MAX(id) FROM pokemon_v2_versiongroup);"

log "Dropping unused encounter data..."
sqlite3 "$DJANGO_SQLITE_FILE" "DROP TABLE IF EXISTS pokemon_v2_encounter;"
sqlite3 "$DJANGO_SQLITE_FILE" "DROP TABLE IF EXISTS pokemon_v2_encounterconditionvaluemap;"
sqlite3 "$DJANGO_SQLITE_FILE" "DROP TABLE IF EXISTS pokemon_v2_pokemongameindex;"

log "Dropping unused Pokémon Sprites table..."
sqlite3 "$DJANGO_SQLITE_FILE" "DROP TABLE IF EXISTS pokemon_v2_pokemonsprites;"
sqlite3 "$DJANGO_SQLITE_FILE" "VACUUM;"

log "Trimming flavor text to latest version per species/language..."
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

log "Dropping unused tables..."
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

# ---------------------------------------------------------------------------
# 7. Database Optimization & Copy to src-tauri/sources/
# ---------------------------------------------------------------------------

if [ ! -f "$DJANGO_SQLITE_FILE" ]; then
  fail "Database build failed: $DJANGO_SQLITE_FILE was not created."
fi

log "Optimizing SQLite storage footprint (VACUUM)..."
if command -v sqlite3 >/dev/null 2>&1; then
  sqlite3 "$DJANGO_SQLITE_FILE" "VACUUM;"
fi

log "Copying database to $DEST_PATH"
cp "$DJANGO_SQLITE_FILE" "$DEST_PATH"

# ---------------------------------------------------------------------------
# 8. Cleanup & Verification
# ---------------------------------------------------------------------------

cd "$ROOT_DIR"
log "Cleaning up temporary build folder: $REPO_DIR"
rm -rf "$REPO_DIR"

if [ ! -f "$DEST_PATH" ]; then
  fail "Target file $DEST_PATH missing after build."
fi

SIZE=$(du -h "$DEST_PATH" | cut -f1)
log "Build complete! File generated at $DEST_PATH ($SIZE)"