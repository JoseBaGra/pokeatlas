use async_graphql::Json;
use async_graphql::{Context, EmptyMutation, EmptySubscription, Object, Schema};
use rusqlite::Connection;
use std::sync::{Mutex, MutexGuard};

pub struct Db(pub Mutex<Connection>);

fn db_error(error: rusqlite::Error) -> async_graphql::Error {
    async_graphql::Error::new(error.to_string())
}

fn db_lock(db: &Db) -> async_graphql::Result<MutexGuard<'_, Connection>> {
    db.0.lock()
        .map_err(|error| async_graphql::Error::new(error.to_string()))
}

fn sql_literal(v: &serde_json::Value) -> String {
    match v {
        serde_json::Value::String(s) => format!("'{}'", s.replace('\'', "''")),
        serde_json::Value::Number(n) => n.to_string(),
        serde_json::Value::Bool(b) => {
            if *b {
                "1".into()
            } else {
                "0".into()
            }
        }
        _ => "NULL".into(),
    }
}

fn scalar_condition(column: &str, val: &serde_json::Value) -> String {
    if let serde_json::Value::Object(ops) = val {
        let parts: Vec<String> = ops
            .iter()
            .filter_map(|(op, v)| match op.as_str() {
                "_eq" => Some(format!("{} = {}", column, sql_literal(v))),
                "_neq" => Some(format!("{} != {}", column, sql_literal(v))),
                "_like" => Some(format!("{} LIKE {}", column, sql_literal(v))),
                "_nlike" => Some(format!("{} NOT LIKE {}", column, sql_literal(v))),
                "_in" => v.as_array().map(|arr| {
                    format!(
                        "{} IN ({})",
                        column,
                        arr.iter().map(sql_literal).collect::<Vec<_>>().join(",")
                    )
                }),
                "_nin" => v.as_array().map(|arr| {
                    format!(
                        "{} NOT IN ({})",
                        column,
                        arr.iter().map(sql_literal).collect::<Vec<_>>().join(",")
                    )
                }),
                _ => None,
            })
            .collect();
        parts.join(" AND ")
    } else {
        "1=1".to_string()
    }
}

// Handles the specific `where` shapes used by this app's queries:
// _and / _or, id/name/language_id/pokemon_species_id scalar filters,
// and a `pokemontypes: { type_id: { _eq } }` relation filter.
fn where_to_sql(where_clause: &serde_json::Value, table_alias: &str) -> String {
    let serde_json::Value::Object(map) = where_clause else {
        return "1=1".to_string();
    };
    let mut clauses = vec![];
    for (key, val) in map {
        match key.as_str() {
            "_and" => {
                if let Some(arr) = val.as_array() {
                    let sub: Vec<String> =
                        arr.iter().map(|v| where_to_sql(v, table_alias)).collect();
                    clauses.push(format!("({})", sub.join(" AND ")));
                }
            }
            "_or" => {
                if let Some(arr) = val.as_array() {
                    let sub: Vec<String> =
                        arr.iter().map(|v| where_to_sql(v, table_alias)).collect();
                    clauses.push(format!("({})", sub.join(" OR ")));
                }
            }
            "id" => clauses.push(scalar_condition(&format!("{}.id", table_alias), val)),
            "name" => clauses.push(scalar_condition(&format!("{}.name", table_alias), val)),
            "language_id" => clauses.push(scalar_condition(
                &format!("{}.language_id", table_alias),
                val,
            )),
            "pokemon_species_id" => clauses.push(scalar_condition(
                &format!("{}.pokemon_species_id", table_alias),
                val,
            )),
            "pokemontypes" => {
                if let Some(type_id_cond) = val.get("type_id") {
                    let cond = scalar_condition("pt.type_id", type_id_cond);
                    clauses.push(format!(
                    "EXISTS (SELECT 1 FROM pokemon_v2_pokemontype pt WHERE pt.pokemon_id = {}.id AND {})",
                    table_alias, cond
                ));
                }
            }
            _ => {}
        }
    }
    if clauses.is_empty() {
        "1=1".to_string()
    } else {
        clauses.join(" AND ")
    }
}

/// Builds an `ORDER BY` fragment from a Hasura-style `order_by` argument,
/// restricted to a whitelist of allowed columns to avoid SQL injection
/// via arbitrary field names. Falls back to `default ASC` otherwise.
fn order_by_sql(
    order_by: &Option<async_graphql::Json<serde_json::Value>>,
    allowed_columns: &[&str],
    default: &str,
) -> String {
    let Some(value) = order_by.as_ref().map(|async_graphql::Json(value)| value) else {
        return format!("{default} ASC");
    };
    let Some((field, direction)) = value.as_object().and_then(|object| object.iter().next()) else {
        return format!("{default} ASC");
    };
    let field_name: &str = field.as_str();
    if !allowed_columns.contains(&field_name) {
        return format!("{default} ASC");
    }

    let direction = match direction.as_str() {
        Some("desc") => "DESC",
        _ => "ASC",
    };
    let order_by: String = format!("{field} {direction}");
    order_by
}

fn limit_sql(limit: Option<i64>) -> String {
    limit
        .map(|value| format!("LIMIT {}", value.max(0)))
        .unwrap_or_default()
}

// generic { name } wrapper — covers type{name}, stat{name}, item{name}, move{name}, evolutiontrigger{name}
pub struct Named(pub String);
#[Object(rename_fields = "snake_case")]
impl Named {
    async fn name(&self) -> &str {
        &self.0
    }
}

fn lookup_name(conn: &Connection, table: &str, id: i64) -> rusqlite::Result<Option<Named>> {
    let sql = format!("SELECT name FROM {} WHERE id = ?1", table);
    match conn.query_row(&sql, [id], |r| Ok(Named(r.get(0)?))) {
        Ok(name) => Ok(Some(name)),
        Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
        Err(error) => Err(error),
    }
}

// ---------- Pokemon ----------

pub struct Pokemon {
    pub id: i64,
    pub is_default: bool,
    pub name: String,
    pub pokemon_species_id: i64,
    pub height: i64,
    pub weight: i64,
}

#[Object(rename_fields = "snake_case")]
impl Pokemon {
    async fn id(&self) -> i64 {
        self.id
    }
    async fn is_default(&self) -> bool {
        self.is_default
    }
    async fn name(&self) -> &str {
        &self.name
    }
    async fn pokemon_species_id(&self) -> i64 {
        self.pokemon_species_id
    }
    async fn height(&self) -> i64 {
        self.height
    }
    async fn weight(&self) -> i64 {
        self.weight
    }

    #[graphql(name = "pokemontypes")]
    async fn pokemon_types(&self, ctx: &Context<'_>) -> async_graphql::Result<Vec<PokemonType>> {
        let conn = db_lock(ctx.data::<Db>()?)?;
        let mut stmt = conn
            .prepare(
                "SELECT pt.type_id, t.name FROM pokemon_v2_pokemontype pt
             JOIN pokemon_v2_type t ON t.id = pt.type_id WHERE pt.pokemon_id = ?1",
            )
            .map_err(db_error)?;
        let rows = stmt
            .query_map([self.id], |r| {
                Ok(PokemonType {
                    type_id: r.get(0)?,
                    type_name: r.get(1)?,
                })
            })
            .map_err(db_error)?;
        rows.collect::<rusqlite::Result<Vec<_>>>().map_err(db_error)
    }

    #[graphql(name = "pokemonsprites")]
    async fn pokemon_sprites(
        &self,
        _ctx: &Context<'_>,
    ) -> async_graphql::Result<Vec<PokemonSprite>> {
        let base = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon";
        let id = self.id;
        let sprites_json: serde_json::Value = serde_json::json!({
            "front_default": format!("{base}/{id}.png"),
            "front_shiny": format!("{base}/shiny/{id}.png"),
            "back_default": format!("{base}/back/{id}.png"),
            "back_shiny": format!("{base}/back/shiny/{id}.png"),
            "front_female": format!("{base}/female/{id}.png"),
            "front_shiny_female": format!("{base}/shiny/female/{id}.png"),
            "back_female": format!("{base}/back/female/{id}.png"),
            "back_shiny_female": format!("{base}/back/shiny/female/{id}.png"),
            "other": {
                "official-artwork": {
                    "front_default": format!("{base}/other/official-artwork/{id}.png"),
                    "front_shiny": format!("{base}/other/official-artwork/shiny/{id}.png"),
                },
                "home": {
                    "front_default": format!("{base}/other/home/{id}.png"),
                    "front_shiny": format!("{base}/other/home/shiny/{id}.png"),
                }
            }
        });

        Ok(vec![PokemonSprite {
            id: self.id,
            pokemon_id: self.id,
            sprites: sprites_json,
        }])
    }

    #[graphql(name = "pokemonstats")]
    async fn pokemon_stats(
        &self,
        ctx: &Context<'_>,
    ) -> async_graphql::Result<Vec<PokemonStatField>> {
        let conn = db_lock(ctx.data::<Db>()?)?;
        let mut stmt = conn
            .prepare(
                "SELECT ps.base_stat, s.name FROM pokemon_v2_pokemonstat ps
             JOIN pokemon_v2_stat s ON s.id = ps.stat_id WHERE ps.pokemon_id = ?1",
            )
            .map_err(db_error)?;
        let rows = stmt
            .query_map([self.id], |r| {
                Ok(PokemonStatField {
                    base_stat: r.get(0)?,
                    stat_name: r.get(1)?,
                })
            })
            .map_err(db_error)?;
        rows.collect::<rusqlite::Result<Vec<_>>>().map_err(db_error)
    }

    #[graphql(name = "pokemonabilities")]
    async fn pokemon_abilities(
        &self,
        ctx: &Context<'_>,
    ) -> async_graphql::Result<Vec<PokemonAbility>> {
        let conn = db_lock(ctx.data::<Db>()?)?;
        let mut stmt = conn
            .prepare(
                "SELECT pa.is_hidden, a.id, a.name FROM pokemon_v2_pokemonability pa
             JOIN pokemon_v2_ability a ON a.id = pa.ability_id WHERE pa.pokemon_id = ?1",
            )
            .map_err(db_error)?;
        let rows = stmt
            .query_map([self.id], |r| {
                Ok(PokemonAbility {
                    is_hidden: r.get(0)?,
                    ability_id: r.get(1)?,
                    ability_name: r.get(2)?,
                })
            })
            .map_err(db_error)?;
        rows.collect::<rusqlite::Result<Vec<_>>>().map_err(db_error)
    }

    #[graphql(name = "pokemonspecy")]
    async fn pokemon_species(
        &self,
        ctx: &Context<'_>,
    ) -> async_graphql::Result<Option<PokemonSpecy>> {
        let conn = db_lock(ctx.data::<Db>()?)?;
        match conn.query_row(
            "SELECT id, evolution_chain_id, gender_rate FROM pokemon_v2_pokemonspecies WHERE id = ?1",
            [self.pokemon_species_id],
            |r| {
                Ok(PokemonSpecy {
                    id: r.get(0)?,
                    evolution_chain_id: r.get(1)?,
                    gender_rate: r.get(2)?,
                })
            },
        ) {
            Ok(species) => Ok(Some(species)),
            Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
            Err(error) => Err(db_error(error)),
        }
    }

    #[graphql(name = "pokemonforms")]
    async fn pokemon_forms(
        &self,
        ctx: &Context<'_>,
    ) -> async_graphql::Result<Vec<PokemonFormSummary>> {
        let conn = db_lock(ctx.data::<Db>()?)?;
        let mut stmt = conn
            .prepare("SELECT id, pokemon_id FROM pokemon_v2_pokemonform WHERE pokemon_id = ?1")
            .map_err(db_error)?;
        let rows = stmt
            .query_map([self.id], |r| {
                Ok(PokemonFormSummary {
                    id: r.get(0)?,
                    pokemon_id: r.get(1)?,
                })
            })
            .map_err(db_error)?;
        rows.collect::<rusqlite::Result<Vec<_>>>().map_err(db_error)
    }
}

pub struct PokemonType {
    pub type_id: i64,
    pub type_name: String,
}
#[Object(rename_fields = "snake_case")]
impl PokemonType {
    async fn type_id(&self) -> i64 {
        self.type_id
    }
    #[graphql(name = "type")]
    async fn type_(&self) -> Named {
        Named(self.type_name.clone())
    }
}

pub struct PokemonSprite {
    pub id: i64,
    pub pokemon_id: i64,
    pub sprites: serde_json::Value,
}

#[Object(rename_fields = "snake_case")]
impl PokemonSprite {
    async fn id(&self) -> i64 {
        self.id
    }
    async fn pokemon_id(&self) -> i64 {
        self.pokemon_id
    }
    async fn sprites(&self) -> async_graphql::Json<serde_json::Value> {
        async_graphql::Json(self.sprites.clone())
    }
}

pub struct PokemonStatField {
    pub base_stat: i64,
    pub stat_name: String,
}
#[Object(rename_fields = "snake_case")]
impl PokemonStatField {
    async fn base_stat(&self) -> i64 {
        self.base_stat
    }
    async fn stat(&self) -> Named {
        Named(self.stat_name.clone())
    }
}

pub struct PokemonAbility {
    pub is_hidden: bool,
    pub ability_id: i64,
    pub ability_name: String,
}
#[Object(rename_fields = "snake_case")]
impl PokemonAbility {
    async fn is_hidden(&self) -> bool {
        self.is_hidden
    }
    async fn ability(&self) -> Ability {
        Ability {
            id: self.ability_id,
            name: self.ability_name.clone(),
        }
    }
}

pub struct Ability {
    pub id: i64,
    pub name: String,
}
#[Object(rename_fields = "snake_case")]
impl Ability {
    async fn name(&self) -> &str {
        &self.name
    }
    #[graphql(name = "abilityeffecttexts")]
    async fn ability_effect_texts(
        &self,
        ctx: &Context<'_>,
        r#where: Option<async_graphql::Json<serde_json::Value>>,
    ) -> async_graphql::Result<Vec<AbilityEffectText>> {
        let conn = db_lock(ctx.data::<Db>()?)?;
        let where_json = r#where.map(|Json(v)| v).unwrap_or(serde_json::json!({}));
        let condition = where_to_sql(&where_json, "pokemon_v2_abilityeffecttext");
        let sql = format!(
            "SELECT short_effect FROM pokemon_v2_abilityeffecttext WHERE ability_id = ?1 AND {}",
            condition
        );
        let mut stmt = conn.prepare(&sql).map_err(db_error)?;
        let rows = stmt
            .query_map([self.id], |r| {
                Ok(AbilityEffectText {
                    short_effect: r.get(0)?,
                })
            })
            .map_err(db_error)?;
        rows.collect::<rusqlite::Result<Vec<_>>>().map_err(db_error)
    }
}

pub struct AbilityEffectText {
    pub short_effect: String,
}
#[Object(rename_fields = "snake_case")]
impl AbilityEffectText {
    async fn short_effect(&self) -> &str {
        &self.short_effect
    }
}

// ---------- Species / evolution chain ----------

pub struct PokemonSpecy {
    pub id: i64,
    pub evolution_chain_id: Option<i64>,
    pub gender_rate: i64,
}
#[Object(rename_fields = "snake_case")]
impl PokemonSpecy {
    #[graphql(name = "pokemonspeciesnames")]
    async fn pokemon_species_names(
        &self,
        ctx: &Context<'_>,
        r#where: Option<async_graphql::Json<serde_json::Value>>,
    ) -> async_graphql::Result<Vec<SpeciesName>> {
        let conn = db_lock(ctx.data::<Db>()?)?;
        let where_json = r#where.map(|Json(v)| v).unwrap_or(serde_json::json!({}));
        let condition = where_to_sql(&where_json, "pokemon_v2_pokemonspeciesname");
        let sql = format!(
            "SELECT name, genus FROM pokemon_v2_pokemonspeciesname WHERE pokemon_species_id = ?1 AND {}",
            condition
        );
        let mut stmt = conn.prepare(&sql).map_err(db_error)?;
        let rows = stmt
            .query_map([self.id], |r| {
                Ok(SpeciesName {
                    name: r.get(0)?,
                    genus: r.get(1)?,
                })
            })
            .map_err(db_error)?;
        rows.collect::<rusqlite::Result<Vec<_>>>().map_err(db_error)
    }
    async fn gender_rate(&self) -> i64 {
        self.gender_rate
    }
    async fn evolution_chain_id(&self) -> Option<i64> {
        self.evolution_chain_id
    }
    #[graphql(name = "evolutionchain")]
    async fn evolution_chain(&self) -> Option<EvolutionChain> {
        self.evolution_chain_id.map(|id| EvolutionChain { id })
    }
}

pub struct SpeciesName {
    pub name: String,
    pub genus: String,
}
#[Object(rename_fields = "snake_case")]
impl SpeciesName {
    async fn name(&self) -> &str {
        &self.name
    }
    async fn genus(&self) -> &str {
        &self.genus
    }
}

pub struct EvolutionChain {
    pub id: i64,
}
#[Object(rename_fields = "snake_case")]
impl EvolutionChain {
    #[graphql(name = "pokemonspecies")]
    async fn pokemon_species(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "order_by")] order_by: Option<async_graphql::Json<serde_json::Value>>,
    ) -> async_graphql::Result<Vec<SpeciesNode>> {
        let conn = db_lock(ctx.data::<Db>()?)?;
        let direction = order_by
            .and_then(|Json(v)| {
                v.get("order")
                    .and_then(|o| o.as_str())
                    .map(|s| s.to_string())
            })
            .unwrap_or_else(|| "asc".to_string());
        let direction_sql = if direction.eq_ignore_ascii_case("desc") {
            "DESC"
        } else {
            "ASC"
        };

        let sql = format!(
            "SELECT id, name, evolves_from_species_id FROM pokemon_v2_pokemonspecies
         WHERE evolution_chain_id = ?1 ORDER BY \"order\" {}",
            direction_sql
        );

        let mut stmt = conn.prepare(&sql).map_err(db_error)?;
        let rows = stmt
            .query_map([self.id], |r| {
                Ok(SpeciesNode {
                    id: r.get(0)?,
                    name: r.get(1)?,
                    evolves_from_species_id: r.get(2)?,
                })
            })
            .map_err(db_error)?;
        rows.collect::<rusqlite::Result<Vec<_>>>().map_err(db_error)
    }
}

pub struct SpeciesNode {
    pub id: i64,
    pub name: String,
    pub evolves_from_species_id: Option<i64>,
}
#[Object(rename_fields = "snake_case")]
impl SpeciesNode {
    async fn id(&self) -> i64 {
        self.id
    }
    async fn name(&self) -> &str {
        &self.name
    }
    async fn evolves_from_species_id(&self) -> Option<i64> {
        self.evolves_from_species_id
    }

    async fn pokemons(
        &self,
        ctx: &Context<'_>,
        r#where: Option<async_graphql::Json<serde_json::Value>>,
    ) -> async_graphql::Result<Vec<SpeciesPokemon>> {
        let conn = db_lock(ctx.data::<Db>()?)?;
        let where_json = r#where.map(|Json(v)| v).unwrap_or(serde_json::json!({}));
        let extra = where_to_sql(&where_json, "pokemon_v2_pokemon");
        let sql = format!(
            "SELECT id FROM pokemon_v2_pokemon WHERE pokemon_species_id = ?1 AND {}",
            extra
        );
        let mut stmt = conn.prepare(&sql).map_err(db_error)?;
        let rows = stmt
            .query_map([self.id], |r| {
                Ok(SpeciesPokemon {
                    pokemon_id: r.get(0)?,
                })
            })
            .map_err(db_error)?;
        rows.collect::<rusqlite::Result<Vec<_>>>().map_err(db_error)
    }

    #[graphql(name = "pokemonevolutions")]
    async fn pokemon_evolutions(
        &self,
        ctx: &Context<'_>,
    ) -> async_graphql::Result<Vec<PokemonEvolution>> {
        let conn = db_lock(ctx.data::<Db>()?)?;
        let mut stmt = conn.prepare(
            "SELECT min_level, min_happiness, min_beauty, min_affection, time_of_day, gender_id,
                    evolution_item_id, location_id, known_move_id, evolution_trigger_id
             FROM pokemon_v2_pokemonevolution WHERE evolved_species_id = ?1"
        ).map_err(db_error)?;
        let rows = stmt
            .query_map([self.id], |r| {
                Ok(PokemonEvolution {
                    min_level: r.get(0)?,
                    min_happiness: r.get(1)?,
                    min_beauty: r.get(2)?,
                    min_affection: r.get(3)?,
                    time_of_day: r.get(4)?,
                    gender_id: r.get(5)?,
                    item_id: r.get(6)?,
                    location_id: r.get(7)?,
                    move_id: r.get(8)?,
                    trigger_id: r.get(9)?,
                })
            })
            .map_err(db_error)?;
        rows.collect::<rusqlite::Result<Vec<_>>>().map_err(db_error)
    }
}

pub struct SpeciesPokemon {
    pub pokemon_id: i64,
}
#[Object(rename_fields = "snake_case")]
impl SpeciesPokemon {
    #[graphql(name = "pokemonforms")]
    async fn pokemon_forms(&self, ctx: &Context<'_>) -> async_graphql::Result<Vec<PokemonForm>> {
        let conn = db_lock(ctx.data::<Db>()?)?;
        let mut stmt = conn
            .prepare(
                "SELECT id, name, form_name, is_mega, is_battle_only, is_default, pokemon_id
             FROM pokemon_v2_pokemonform WHERE pokemon_id = ?1",
            )
            .map_err(db_error)?;
        let rows = stmt
            .query_map([self.pokemon_id], |r| {
                Ok(PokemonForm {
                    id: r.get(0)?,
                    name: r.get(1)?,
                    form_name: r.get(2)?,
                    is_mega: r.get(3)?,
                    is_battle_only: r.get(4)?,
                    is_default: r.get(5)?,
                    pokemon_id: r.get(6)?,
                })
            })
            .map_err(db_error)?;
        rows.collect::<rusqlite::Result<Vec<_>>>().map_err(db_error)
    }
}

pub struct PokemonForm {
    pub id: i64,
    pub name: String,
    pub form_name: String,
    pub is_mega: bool,
    pub is_battle_only: bool,
    pub is_default: bool,
    pub pokemon_id: i64,
}
#[Object(rename_fields = "snake_case")]
impl PokemonForm {
    async fn id(&self) -> i64 {
        self.id
    }
    async fn name(&self) -> &str {
        &self.name
    }
    async fn form_name(&self) -> &str {
        &self.form_name
    }
    async fn is_mega(&self) -> bool {
        self.is_mega
    }
    async fn is_battle_only(&self) -> bool {
        self.is_battle_only
    }
    async fn is_default(&self) -> bool {
        self.is_default
    }
    async fn pokemon(&self, ctx: &Context<'_>) -> async_graphql::Result<Option<Pokemon>> {
        let conn = db_lock(ctx.data::<Db>()?)?;
        match conn.query_row(
        "SELECT id, is_default, name, pokemon_species_id, height, weight FROM pokemon_v2_pokemon WHERE id = ?1",
        [self.pokemon_id],
        |r| Ok(Pokemon {
            id: r.get(0)?, is_default: r.get(1)?, name: r.get(2)?,
            pokemon_species_id: r.get(3)?, height: r.get(4)?, weight: r.get(5)?,
        })
    ) {
            Ok(pokemon) => Ok(Some(pokemon)),
            Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
            Err(error) => Err(db_error(error)),
        }
    }
}

pub struct PokemonEvolution {
    pub min_level: Option<i64>,
    pub min_happiness: Option<i64>,
    pub min_beauty: Option<i64>,
    pub min_affection: Option<i64>,
    pub time_of_day: Option<String>,
    pub gender_id: Option<i64>,
    pub item_id: Option<i64>,
    pub location_id: Option<i64>,
    pub move_id: Option<i64>,
    pub trigger_id: Option<i64>,
}
#[Object(rename_fields = "snake_case")]
impl PokemonEvolution {
    async fn min_level(&self) -> Option<i64> {
        self.min_level
    }
    async fn min_happiness(&self) -> Option<i64> {
        self.min_happiness
    }
    async fn min_beauty(&self) -> Option<i64> {
        self.min_beauty
    }
    async fn min_affection(&self) -> Option<i64> {
        self.min_affection
    }
    async fn time_of_day(&self) -> Option<&str> {
        self.time_of_day.as_deref()
    }
    async fn gender_id(&self) -> Option<i64> {
        self.gender_id
    }
    async fn item(&self, ctx: &Context<'_>) -> async_graphql::Result<Option<Named>> {
        let conn = db_lock(ctx.data::<Db>()?)?;
        self.item_id
            .map(|id| lookup_name(&conn, "pokemon_v2_item", id))
            .transpose()
            .map(|name| name.flatten())
            .map_err(db_error)
    }
    async fn location(&self, ctx: &Context<'_>) -> async_graphql::Result<Option<Named>> {
        let conn = db_lock(ctx.data::<Db>()?)?;
        self.location_id
            .map(|id| lookup_name(&conn, "pokemon_v2_location", id))
            .transpose()
            .map(|name| name.flatten())
            .map_err(db_error)
    }
    #[graphql(name = "move")]
    async fn move_(&self, ctx: &Context<'_>) -> async_graphql::Result<Option<Named>> {
        let conn = db_lock(ctx.data::<Db>()?)?;
        self.move_id
            .map(|id| lookup_name(&conn, "pokemon_v2_move", id))
            .transpose()
            .map(|name| name.flatten())
            .map_err(db_error)
    }
    #[graphql(name = "evolutiontrigger")]
    async fn evolution_trigger(&self, ctx: &Context<'_>) -> async_graphql::Result<Option<Named>> {
        let conn = db_lock(ctx.data::<Db>()?)?;
        self.trigger_id
            .map(|id| lookup_name(&conn, "pokemon_v2_evolutiontrigger", id))
            .transpose()
            .map(|name| name.flatten())
            .map_err(db_error)
    }
}

// ---------- Pokemon forms (species-level summary + flavor text) ----------

pub struct PokemonFormSummary {
    pub id: i64,
    pub pokemon_id: i64,
}
#[Object(rename_fields = "snake_case")]
impl PokemonFormSummary {
    async fn id(&self) -> i64 {
        self.id
    }
    async fn pokemon_id(&self) -> i64 {
        self.pokemon_id
    }

    #[graphql(name = "pokemonformflavortexts")]
    async fn pokemon_form_flavor_texts(
        &self,
        ctx: &Context<'_>,
        r#where: Option<async_graphql::Json<serde_json::Value>>,
        limit: Option<i64>,
    ) -> async_graphql::Result<Vec<PokemonFormFlavorText>> {
        let conn = db_lock(ctx.data::<Db>()?)?;
        let where_json = r#where.map(|Json(v)| v).unwrap_or(serde_json::json!({}));
        let condition = where_to_sql(&where_json, "pokemon_v2_pokemonformflavortext");
        let limit_sql = limit_sql(limit);
        let sql = format!(
            "SELECT id, flavor_text FROM pokemon_v2_pokemonformflavortext
             WHERE pokemon_form_id = ?1 AND {condition} {limit_sql}"
        );
        let mut stmt = conn.prepare(&sql).map_err(db_error)?;
        let rows = stmt
            .query_map([self.id], |r| {
                Ok(PokemonFormFlavorText {
                    id: r.get(0)?,
                    flavor_text: r.get(1)?,
                })
            })
            .map_err(db_error)?;
        rows.collect::<rusqlite::Result<Vec<_>>>().map_err(db_error)
    }
}

pub struct PokemonFormFlavorText {
    pub id: i64,
    pub flavor_text: String,
}
#[Object(rename_fields = "snake_case")]
impl PokemonFormFlavorText {
    async fn id(&self) -> i64 {
        self.id
    }
    async fn flavor_text(&self) -> &str {
        &self.flavor_text
    }
}

// ---------- Species-level flavor text (top-level query) ----------

pub struct SpeciesFlavorText {
    pub flavor_text: String,
}
#[Object(rename_fields = "snake_case")]
impl SpeciesFlavorText {
    async fn flavor_text(&self) -> &str {
        &self.flavor_text
    }
}

// ---------- Type effectiveness ----------

pub struct TypeInfo {
    pub id: i64,
    pub name: String,
}
#[Object(rename_fields = "snake_case")]
impl TypeInfo {
    async fn id(&self) -> i64 {
        self.id
    }
    async fn name(&self) -> &str {
        &self.name
    }

    #[graphql(name = "TypeefficaciesByTargetTypeId")]
    async fn type_efficacies(&self, ctx: &Context<'_>) -> async_graphql::Result<Vec<TypeEfficacy>> {
        let conn = db_lock(ctx.data::<Db>()?)?;
        let mut stmt = conn
            .prepare(
                "SELECT te.damage_factor, te.damage_type_id, te.id, te.target_type_id, t.name
             FROM pokemon_v2_typeefficacy te JOIN pokemon_v2_type t ON t.id = te.damage_type_id
             WHERE te.target_type_id = ?1",
            )
            .map_err(db_error)?;
        let rows = stmt
            .query_map([self.id], |r| {
                Ok(TypeEfficacy {
                    damage_factor: r.get(0)?,
                    damage_type_id: r.get(1)?,
                    id: r.get(2)?,
                    target_type_id: r.get(3)?,
                    type_name: r.get(4)?,
                })
            })
            .map_err(db_error)?;
        rows.collect::<rusqlite::Result<Vec<_>>>().map_err(db_error)
    }
}

pub struct TypeEfficacy {
    pub damage_factor: i64,
    pub damage_type_id: i64,
    pub id: i64,
    pub target_type_id: i64,
    pub type_name: String,
}

#[Object(rename_fields = "snake_case")]
impl TypeEfficacy {
    async fn damage_factor(&self) -> i64 {
        self.damage_factor
    }
    async fn damage_type_id(&self) -> i64 {
        self.damage_type_id
    }
    async fn id(&self) -> i64 {
        self.id
    }
    async fn target_type_id(&self) -> i64 {
        self.target_type_id
    }
    #[graphql(name = "type")]
    async fn type_(&self) -> Named {
        Named(self.type_name.clone())
    }
}

// ---------- Query root ----------

pub struct QueryRoot;
#[Object(rename_fields = "snake_case")]
impl QueryRoot {
    async fn pokemon(
        &self,
        ctx: &Context<'_>,
        r#where: Option<Json<serde_json::Value>>,
    ) -> async_graphql::Result<Vec<Pokemon>> {
        let conn = db_lock(ctx.data::<Db>()?)?;
        let where_json = r#where.map(|Json(v)| v).unwrap_or(serde_json::json!({}));
        let condition = where_to_sql(&where_json, "pokemon_v2_pokemon");
        let sql = format!(
            "SELECT id, is_default, name, pokemon_species_id, height, weight FROM pokemon_v2_pokemon WHERE {}",
            condition
        );
        let mut stmt = conn.prepare(&sql).map_err(db_error)?;
        let rows = stmt
            .query_map([], |r| {
                Ok(Pokemon {
                    id: r.get(0)?,
                    is_default: r.get(1)?,
                    name: r.get(2)?,
                    pokemon_species_id: r.get(3)?,
                    height: r.get(4)?,
                    weight: r.get(5)?,
                })
            })
            .map_err(db_error)?;
        rows.collect::<rusqlite::Result<Vec<_>>>().map_err(db_error)
    }

    #[graphql(name = "type")]
    async fn type_(
        &self,
        ctx: &Context<'_>,
        r#where: Option<Json<serde_json::Value>>,
    ) -> async_graphql::Result<Vec<TypeInfo>> {
        let conn = db_lock(ctx.data::<Db>()?)?;
        let where_json = r#where.map(|Json(v)| v).unwrap_or(serde_json::json!({}));
        let condition = where_to_sql(&where_json, "pokemon_v2_type");
        let sql = format!("SELECT id, name FROM pokemon_v2_type WHERE {}", condition);
        let mut stmt = conn.prepare(&sql).map_err(db_error)?;
        let rows = stmt
            .query_map([], |r| {
                Ok(TypeInfo {
                    id: r.get(0)?,
                    name: r.get(1)?,
                })
            })
            .map_err(db_error)?;
        rows.collect::<rusqlite::Result<Vec<_>>>().map_err(db_error)
    }

    #[graphql(name = "pokemonspeciesflavortext")]
    async fn pokemon_species_flavor_text(
        &self,
        ctx: &Context<'_>,
        r#where: Option<Json<serde_json::Value>>,
        limit: Option<i64>,
        #[graphql(name = "order_by")] order_by: Option<Json<serde_json::Value>>,
    ) -> async_graphql::Result<Vec<SpeciesFlavorText>> {
        let conn = db_lock(ctx.data::<Db>()?)?;
        let where_json = r#where.map(|Json(v)| v).unwrap_or(serde_json::json!({}));
        let condition = where_to_sql(&where_json, "pokemon_v2_pokemonspeciesflavortext");
        let order_sql = order_by_sql(&order_by, &["version_id", "id"], "id");
        let limit_sql = limit_sql(limit);

        let sql = format!(
            "SELECT flavor_text FROM pokemon_v2_pokemonspeciesflavortext
             WHERE {condition} ORDER BY {order_sql} {limit_sql}"
        );
        let mut stmt = conn.prepare(&sql).map_err(db_error)?;
        let rows = stmt
            .query_map([], |r| {
                Ok(SpeciesFlavorText {
                    flavor_text: r.get(0)?,
                })
            })
            .map_err(db_error)?;
        rows.collect::<rusqlite::Result<Vec<_>>>().map_err(db_error)
    }
}

pub type AppSchema = Schema<QueryRoot, EmptyMutation, EmptySubscription>;

#[cfg(test)]
mod tests {
    use super::{limit_sql, order_by_sql, AppSchema, Db, QueryRoot};
    use async_graphql::{EmptyMutation, EmptySubscription, Json, Request, Schema};
    use rusqlite::Connection;
    use std::sync::Mutex;

    #[test]
    fn negative_limits_do_not_disable_the_limit() {
        assert_eq!(limit_sql(Some(-1)), "LIMIT 0");
        assert_eq!(limit_sql(Some(3)), "LIMIT 3");
        assert_eq!(limit_sql(None), "");
    }

    #[test]
    fn order_by_uses_only_allowed_columns_and_valid_directions() {
        let descending = Some(Json(serde_json::json!({"version_id": "desc"})));
        let ascending = Some(Json(serde_json::json!({"id": "asc"})));
        let unsupported_column = Some(Json(serde_json::json!({"name": "desc"})));
        let invalid_direction = Some(Json(serde_json::json!({"id": "sideways"})));

        assert_eq!(
            order_by_sql(&descending, &["version_id", "id"], "id"),
            "version_id DESC"
        );
        assert_eq!(
            order_by_sql(&ascending, &["version_id", "id"], "id"),
            "id ASC"
        );
        assert_eq!(
            order_by_sql(&unsupported_column, &["version_id", "id"], "id"),
            "id ASC"
        );
        assert_eq!(
            order_by_sql(&invalid_direction, &["version_id", "id"], "id"),
            "id ASC"
        );
        assert_eq!(order_by_sql(&None, &["version_id", "id"], "id"), "id ASC");
    }

    #[test]
    fn graphql_loads_pokemon_from_the_seed_database() {
        let db_path =
            std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("resources/pokeapi.sqlite3");
        let conn = Connection::open(db_path).expect("open seed database");
        let schema: AppSchema = Schema::build(QueryRoot, EmptyMutation, EmptySubscription)
            .data(Db(Mutex::new(conn)))
            .finish();

        let response = tauri::async_runtime::block_on(schema.execute(Request::new(
            "{
                pokemon(where: { id: { _eq: 1 } }) {
                    id
                    name
                    pokemontypes { type_id type { name } }
                    pokemonsprites { sprites }
                    pokemonstats { base_stat stat { name } }
                    pokemonabilities {
                        ability {
                            name
                            abilityeffecttexts(where: { language_id: { _eq: 9 } }) { short_effect }
                        }
                    }
                    pokemonspecy {
                        gender_rate
                        pokemonspeciesnames(where: { language_id: { _eq: 9 } }) { name genus }
                        evolutionchain { pokemonspecies(order_by: { order: asc }) { id } }
                    }
                    pokemonforms { id }
                }
                type(where: { id: { _eq: 1 } }) {
                    TypeefficaciesByTargetTypeId { type { name } }
                }
                pokemonspeciesflavortext(where: { pokemon_species_id: { _eq: 1 } }, limit: 1) {
                    flavor_text
                }
            }",
        )));

        assert!(response.errors.is_empty(), "{:?}", response.errors);
        let data = response.data.into_json().expect("serialize GraphQL data");
        assert_eq!(data["pokemon"][0]["id"], 1);
        assert_eq!(data["pokemon"][0]["pokemonspecy"]["gender_rate"], 1);
        assert_eq!(
            data["pokemon"][0]["pokemonspecy"]["pokemonspeciesnames"][0]["genus"],
            "Seed Pokémon"
        );
    }
}
