use super::*;
use std::time::{Duration, Instant};
use windows::{
    core::w,
    Win32::{Foundation::*, Graphics::Gdi::*, UI::WindowsAndMessaging::*},
};

#[test]
#[ignore = "Physical three-display test. Captures the left monitor locally for 10 minutes."]
fn physical_soak() {
    assert_eq!(
        std::env::var("MIRROR_PHYSICAL_TEST").as_deref(),
        Ok("left-to-right")
    );
    let _desktop = desktop::Desktop::enter().unwrap();
    let screens = desktop::screens().unwrap();
    let left = &screens.iter().find(|s| s.info.x < 0).unwrap().info;
    let primary = &screens.iter().find(|s| s.info.primary).unwrap().info;
    let right = &screens.iter().find(|s| s.info.x > 0).unwrap().info;
    println!("PID {}", std::process::id());
    for m in [left, primary, right] {
        println!(
            "DISPLAY {} {} {} {} {:?}",
            m.x, m.y, m.width, m.height, m.hz
        );
    }
    let mut idle = metrics::Metrics::new();
    thread::sleep(Duration::from_secs(3));
    println!("IDLE {}", serde_json::to_string(&idle.sample()).unwrap());
    let pattern = unsafe {
        let win = desktop::Window(
            CreateWindowExW(
                WS_EX_TOOLWINDOW | WS_EX_TOPMOST | WS_EX_NOACTIVATE,
                w!("STATIC"),
                w!("Map Mirror RC1"),
                WS_POPUP,
                left.x + 10,
                left.y + 10,
                360,
                360,
                None,
                None,
                None,
                None,
            )
            .unwrap(),
        );
        let _ = ShowWindow(win.0, SW_SHOWNOACTIVATE);
        win
    };
    use windows::{core::Interface, Win32::Graphics::Dxgi::*};
    let probe = std::env::var_os("MIRROR_PROBE").is_some();
    let adapter: IDXGIAdapter3 = unsafe {
        CreateDXGIFactory1::<IDXGIFactory1>()
            .unwrap()
            .EnumAdapters1(0)
            .unwrap()
            .cast()
            .unwrap()
    };
    let measure = |phase: &str| {
        let mut info = DXGI_QUERY_VIDEO_MEMORY_INFO::default();
        unsafe {
            adapter
                .QueryVideoMemoryInfo(0, DXGI_MEMORY_SEGMENT_GROUP_LOCAL, &mut info)
                .unwrap();
        }
        println!("VRAM {phase} {}", info.CurrentUsage);
    };
    measure("before");
    for (index, fps) in std::iter::repeat_n(60, 20)
        .chain([30, 60, 90, 120, 144, 0])
        .enumerate()
    {
        if probe && index >= 20 {
            break;
        }
        let dest = if index < 20 && index % 2 == 0 {
            primary
        } else {
            right
        };
        let seconds = if index < 20 { 1 } else { 102 };
        println!("BEGIN {index} {fps} {seconds}");
        let p = Profile {
            name: "Test".into(),
            game: "custom".into(),
            source: left.id.clone(),
            target: dest.id.clone(),
            crop: Rect {
                x: 20. / left.width as f64,
                y: 20. / left.height as f64,
                width: 320. / left.width as f64,
                height: 320. / left.height as f64,
            },
            square: true,
            mode: "windowed".into(),
            placement: "topCenter".into(),
            x: 0,
            y: 0,
            width: 384,
            height: 384,
            scale: 1.,
            background: "#000000".into(),
            keep_aspect: true,
            hide_ui: true,
            fps,
        };
        let cancel = Arc::new(AtomicBool::new(false));
        let status = Arc::new(Mutex::new(Status::default()));
        let session = Session {
            app: None,
            status: status.clone(),
            cancel: cancel.clone(),
            profile: Some(p),
        };
        let handle = thread::spawn(move || {
            let _desktop = desktop::Desktop::enter().unwrap();
            gpu::run(&session)
        });
        let start = Instant::now();
        while start.elapsed() < Duration::from_secs(seconds) && !handle.is_finished() {
            unsafe {
                if !pattern.pump(|_| {}) {
                    cancel.store(true, Ordering::Release);
                    break;
                }
                let dc = GetDC(Some(pattern.0));
                let x = ((start.elapsed().as_millis() / 5) % 300) as i32;
                let _ = FillRect(
                    dc,
                    &RECT {
                        left: 10,
                        top: 10,
                        right: 330,
                        bottom: 330,
                    },
                    HBRUSH(GetStockObject(BLACK_BRUSH).0),
                );
                let _ = FillRect(
                    dc,
                    &RECT {
                        left: 10 + x,
                        top: 10,
                        right: 28 + x,
                        bottom: 330,
                    },
                    HBRUSH(GetStockObject(WHITE_BRUSH).0),
                );
                ReleaseDC(Some(pattern.0), dc);
            }
            thread::sleep(Duration::from_millis(6));
        }
        measure("active");
        cancel.store(true, Ordering::Release);
        handle.join().unwrap().unwrap();
        assert_eq!(status.lock().unwrap().phase, "running");
        thread::sleep(Duration::from_millis(100));
        measure("after");
        println!("END {index} {:.3}", start.elapsed().as_secs_f64());
    }
    thread::sleep(Duration::from_secs(2));
    measure("settled");
}
