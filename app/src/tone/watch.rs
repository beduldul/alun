use std::time::Duration;

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Stage {
    #[default]
    Rest,
    Listen,
    Live,
}

#[derive(Clone, Copy, Debug, Default)]
pub struct Signs {
    pub wanted: bool,
    pub playing: bool,
    pub proven: bool,
    pub ready: bool,
    pub moved: bool,
    pub stuck: bool,
    pub heard: bool,
    pub silent: Duration,
    pub off: Duration,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Move {
    Stay,
    Start(Stage),
    Stop,
}

pub fn breather(starts: u32) -> Duration {
    Duration::from_secs(if starts < 4 { 0 } else { 1 << (starts - 3).min(5) })
}

const LINGER: Duration = Duration::from_secs(8);
const FADE: Duration = Duration::from_millis(250);
const DOUBT: Duration = Duration::from_millis(1200);
const WORRY: Duration = Duration::from_secs(3);
const PARTED: Duration = Duration::from_secs(20);

pub fn next(stage: Stage, s: Signs) -> Move {
    let first = if s.proven { Stage::Live } else { Stage::Listen };
    if stage == Stage::Live && s.ready && !s.wanted && !s.stuck && s.silent < FADE && s.off < PARTED {
        return Move::Stay;
    }
    if !s.wanted || !s.ready {
        return if stage == Stage::Rest { Move::Stay } else { Move::Stop };
    }
    match stage {
        Stage::Rest if s.playing => Move::Start(first),
        Stage::Rest => Move::Stay,
        _ if !s.playing => if s.silent > LINGER { Move::Stop } else { Move::Stay },
        _ if s.stuck => Move::Start(Stage::Listen),
        _ if s.moved => Move::Start(stage),
        Stage::Listen if s.heard => Move::Start(Stage::Live),
        Stage::Live if s.silent > if s.heard { WORRY } else { DOUBT } => Move::Start(Stage::Listen),
        _ => Move::Stay,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const FINE: Signs = Signs { wanted: true, playing: true, proven: true, ready: true, moved: false, stuck: false, heard: true, silent: Duration::ZERO, off: Duration::ZERO };
    const LONG: Duration = Duration::from_secs(4);

    #[test]
    fn the_first_song_is_never_muted_before_sound_arrives() {
        let new = Signs { proven: false, heard: false, ..FINE };
        assert_eq!(next(Stage::Rest, new), Move::Start(Stage::Listen));
        assert_eq!(next(Stage::Listen, Signs { silent: Duration::from_secs(600), ..new }), Move::Stay);
        assert_eq!(next(Stage::Listen, Signs { heard: true, ..new }), Move::Start(Stage::Live));
    }

    #[test]
    fn silence_hands_the_song_back() {
        assert_eq!(next(Stage::Live, Signs { silent: LONG, ..FINE }), Move::Start(Stage::Listen));
        assert_eq!(next(Stage::Live, Signs { silent: Duration::from_millis(1500), heard: false, ..FINE }), Move::Start(Stage::Listen));
        assert_eq!(next(Stage::Live, Signs { silent: Duration::from_millis(1500), ..FINE }), Move::Stay);
        assert_eq!(next(Stage::Live, Signs { stuck: true, ..FINE }), Move::Start(Stage::Listen));
    }

    #[test]
    fn follows_a_new_output_and_stops_when_asked() {
        assert_eq!(next(Stage::Live, Signs { moved: true, ..FINE }), Move::Start(Stage::Live));
        assert_eq!(next(Stage::Live, Signs { wanted: false, ..FINE }), Move::Stay);
        assert_eq!(next(Stage::Live, Signs { wanted: false, silent: LONG, ..FINE }), Move::Stop);
        assert_eq!(next(Stage::Live, Signs { wanted: false, off: Duration::from_secs(30), ..FINE }), Move::Stop);
        assert_eq!(next(Stage::Listen, Signs { wanted: false, ..FINE }), Move::Stop);
        assert_eq!(next(Stage::Live, Signs { ready: false, ..FINE }), Move::Stop);
        assert_eq!(next(Stage::Rest, Signs { wanted: false, ..FINE }), Move::Stay);
    }

    #[test]
    fn restless_outputs_are_given_more_and_more_time() {
        let waits: Vec<_> = [0, 1, 3, 4, 5, 6, 8, 90].into_iter().map(|n| breather(n).as_secs()).collect();
        assert_eq!(waits, [0, 0, 0, 2, 4, 8, 32, 32]);
    }

    #[test]
    fn a_pause_keeps_going_for_a_moment_then_rests() {
        assert_eq!(next(Stage::Live, Signs { playing: false, silent: LONG, ..FINE }), Move::Stay);
        assert_eq!(next(Stage::Live, Signs { playing: false, silent: Duration::from_secs(9), ..FINE }), Move::Stop);
        assert_eq!(next(Stage::Rest, Signs { playing: false, ..FINE }), Move::Stay);
    }
}
