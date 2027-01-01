use super::model::Stats;
use std::{
    mem::size_of,
    time::{Duration, Instant},
};
use windows::Win32::{
    Foundation::FILETIME,
    System::{Performance::*, ProcessStatus::*, Threading::*},
};

fn cpu() -> Option<f64> {
    unsafe {
        let [mut start, mut end, mut kernel, mut user] = [FILETIME::default(); 4];
        GetProcessTimes(
            GetCurrentProcess(),
            &mut start,
            &mut end,
            &mut kernel,
            &mut user,
        )
        .ok()?;
        let ticks = |v: FILETIME| ((v.dwHighDateTime as u64) << 32) + v.dwLowDateTime as u64;
        Some((ticks(kernel) + ticks(user)) as f64 / 1e7)
    }
}
fn memory() -> Option<usize> {
    unsafe {
        let mut m = PROCESS_MEMORY_COUNTERS::default();
        GetProcessMemoryInfo(
            GetCurrentProcess(),
            &mut m,
            size_of::<PROCESS_MEMORY_COUNTERS>() as u32,
        )
        .ok()?;
        Some(m.WorkingSetSize)
    }
}
fn age(timestamp: i64) -> Option<f64> {
    unsafe {
        let (mut counter, mut frequency) = (0, 0);
        QueryPerformanceFrequency(&mut frequency).ok()?;
        QueryPerformanceCounter(&mut counter).ok()?;
        let ms = counter as f64 * 1000. / frequency as f64 - timestamp as f64 / 1e4;
        (ms >= 0.).then_some(ms)
    }
}

pub struct Metrics {
    start: Instant,
    previous: Option<f64>,
    frames: u64,
    #[cfg(test)]
    last: Option<Instant>,
    #[cfg(test)]
    intervals: Vec<f64>,
    pub dropped: u64,
    work: Duration,
    latency: Option<f64>,
}
impl Metrics {
    pub fn new() -> Self {
        Self {
            start: Instant::now(),
            previous: cpu(),
            frames: 0,
            #[cfg(test)]
            last: None,
            #[cfg(test)]
            intervals: Vec::new(),
            dropped: 0,
            work: Duration::ZERO,
            latency: None,
        }
    }
    pub fn presented(&mut self, elapsed: Duration, timestamp: Option<i64>) {
        self.frames += 1;
        #[cfg(test)]
        if let Some(last) = self.last.replace(Instant::now()) {
            self.intervals.push(last.elapsed().as_secs_f64() * 1000.);
        }
        self.work += elapsed;
        self.latency = timestamp.and_then(age);
    }
    pub fn sample(&mut self) -> Option<Stats> {
        let seconds = self.start.elapsed().as_secs_f64();
        if seconds < 1. {
            return None;
        }
        #[cfg(test)]
        {
            println!("PACE {:?}", self.intervals);
            self.intervals.clear();
        }
        let now = cpu();
        let cpu_percent = now.zip(self.previous).and_then(|(a, b)| {
            Some(100. * (a - b) / seconds / std::thread::available_parallelism().ok()?.get() as f64)
        });
        let stats = Stats {
            fps: self.frames as f64 / seconds,
            dropped: self.dropped,
            processing_ms: self.work.as_secs_f64() * 1000. / self.frames.max(1) as f64,
            latency_ms: self.latency.take(),
            working_set_bytes: memory(),
            cpu_percent,
        };
        self.previous = now;
        self.frames = 0;
        self.work = Duration::ZERO;
        self.start = Instant::now();
        Some(stats)
    }
}
