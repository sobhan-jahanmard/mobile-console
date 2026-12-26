//! What stands on the billboards of the arenas (web/shared/ads.js asks before every match). There is no database yet: both lists are
//! files, built into the server, so a push publishes them. `fits` and `pick` stay when a database gives the lists.
//!
//!   GET /api/billboards                               which billboards there are: { "billboards": [{ id, model }] }
//!   GET /api/ads?billboard=banner&arena=temple&lang=fa  what one of them shows now: { "ad": { id, kind, src, poster } or null }
use std::collections::HashMap;
use std::time::{SystemTime, UNIX_EPOCH};

use axum::extract::Query;
use axum::response::IntoResponse;
use axum::Json;
use serde_json::{json, Value};

const BILLBOARDS: &str = include_str!("../billboards.json");
const ADS: &str = include_str!("../ads.json");

fn list(text: &str) -> Vec<Value> {
    serde_json::from_str(text).unwrap_or_default()
}

/// An ad may say where it runs: "billboard", "arena" and "lang" are lists. What it does not say does not matter
fn fits(ad: &Value, place: &HashMap<String, String>) -> bool {
    ["billboard", "arena", "lang"].iter().all(|key| match (ad[*key].as_array(), place.get(*key)) {
        (Some(wanted), Some(here)) => wanted.iter().any(|w| w == here.as_str()),
        _ => true,
    })
}

/// One of those that fit; they take turns by chance
fn pick(ads: Vec<Value>, place: &HashMap<String, String>, chance: usize) -> Value {
    let mut fitting: Vec<Value> = ads.into_iter().filter(|ad| fits(ad, place)).collect();
    if fitting.is_empty() {
        return Value::Null;
    }
    fitting.swap_remove(chance % fitting.len())
}

pub async fn billboards() -> impl IntoResponse {
    (crate::OPEN, Json(json!({ "billboards": list(BILLBOARDS) })))
}

pub async fn ads(Query(place): Query<HashMap<String, String>>) -> impl IntoResponse {
    let chance = SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |t| t.subsec_micros() as usize);
    (crate::OPEN, Json(json!({ "ad": pick(list(ADS), &place, chance) })))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn place(lang: &str) -> HashMap<String, String> {
        HashMap::from([("billboard".into(), "banner".into()), ("arena".into(), "temple".into()), ("lang".into(), lang.into())])
    }

    #[test]
    fn every_billboard_and_ad_is_complete() {
        assert!(list(BILLBOARDS).iter().all(|b| b["id"].is_string() && b["model"].is_string()) && !list(BILLBOARDS).is_empty());
        assert!(list(ADS).iter().all(|a| a["id"].is_string() && a["src"].is_string() && ["image", "video"].iter().any(|k| a["kind"] == *k)));
    }

    #[test]
    fn an_ad_runs_only_where_it_wants_to() {
        assert_eq!(pick(list(ADS), &place("fa"), 7)["id"], "consolak-fa");
        assert_eq!(pick(list(ADS), &place("en"), 7)["id"], "consolak-en");
        let ads = vec![json!({ "id": "a", "arena": ["alamut"] }), json!({ "id": "b" }), json!({ "id": "c", "billboard": ["banner"] })];
        assert_eq!(pick(ads.clone(), &place("fa"), 0)["id"], "b");
        assert_eq!(pick(ads, &place("fa"), 1)["id"], "c");
        assert!(pick(vec![json!({ "id": "a", "lang": ["en"] })], &place("fa"), 3).is_null());
    }
}
