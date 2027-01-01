use serde::{Deserialize, Serialize};
use std::collections::HashSet;

#[derive(Clone, Copy, Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Rect {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

#[derive(Clone, Debug, Serialize, PartialEq)]
pub struct Monitor {
    pub id: String,
    pub primary: bool,
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
    pub dpi: u32,
    pub hz: Option<u32>,
    pub rotation: u32,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Profile {
    pub name: String,
    pub game: String,
    pub source: String,
    pub target: String,
    pub crop: Rect,
    pub square: bool,
    pub mode: String,
    pub placement: String,
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
    pub scale: f64,
    pub background: String,
    pub keep_aspect: bool,
    pub hide_ui: bool,
    pub fps: u32,
}
#[derive(Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Stats {
    pub fps: f64,
    pub dropped: u64,
    pub processing_ms: f64,
    pub latency_ms: Option<f64>,
    pub working_set_bytes: Option<usize>,
    pub cpu_percent: Option<f64>,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Area {
    pub x: i32,
    pub y: i32,
    pub w: u32,
    pub h: u32,
}
pub struct Layout {
    pub crop: Area,
    pub window: Area,
    pub view: Area,
    pub color: [f32; 4],
}

pub fn validate(profiles: &[Profile]) -> Result<(), String> {
    let mut names = HashSet::new();
    if profiles.len() > 64 {
        return Err("Максимум 64 профиля".into());
    }
    for p in profiles {
        if !names.insert(p.name.trim()) {
            return Err("Повтор имени профиля".into());
        }
        p.validate()?;
    }
    Ok(())
}

impl Profile {
    pub fn validate(&self) -> Result<(), String> {
        let c = self.crop;
        if !(c.x >= 0.
            && c.y >= 0.
            && c.width > 0.
            && c.height > 0.
            && c.x + c.width <= 1.000000000001
            && c.y + c.height <= 1.000000000001)
        {
            return Err("Область выходит за границы источника".into());
        }
        if self.source == self.target || self.source.is_empty() || self.target.is_empty() {
            return Err("Выберите два разных монитора".into());
        }
        if self.name.trim().is_empty()
            || self.name.chars().count() > 80
            || !matches!(self.game.as_str(), "league" | "dota2" | "custom")
            || !matches!(self.mode.as_str(), "fullscreen" | "windowed")
            || !matches!(
                self.placement.as_str(),
                "topCenter" | "center" | "bottomCenter" | "custom"
            )
            || !matches!(self.fps, 0 | 30 | 60 | 90 | 120 | 144)
            || !(0.1..=8.).contains(&self.scale)
            || self.width == 0
            || self.height == 0
            || self.background.len() != 7
            || !self.background.starts_with('#')
            || !self
                .background
                .bytes()
                .skip(1)
                .all(|b| b.is_ascii_hexdigit())
        {
            return Err("Проверьте имя, режим, размеры, FPS и цвет профиля".into());
        }
        Ok(())
    }
    pub fn layout(&self, s: &Monitor, t: &Monitor) -> Result<Layout, String> {
        self.validate()?;
        let c = self.crop;
        let px = |n: f64, d: u32| (n * d as f64).round() as u32;
        let (x, y) = (px(c.x, s.width), px(c.y, s.height));
        let (mut w, mut h) = (
            px(c.x + c.width, s.width) - x,
            px(c.y + c.height, s.height) - y,
        );
        if w == 0 || h == 0 || x + w > s.width || y + h > s.height {
            return Err("Пустая область захвата".into());
        }
        if self.square {
            w = w.min(h);
            h = w
        }
        let crop = Area {
            x: x as i32,
            y: y as i32,
            w,
            h,
        };
        let (bw, bh) = (px(self.scale, self.width), px(self.scale, self.height));
        if bw == 0 || bh == 0 || bw > t.width || bh > t.height {
            return Err("Размер вывода не помещается на мониторе".into());
        }
        let (dx, dy) = ((t.width - bw) as i32, (t.height - bh) as i32);
        let (x, y) = match self.placement.as_str() {
            "custom" => (self.x, self.y),
            "topCenter" => ((dx + 1) / 2, 0),
            "bottomCenter" => ((dx + 1) / 2, dy),
            _ => ((dx + 1) / 2, (dy + 1) / 2),
        };
        if x < 0 || y < 0 || x > dx || y > dy {
            return Err("Вывод выходит за границы монитора".into());
        }
        let full = self.mode == "fullscreen";
        let window = if full {
            Area {
                x: t.x,
                y: t.y,
                w: t.width,
                h: t.height,
            }
        } else {
            Area {
                x: t.x + x,
                y: t.y + y,
                w: bw,
                h: bh,
            }
        };
        let (vw, vh) = if self.keep_aspect {
            let k = (bw as f64 / w as f64).min(bh as f64 / h as f64);
            (px(k, w).max(1), px(k, h).max(1))
        } else {
            (bw, bh)
        };
        let view = Area {
            x: t.x + x - window.x + ((bw - vw) / 2) as i32,
            y: t.y + y - window.y + ((bh - vh) / 2) as i32,
            w: vw,
            h: vh,
        };
        let mut color = [1.; 4];
        for (i, v) in color[..3].iter_mut().enumerate() {
            *v = u8::from_str_radix(&self.background[1 + i * 2..3 + i * 2], 16).unwrap() as f32
                / 255.
        }
        Ok(Layout {
            crop,
            window,
            view,
            color,
        })
    }
}
