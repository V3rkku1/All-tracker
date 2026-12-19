// Game launcher for the Live page and Ctrl+K.
use crate::replays::{opener, spawn};
use serde_json::Value;
use std::{fs, path::PathBuf, process::Command};

/// Launches a game through Steam or the Riot Client.
pub fn launch(game: &str) -> Result<(), &'static str> {
    match game.trim_matches('"') {
        "cs2" => spawn(opener("steam://rungameid/730")),
        "deadlock" => spawn(opener("steam://rungameid/1422450")),
        "valorant" => {
            // RiotClientInstalls.json: {"rc_default": "C:/Riot Games/Riot Client/RiotClientServices.exe", ...}
            let installs = std::env::var_os("ProgramData").map(|p| PathBuf::from(p).join(r"Riot Games\RiotClientInstalls.json")).ok_or("Riot Client not found")?;
            let v: Value = serde_json::from_str(&fs::read_to_string(installs).map_err(|_| "Riot Client not found")?).map_err(|_| "Riot Client not found")?;
            let exe = v["rc_default"].as_str().or(v["rc_live"].as_str()).ok_or("Riot Client not found")?;
            let mut c = Command::new(exe);
            c.args(["--launch-product=valorant", "--launch-patchline=live"]);
            spawn(c)
        }
        _ => Err("unknown game"),
    }
}
