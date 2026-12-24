#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    let mut args = std::env::args().skip(1);
    if args.next().as_deref() == Some("--guard") {
        return args.next().and_then(|p| p.parse().ok()).map_or((), alun_lib::stand_guard);
    }
    alun_lib::run()
}
