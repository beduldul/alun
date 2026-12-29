use reqwest::{Client, ClientBuilder};
use std::{sync::Mutex, time::{Duration, Instant, SystemTime}};

struct Line {
    http: Client,
    wall: SystemTime,
    awake: Instant,
}

pub struct Net {
    plan: fn(ClientBuilder) -> ClientBuilder,
    line: Mutex<Line>,
}

impl Net {
    pub fn new(plan: fn(ClientBuilder) -> ClientBuilder) -> Self {
        Self { plan, line: Mutex::new(open(plan)) }
    }

    pub fn http(&self) -> Client {
        let mut line = self.line.lock().unwrap();
        if line.wall.elapsed().unwrap_or_default().saturating_sub(line.awake.elapsed()) > Duration::from_secs(20) {
            *line = open(self.plan);
        }
        line.http.clone()
    }

    pub fn renew(&self) {
        *self.line.lock().unwrap() = open(self.plan);
    }

    #[cfg(test)]
    pub fn doze(&self, seconds: u64) {
        self.line.lock().unwrap().wall -= Duration::from_secs(seconds);
    }
}

fn open(plan: fn(ClientBuilder) -> ClientBuilder) -> Line {
    Line { http: plan(Client::builder()).build().expect("HTTP client"), wall: SystemTime::now(), awake: Instant::now() }
}
