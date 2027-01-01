use super::{
    desktop::{screens, Screen, Window},
    metrics::Metrics,
    renderer::Renderer,
    Session,
};
use std::{
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc,
    },
    thread,
    time::{Duration, Instant},
};
use windows::{
    core::{factory, Interface, Result as WinResult},
    Foundation::TypedEventHandler,
    Graphics::{Capture::*, DirectX::DirectXPixelFormat},
    Win32::{
        Foundation::E_ACCESSDENIED,
        Graphics::{Direct3D11::*, Dxgi::*},
        System::WinRT::{Direct3D11::*, Graphics::Capture::IGraphicsCaptureItemInterop},
    },
};

struct Capture {
    item: GraphicsCaptureItem,
    pool: Direct3D11CaptureFramePool,
    session: GraphicsCaptureSession,
    arrival: i64,
    close: i64,
    closed: Arc<AtomicBool>,
}
impl Capture {
    unsafe fn new(device: &ID3D11Device, item: GraphicsCaptureItem, fps: u32) -> WinResult<Self> {
        let dx: IDXGIDevice = device.cast()?;
        let winrt = CreateDirect3D11DeviceFromDXGIDevice(&dx)?
            .cast::<windows::Graphics::DirectX::Direct3D11::IDirect3DDevice>()?;
        let pool = Direct3D11CaptureFramePool::CreateFreeThreaded(
            &winrt,
            DirectXPixelFormat::B8G8R8A8UIntNormalized,
            2,
            item.Size()?,
        )?;
        let session = pool.CreateCaptureSession(&item)?;
        let _ = session.SetIsCursorCaptureEnabled(false);
        if fps > 0 {
            // Optional on recent Windows builds. Keep the local limiter on all builds.
            let _ = session.SetMinUpdateInterval(windows::Foundation::TimeSpan {
                Duration: 5_000_000 / i64::from(fps),
            });
        }
        let closed = Arc::new(AtomicBool::new(false));
        let signal = closed.clone();
        let worker = thread::current();
        let arrival = pool.FrameArrived(&TypedEventHandler::new(move |_, _| {
            worker.unpark();
            Ok(())
        }))?;
        let close = item.Closed(&TypedEventHandler::new(move |_, _| {
            signal.store(true, Ordering::Release);
            Ok(())
        }))?;
        let cap = Self {
            item,
            pool,
            session,
            arrival,
            close,
            closed,
        };
        cap.session.StartCapture()?;
        Ok(cap)
    }
}
impl Drop for Capture {
    fn drop(&mut self) {
        let _ = self.item.RemoveClosed(self.close);
        let _ = self.pool.RemoveFrameArrived(self.arrival);
        let _ = self.session.Close();
        let _ = self.pool.Close();
    }
}
struct Frame(Direct3D11CaptureFrame);
impl Drop for Frame {
    fn drop(&mut self) {
        let _ = self.0.Close();
    }
}
enum End {
    Stopped,
    Rebuild,
    Fault(String),
}
fn message(e: windows::core::Error) -> String {
    if e.code() == E_ACCESSDENIED {
        format!("Windows или приложение запретило захват. Проверьте разрешения. {e}")
    } else {
        format!("Ошибка Windows Graphics Capture / D3D11: {e}")
    }
}
pub fn run(s: &Session) -> Result<(), String> {
    if !GraphicsCaptureSession::IsSupported().map_err(message)? {
        return Err("Захват экрана недоступен в этом сеансе Windows".into());
    }
    let p = s.profile.as_ref().unwrap();
    let mut attempts = 0;
    while !s.stopped() {
        let all = screens().unwrap_or_default();
        let find = |id: &str| all.iter().find(|m| m.info.id == id);
        let started = Instant::now();
        let reason = match (find(&p.source), find(&p.target)) {
            (Some(a), Some(b)) => {
                let layout = p.layout(&a.info, &b.info)?;
                match unsafe { stream(s, a, b, layout) } {
                    Ok(End::Stopped) => return Ok(()),
                    Ok(End::Fault(e)) => return Err(e),
                    Ok(End::Rebuild) => "Изменились параметры экрана или питание".to_string(),
                    Err(e)
                        if matches!(
                            e.code(),
                            DXGI_ERROR_DEVICE_REMOVED
                                | DXGI_ERROR_DEVICE_RESET
                                | DXGI_ERROR_ACCESS_LOST
                        ) =>
                    {
                        message(e)
                    }
                    Err(e) => return Err(message(e)),
                }
            }
            _ => "Выбранный монитор отключён. Проверьте подключение и выбор экрана".to_string(),
        };
        if started.elapsed() > Duration::from_secs(10) {
            attempts = 0
        }
        attempts += 1;
        if attempts > 20 {
            return Err(reason);
        }
        s.report("recovering", Some(reason), None);
        for _ in 0..25 {
            if s.stopped() {
                return Ok(());
            }
            thread::sleep(Duration::from_millis(20))
        }
    }
    Ok(())
}

unsafe fn stream(
    s: &Session,
    a: &Screen,
    b: &Screen,
    layout: super::model::Layout,
) -> WinResult<End> {
    let p = s.profile.as_ref().unwrap();
    let item: GraphicsCaptureItem = factory::<GraphicsCaptureItem, IGraphicsCaptureItemInterop>()?
        .CreateForMonitor(a.handle)?;
    let win = Window::create(layout.window, false, !p.hide_ui)?;
    let renderer = Renderer::new(win.0, layout)?;
    let cap = Capture::new(&renderer.device, item, p.fps)?;
    let interval = if p.fps == 0 {
        Duration::ZERO
    } else {
        Duration::from_secs_f64(1. / p.fps as f64)
    };
    let mut next = Instant::now();
    let mut check = next;
    let mut last = next;
    let mut tick = next;
    let mut metrics = Metrics::new();
    let mut pending = None;
    let mut running = false;
    let opened = Instant::now();
    while !s.stopped() && win.pump(|_| {}) {
        if win.changed() || tick.elapsed() > Duration::from_secs(3) {
            return Ok(End::Rebuild);
        }
        tick = Instant::now();
        let closed = cap.closed.load(Ordering::Acquire);
        if check.elapsed() >= Duration::from_secs(1) || closed {
            let Ok(all) = screens() else {
                return Ok(End::Rebuild);
            };
            if !all.contains(a) || !all.contains(b) {
                return Ok(End::Rebuild);
            }
            if closed {
                return Ok(End::Fault(
                    "Windows завершила захват. Проверьте доступ к экрану.".into(),
                ));
            }
            check = Instant::now();
        }
        // TryGetNextFrame returns a null WinRT interface (Error::empty in windows-rs) when empty.
        for _ in 0..2 {
            match cap.pool.TryGetNextFrame() {
                Ok(frame) => {
                    last = Instant::now();
                    if pending.replace(Frame(frame)).is_some() {
                        metrics.dropped += 1
                    }
                }
                Err(e) if e.code() == windows::core::Error::empty().code() => break,
                Err(e) => return Err(e),
            }
        }
        if !running && opened.elapsed() > Duration::from_secs(6) {
            return Ok(End::Fault(
                "Не удалось вывести кадр. Проверьте доступность окна и экрана.".into(),
            ));
        }
        if last.elapsed() > Duration::from_secs(5) {
            return Ok(End::Fault(
                "Windows не передаёт кадры. Возможно, захват ограничен или экран недоступен."
                    .into(),
            ));
        }
        if Instant::now() >= next {
            if let Some(Frame(ref frame)) = pending {
                let start = Instant::now();
                let size = frame.ContentSize()?;
                if size.Width != a.info.width as i32 || size.Height != a.info.height as i32 {
                    return Ok(End::Rebuild);
                }
                let timestamp = frame.SystemRelativeTime().ok().map(|t| t.Duration);
                let access: IDirect3DDxgiInterfaceAccess = frame.Surface()?.cast()?;
                let input: ID3D11Texture2D = access.GetInterface()?;
                if renderer.draw(&input)? {
                    metrics.presented(start.elapsed(), timestamp);
                    if !running {
                        s.report("running", None, None);
                        running = true;
                    }
                } else {
                    metrics.dropped += 1
                }
                next = if interval.is_zero() || start.duration_since(next) >= interval {
                    start + interval
                } else {
                    next + interval
                };
                pending = None;
            }
        }
        if let Some(stats) = metrics.sample() {
            if running {
                s.report("running", None, Some(stats))
            }
        }
        let wait = Duration::from_millis(16);
        thread::park_timeout(if pending.is_some() {
            wait.min(next.saturating_duration_since(Instant::now()))
        } else {
            wait
        });
    }
    Ok(End::Stopped)
}

#[test]
#[ignore = "Requires an interactive Windows desktop with hardware D3D11"]
fn synthetic_window_restart() {
    use super::{
        desktop::Desktop,
        model::{Area, Layout},
    };
    use windows::{core::w, Win32::UI::WindowsAndMessaging::*};
    let _desktop = Desktop::enter().unwrap();
    let displays = screens().unwrap();
    assert!(!displays.is_empty());
    assert_eq!(displays.iter().filter(|s| s.info.primary).count(), 1);
    let ids: std::collections::HashSet<_> = displays.iter().map(|s| &s.info.id).collect();
    assert_eq!(ids.len(), displays.len());
    for d in &displays {
        let m = &d.info;
        println!(
            "{}x{} @ {},{} dpi {} hz {:?}",
            m.width, m.height, m.x, m.y, m.dpi, m.hz
        );
    }
    unsafe {
        // Only this test pattern HWND is passed to WGC. No monitor capture in tests.
        let pattern = Window(
            CreateWindowExW(
                WS_EX_TOOLWINDOW,
                w!("STATIC"),
                w!("Map Mirror test 1234"),
                WS_POPUP | WINDOW_STYLE(6), // SS_WHITERECT
                40,
                40,
                240,
                120,
                None,
                None,
                None,
                None,
            )
            .unwrap(),
        );
        let _ = ShowWindow(pattern.0, SW_SHOWNOACTIVATE);
        let _ = windows::Win32::Graphics::Gdi::UpdateWindow(pattern.0);
        thread::sleep(Duration::from_millis(100));
        for _ in 0..3 {
            let window = Area {
                x: 300,
                y: 40,
                w: 180,
                h: 180,
            };
            let layout = Layout {
                window,
                view: Area {
                    x: 10,
                    y: 0,
                    w: 160,
                    h: 180,
                },
                crop: Area {
                    x: 4,
                    y: 4,
                    w: 100,
                    h: 100,
                },
                color: [0., 0., 0., 1.],
            };
            let out = Window::create(window, false, false).unwrap();
            let mut renderer = Renderer::new(out.0, layout).unwrap();
            renderer.verify_pattern = true;
            let item: GraphicsCaptureItem =
                factory::<GraphicsCaptureItem, IGraphicsCaptureItemInterop>()
                    .unwrap()
                    .CreateForWindow(pattern.0)
                    .unwrap();
            let cap = Capture::new(&renderer.device, item, 60).unwrap();
            let start = Instant::now();
            let mut count = 0;
            while count < 3 && start.elapsed() < Duration::from_secs(5) {
                assert!(out.pump(|_| {}));
                match cap.pool.TryGetNextFrame() {
                    Ok(f) => {
                        let frame = Frame(f);
                        let access: IDirect3DDxgiInterfaceAccess =
                            frame.0.Surface().unwrap().cast().unwrap();
                        if renderer.draw(&access.GetInterface().unwrap()).unwrap() {
                            count += 1;
                        }
                    }
                    Err(e) => assert_eq!(e.code(), windows::core::Error::empty().code()),
                }
                let _ = windows::Win32::Graphics::Gdi::InvalidateRect(Some(pattern.0), None, true);
                thread::park_timeout(Duration::from_millis(15));
            }
            assert_eq!(count, 3);
            use windows::Win32::Foundation::{LPARAM, WPARAM};
            PostMessageW(Some(out.0), WM_KEYDOWN, WPARAM(27), LPARAM(0)).unwrap();
            assert!(!out.pump(|_| {}));
        }
    }
}
