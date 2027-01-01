use super::{model::*, Session};
use std::{
    cell::Cell,
    mem::size_of,
    time::{Duration, Instant},
};
use windows::{
    core::{w, BOOL, PCWSTR},
    Win32::{
        Foundation::*,
        Graphics::Gdi::*,
        System::{LibraryLoader::GetModuleHandleW, WinRT::*},
        UI::{HiDpi::*, Input::KeyboardAndMouse::*, WindowsAndMessaging::*},
    },
};

pub struct Desktop(DPI_AWARENESS_CONTEXT);
impl Desktop {
    pub fn enter() -> Result<Self, String> {
        unsafe {
            RoInitialize(RO_INIT_MULTITHREADED).map_err(|e| e.to_string())?;
            let old = SetThreadDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
            if old.0.is_null() {
                RoUninitialize();
                return Err("Недоступен физический режим DPI".into());
            }
            Ok(Self(old))
        }
    }
}
impl Drop for Desktop {
    fn drop(&mut self) {
        unsafe {
            let _ = SetThreadDpiAwarenessContext(self.0);
            RoUninitialize();
        }
    }
}

#[derive(Clone, PartialEq)]
pub struct Screen {
    pub info: Monitor,
    pub handle: HMONITOR,
}
fn wide(s: &[u16]) -> String {
    String::from_utf16_lossy(&s[..s.iter().position(|v| *v == 0).unwrap_or(s.len())])
}
unsafe extern "system" fn collect(h: HMONITOR, _: HDC, _: *mut RECT, data: LPARAM) -> BOOL {
    let list = &mut *(data.0 as *mut Vec<Screen>);
    let mut m = MONITORINFOEXW::default();
    m.monitorInfo.cbSize = size_of::<MONITORINFOEXW>() as u32;
    if !GetMonitorInfoW(h, &mut m.monitorInfo).as_bool() {
        return false.into();
    }
    let name = PCWSTR(m.szDevice.as_ptr());
    let mut d = DISPLAY_DEVICEW {
        cb: size_of::<DISPLAY_DEVICEW>() as u32,
        ..Default::default()
    };
    let id = if EnumDisplayDevicesW(name, 0, &mut d, EDD_GET_DEVICE_INTERFACE_NAME).as_bool()
        && d.DeviceID[0] != 0
    {
        wide(&d.DeviceID)
    } else {
        wide(&m.szDevice)
    };
    let mut dm = DEVMODEW {
        dmSize: size_of::<DEVMODEW>() as u16,
        ..Default::default()
    };
    let _ = EnumDisplaySettingsW(name, ENUM_CURRENT_SETTINGS, &mut dm);
    let (mut dpi, mut dy) = (96, 96);
    let _ = GetDpiForMonitor(h, MDT_EFFECTIVE_DPI, &mut dpi, &mut dy);
    let r = m.monitorInfo.rcMonitor;
    list.push(Screen {
        handle: h,
        info: Monitor {
            id,
            x: r.left,
            y: r.top,
            width: (r.right - r.left) as u32,
            height: (r.bottom - r.top) as u32,
            primary: m.monitorInfo.dwFlags & MONITORINFOF_PRIMARY != 0,
            dpi,
            hz: (dm.dmDisplayFrequency > 1).then_some(dm.dmDisplayFrequency),
            rotation: dm.Anonymous1.Anonymous2.dmDisplayOrientation.0 * 90,
        },
    });
    true.into()
}
pub fn screens() -> Result<Vec<Screen>, String> {
    let mut list = Vec::new();
    unsafe {
        EnumDisplayMonitors(
            None,
            None,
            Some(collect),
            LPARAM(&mut list as *mut _ as isize),
        )
        .ok()
        .map_err(|e| e.to_string())?
    }
    Ok(list)
}

thread_local! {static CHANGED:Cell<bool>=const{Cell::new(false)};}
unsafe extern "system" fn proc_window(h: HWND, msg: u32, w: WPARAM, l: LPARAM) -> LRESULT {
    match msg {
        WM_DISPLAYCHANGE | WM_DPICHANGED | WM_POWERBROADCAST => CHANGED.set(true),
        WM_CLOSE => {
            let _ = PostMessageW(Some(h), WM_APP, WPARAM(0), LPARAM(0));
            return LRESULT(0);
        }
        _ => {}
    }
    DefWindowProcW(h, msg, w, l)
}
pub struct Window(pub HWND);
impl Drop for Window {
    fn drop(&mut self) {
        unsafe {
            let _ = DestroyWindow(self.0);
        }
    }
}
impl Window {
    pub unsafe fn create(a: Area, pick: bool, hint: bool) -> windows::core::Result<Self> {
        let instance = HINSTANCE(GetModuleHandleW(None)?.0);
        let class = if pick {
            w!("DraftMapMirrorSelect21")
        } else {
            w!("DraftMapMirror21")
        };
        let wc = WNDCLASSW {
            lpfnWndProc: Some(proc_window),
            hInstance: instance,
            lpszClassName: class,
            hCursor: LoadCursorW(None, if pick { IDC_CROSS } else { IDC_ARROW })?,
            hbrBackground: HBRUSH(GetStockObject(BLACK_BRUSH).0),
            ..Default::default()
        };
        RegisterClassW(&wc);
        let style = WS_EX_TOOLWINDOW
            | if pick {
                WS_EX_TOPMOST | WS_EX_LAYERED
            } else {
                WINDOW_EX_STYLE(0)
            };
        let win = Self(CreateWindowExW(
            style,
            class,
            w!("Map Mirror"),
            WS_POPUP | WS_CLIPCHILDREN,
            a.x,
            a.y,
            a.w as i32,
            a.h as i32,
            None,
            None,
            Some(instance),
            None,
        )?);
        if pick {
            SetLayeredWindowAttributes(win.0, COLORREF(0), 90, LWA_ALPHA)?;
        } else {
            SetWindowDisplayAffinity(win.0, WDA_EXCLUDEFROMCAPTURE)?;
            if hint {
                CreateWindowExW(
                    WINDOW_EX_STYLE(0),
                    w!("STATIC"),
                    w!(" Esc — закрыть"),
                    WS_CHILD | WS_VISIBLE,
                    4,
                    4,
                    130,
                    22,
                    Some(win.0),
                    None,
                    Some(instance),
                    None,
                )?;
            }
        }
        CHANGED.set(false);
        let _ = ShowWindow(win.0, if pick { SW_SHOW } else { SW_SHOWNOACTIVATE });
        if pick {
            let _ = SetForegroundWindow(win.0);
        }
        Ok(win)
    }
    pub unsafe fn pump(&self, mut mouse: impl FnMut(MSG)) -> bool {
        let mut m = MSG::default();
        while PeekMessageW(&mut m, None, 0, 0, PM_REMOVE).as_bool() {
            if m.message == WM_QUIT
                || (m.hwnd == self.0
                    && (m.message == WM_APP || (m.message == WM_KEYDOWN && m.wParam.0 == 27)))
            {
                return false;
            }
            if m.hwnd == self.0 && matches!(m.message, WM_LBUTTONDOWN | WM_LBUTTONUP | WM_MOUSEMOVE)
            {
                mouse(m)
            }
            let _ = TranslateMessage(&m);
            DispatchMessageW(&m);
        }
        IsWindow(Some(self.0)).as_bool()
    }
    pub fn changed(&self) -> bool {
        CHANGED.replace(false)
    }
}

fn drag((ax, ay): (i32, i32), (mut x, mut y): (i32, i32), square: bool) -> RECT {
    if square {
        let d = (x - ax).abs().min((y - ay).abs());
        x = ax + (x - ax).signum() * d;
        y = ay + (y - ay).signum() * d;
    }
    RECT {
        left: x.min(ax),
        top: y.min(ay),
        right: x.max(ax),
        bottom: y.max(ay),
    }
}
pub fn select(session: &Session, id: &str, square: bool) -> Result<Rect, String> {
    unsafe {
        let s = screens()?
            .into_iter()
            .find(|s| s.info.id == id)
            .ok_or("Источник отключён")?;
        let m = &s.info;
        let win = Window::create(
            Area {
                x: m.x,
                y: m.y,
                w: m.width,
                h: m.height,
            },
            true,
            false,
        )
        .map_err(|e| e.to_string())?;
        let mut anchor = None;
        let mut last = None;
        let mut done = None;
        let mut check = Instant::now();
        while !session.stopped()
            && win.pump(|msg| {
                let point = (
                    (msg.pt.x - m.x).clamp(0, m.width as i32),
                    (msg.pt.y - m.y).clamp(0, m.height as i32),
                );
                if msg.message == WM_LBUTTONDOWN {
                    anchor = Some(point);
                    let _ = SetCapture(win.0);
                }
                if let Some(a) = anchor {
                    let r = drag(a, point, square);
                    let dc = GetDC(Some(win.0));
                    if let Some(old) = last.take() {
                        let _ = InvertRect(dc, &old);
                    }
                    if msg.message == WM_LBUTTONUP {
                        let _ = ReleaseCapture();
                        anchor = None;
                        if r.right > r.left && r.bottom > r.top {
                            done = Some(r)
                        }
                    } else {
                        let _ = InvertRect(dc, &r);
                        last = Some(r)
                    }
                    ReleaseDC(Some(win.0), dc);
                }
            })
        {
            if win.changed()
                || (check.elapsed() > Duration::from_secs(1) && {
                    check = Instant::now();
                    !screens()?.contains(&s)
                })
            {
                return Err("Параметры экрана изменились, повторите выделение".into());
            }
            if let Some(r) = done {
                return Ok(Rect {
                    x: r.left as f64 / m.width as f64,
                    y: r.top as f64 / m.height as f64,
                    width: (r.right - r.left) as f64 / m.width as f64,
                    height: (r.bottom - r.top) as f64 / m.height as f64,
                });
            }
            std::thread::sleep(Duration::from_millis(5));
        }
        Err("Выделение отменено".into())
    }
}

#[test]
fn reverse_square() {
    let r = drag((300, 200), (0, 100), true);
    assert_eq!((r.left, r.top, r.right, r.bottom), (200, 100, 300, 200));
}
