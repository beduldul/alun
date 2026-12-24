//! Sesi login disimpan di Keychain (macOS) atau Credential Manager (Windows), tidak pernah di file biasa.

use serde::{Deserialize, Serialize};
use std::sync::Mutex;

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Saved {
    pub refresh: String,
    pub client_id: String,
    pub scope: String,
}

pub enum Store {
    System,
    /// Untuk uji
    #[cfg_attr(not(debug_assertions), allow(dead_code))]
    Memory(Mutex<Option<Saved>>),
}

fn entry() -> Result<keyring::Entry, String> {
    keyring::Entry::new("id.beduldul.alun", "spotify").map_err(|e| e.to_string())
}

impl Store {
    pub fn load(&self) -> Option<Saved> {
        match self {
            Store::System => serde_json::from_str(&entry().ok()?.get_password().ok()?).ok(),
            Store::Memory(m) => m.lock().unwrap().clone(),
        }
    }
    pub fn save(&self, saved: &Saved) -> Result<(), String> {
        match self {
            Store::System => {
                let text = serde_json::to_string(saved).map_err(|e| e.to_string())?;
                entry()?.set_password(&text).map_err(|e| e.to_string())
            }
            Store::Memory(m) => {
                *m.lock().unwrap() = Some(saved.clone());
                Ok(())
            }
        }
    }
    pub fn clear(&self) {
        match self {
            Store::System => {
                let _ = entry().map(|e| e.delete_credential());
            }
            Store::Memory(m) => *m.lock().unwrap() = None,
        }
    }
}
