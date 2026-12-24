#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::process::ExitCode;

fn main() -> ExitCode {
    match black_lux::lancer() {
        Ok(()) => ExitCode::SUCCESS,
        Err(erreur) => {
            eprintln!("Black L.U.X. : {erreur}");
            ExitCode::FAILURE
        }
    }
}
