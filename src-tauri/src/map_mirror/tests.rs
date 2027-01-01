use super::*;

fn profile() -> Profile {
    serde_json::from_value(serde_json::json!({
    "name":"Test","game":"league","source":"upper","target":"lower",
    "crop":{"x":0.9,"y":0.75,"width":0.1,"height":0.25},"square":true,
    "mode":"fullscreen","placement":"topCenter","x":0,"y":0,"width":800,"height":800,
    "scale":1.0,"background":"#ff0080","keepAspect":true,"hideUi":true,"fps":144
    }))
    .unwrap()
}
fn screens() -> (Monitor, Monitor) {
    let upper = Monitor {
        id: "upper".into(),
        primary: false,
        x: -440,
        y: -1440,
        width: 3440,
        height: 1440,
        dpi: 168,
        hz: None,
        rotation: 0,
    };
    let lower = Monitor {
        id: "lower".into(),
        primary: true,
        x: 0,
        y: 0,
        width: 2560,
        dpi: 96,
        hz: Some(200),
        ..upper.clone()
    };
    (upper, lower)
}
#[test]
fn negative_origin_mixed_dpi() {
    let (mut a, b) = screens();
    let p = profile();
    for dpi in [96, 120, 144, 168] {
        a.dpi = dpi;
        let l = p.layout(&a, &b).unwrap();
        assert_eq!(
            l.crop,
            Area {
                x: 3096,
                y: 1080,
                w: 344,
                h: 344
            }
        );
        assert_eq!(
            l.view,
            Area {
                x: 880,
                y: 0,
                w: 800,
                h: 800
            }
        );
        assert_eq!(l.color, [1., 0., 128. / 255., 1.]);
    }
}
#[test]
fn change_orientation_and_target() {
    let (mut a, mut b) = screens();
    let mut p = profile();
    a.width = 1440;
    a.height = 3440;
    a.rotation = 90;
    b.x = -2560;
    b.y = -1440;
    p.mode = "windowed".into();
    p.placement = "bottomCenter".into();
    p.scale = 0.5;
    let l = p.layout(&a, &b).unwrap();
    assert_eq!(l.crop.w, 144);
    assert_eq!(
        l.window,
        Area {
            x: -1480,
            y: -400,
            w: 400,
            h: 400
        }
    );
    p.square = false;
    let l = p.layout(&a, &b).unwrap();
    assert_eq!(l.view.h, 400);
    assert_eq!(l.view.w, 67);
    p.keep_aspect = false;
    assert_eq!(p.layout(&a, &b).unwrap().view.w, 400);
}
#[test]
fn reject_invalid_geometry() {
    let (a, b) = screens();
    let mut p = profile();
    p.placement = "custom".into();
    p.x = 1760;
    p.y = 640;
    assert!(p.layout(&a, &b).is_ok());
    p.x += 1;
    assert!(p.layout(&a, &b).is_err());
    p.x = -1;
    assert!(p.layout(&a, &b).is_err());
    p.x = 0;
    p.width = u32::MAX;
    assert!(p.layout(&a, &b).is_err());
    for width in [0., -1., 0.101, f64::NAN, 0.000001] {
        let mut p = profile();
        p.crop.width = width;
        assert!(p.layout(&a, &b).is_err());
    }
}
#[test]
fn reject_recursive_and_invalid_profiles() {
    let mut p = profile();
    p.source = p.target.clone();
    assert!(p.validate().is_err());
    let mut p = profile();
    p.fps = 75;
    assert!(p.validate().is_err());
    assert!(validate(&[profile(), profile()]).is_err());
    for fps in [0, 30, 60, 90, 120, 144] {
        p.fps = fps;
        assert!(p.validate().is_ok());
    }
}
#[test]
fn file_roundtrip_and_corruption() {
    let path = std::env::temp_dir().join(format!("map-mirror-test-{}.json", std::process::id()));
    fs::write(&path, "{").unwrap();
    assert!(read(&path).is_err());
    assert!(save(&path, &[profile(), profile()]).is_err());
    assert_eq!(fs::read_to_string(&path).unwrap(), "{");
    save(&path, &[profile()]).unwrap();
    assert_eq!(read(&path).unwrap()[0].source, "upper");
    save(&path, &[]).unwrap();
    assert!(read(&path).unwrap().is_empty());
    fs::remove_file(&path).unwrap();
    assert!(read(&path).unwrap().is_empty());
}
#[test]
fn shutdown_joins_worker_and_is_idempotent() {
    let engine = Engine::default();
    for _ in 0..3 {
        let flag = Arc::new(AtomicBool::new(false));
        let cancel = flag.clone();
        let join = thread::spawn(move || {
            while !cancel.load(Ordering::Acquire) {
                thread::yield_now()
            }
        });
        let mut worker = engine.worker.lock().unwrap();
        *worker = Some((flag, join));
        stop(&mut worker);
        assert!(worker.is_none());
    }
    engine.shutdown();
    engine.shutdown();
    assert!(engine.closing.load(Ordering::Acquire));
}
