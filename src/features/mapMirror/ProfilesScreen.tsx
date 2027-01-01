import { useState } from "react";
import {
  Check,
  Copy,
  Edit3,
  FolderPlus,
  Layers,
  RotateCcw,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { DisplayInfo, MirrorProfile } from "./types";

interface ProfilesScreenProps {
  profiles: MirrorProfile[];
  activeProfileId: string;
  hasUnsavedChanges: boolean;
  displays: DisplayInfo[];
  onSelectProfile: (id: string) => void;
  onCreateProfile: (name: string) => void;
  onRenameProfile: (id: string, nextName: string) => void;
  onSaveActiveProfile: () => void;
  onDuplicateProfile: (id: string) => void;
  onDeleteProfile: (id: string) => void;
  onResetBuiltIn: (id: string) => void;
}

const PRESET_LABEL: Record<string, string> = {
  "top-center": "Top Center",
  "top-left": "Верх-лево",
  "top-right": "Верх-право",
  center: "Центр",
  "bottom-left": "Низ-лево",
  "bottom-right": "Низ-право",
  fullscreen: "Весь экран",
  custom: "Вручную",
};

export function ProfilesScreen({
  profiles,
  activeProfileId,
  hasUnsavedChanges,
  displays,
  onSelectProfile,
  onCreateProfile,
  onRenameProfile,
  onSaveActiveProfile,
  onDuplicateProfile,
  onDeleteProfile,
  onResetBuiltIn,
}: ProfilesScreenProps) {
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const builtInProfiles = profiles.filter((p) => p.builtIn);
  const customProfiles = profiles.filter((p) => !p.builtIn);
  const activeProfile = profiles.find((p) => p.id === activeProfileId) ?? profiles[0];

  const displayLabel = (id: string | null) =>
    displays.find((d) => d.id === id)?.name ?? (id ? `Экран (${id})` : "Не назначен");

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      setFormError("Введите название нового профиля.");
      return;
    }
    try {
      onCreateProfile(trimmed);
      setNewName("");
      setCreating(false);
      setFormError(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleRenameSubmit = (e: React.FormEvent, id: string) => {
    e.preventDefault();
    const trimmed = renameDraft.trim();
    if (!trimmed) {
      setFormError("Название профиля не может быть пустым.");
      return;
    }
    try {
      onRenameProfile(id, trimmed);
      setRenamingId(null);
      setRenameDraft("");
      setFormError(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : String(err));
    }
  };

  const renderProfileCard = (profile: MirrorProfile) => {
    const isActive = profile.id === activeProfileId;
    const isRenaming = renamingId === profile.id;
    const isDeleting = confirmDeleteId === profile.id;

    return (
      <div
        key={profile.id}
        className="rounded-[7px] border p-2.5 flex flex-col gap-2 transition"
        style={{
          background: isActive
            ? "color-mix(in srgb, var(--d-accent) 9%, var(--d-field))"
            : "var(--d-field)",
          borderColor: isActive ? "var(--d-accent)" : "var(--d-line)",
        }}
      >
        <div className="flex items-start justify-between gap-2">
          {isRenaming ? (
            <form
              onSubmit={(e) => handleRenameSubmit(e, profile.id)}
              className="flex items-center gap-1.5 flex-1 min-w-0"
            >
              <input
                type="text"
                value={renameDraft}
                onChange={(e) => setRenameDraft(e.target.value)}
                autoFocus
                aria-label="Новое имя профиля"
                className="mm-input flex-1"
              />
              <button type="submit" className="mm-btn mm-btn-sm mm-btn-primary" title="Сохранить имя">
                <Check size={13} />
              </button>
              <button
                type="button"
                className="mm-btn mm-btn-sm"
                onClick={() => {
                  setRenamingId(null);
                  setFormError(null);
                }}
                title="Отмена"
              >
                <X size={13} />
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => onSelectProfile(profile.id)}
              className="flex-1 min-w-0 text-left cursor-pointer bg-transparent border-0 p-0 text-inherit"
            >
              <div className="flex items-center gap-1.5 flex-wrap">
                <strong className="text-[13.5px] truncate">{profile.name}</strong>
                {profile.builtIn && <span className="mm-badge">Встроенный</span>}
                {isActive && (
                  <span className="mm-badge" data-tone="accent">
                    Активен
                  </span>
                )}
                {isActive && hasUnsavedChanges && (
                  <span className="mm-badge" data-tone="warning">
                    Изменён
                  </span>
                )}
              </div>
              <div className="mm-mono text-[11px] mt-1" style={{ color: "var(--d-muted)" }}>
                Захват: {profile.captureRegion.width}×{profile.captureRegion.height} @{" "}
                {profile.captureRegion.x},{profile.captureRegion.y} · Вывод:{" "}
                {PRESET_LABEL[profile.output.preset] ?? profile.output.preset} ·{" "}
                {profile.output.targetFps ? profile.output.targetFps + " FPS" : "Auto"}
              </div>
            </button>
          )}

          {!isRenaming && (
            <div className="flex items-center gap-1 shrink-0">
              {!profile.builtIn && (
                <button
                  type="button"
                  className="mm-btn mm-btn-sm"
                  onClick={() => {
                    setRenamingId(profile.id);
                    setRenameDraft(profile.name);
                    setConfirmDeleteId(null);
                  }}
                  title="Переименовать профиль"
                  aria-label={`Переименовать ${profile.name}`}
                >
                  <Edit3 size={12} />
                </button>
              )}
              <button
                type="button"
                className="mm-btn mm-btn-sm"
                onClick={() => onDuplicateProfile(profile.id)}
                title="Дублировать профиль"
                aria-label={`Дублировать ${profile.name}`}
              >
                <Copy size={12} />
              </button>
              {profile.builtIn ? (
                <button
                  type="button"
                  className="mm-btn mm-btn-sm"
                  onClick={() => onResetBuiltIn(profile.id)}
                  title="Сбросить встроенный профиль к значениям по умолчанию"
                  aria-label={`Сбросить ${profile.name}`}
                >
                  <RotateCcw size={12} />
                </button>
              ) : (
                <button
                  type="button"
                  className="mm-btn mm-btn-sm mm-btn-danger"
                  onClick={() => setConfirmDeleteId(isDeleting ? null : profile.id)}
                  title="Удалить профиль"
                  aria-label={`Удалить ${profile.name}`}
                >
                  <Trash2 size={12} />
                </button>
              )}
            </div>
          )}
        </div>

        {isDeleting && (
          <div className="mm-banner" data-tone="error">
            <span>Удалить профиль «{profile.name}»?</span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                className="mm-btn mm-btn-sm mm-btn-danger"
                onClick={() => {
                  onDeleteProfile(profile.id);
                  setConfirmDeleteId(null);
                }}
              >
                Удалить
              </button>
              <button
                type="button"
                className="mm-btn mm-btn-sm"
                onClick={() => setConfirmDeleteId(null)}
              >
                Отмена
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="mm-split mm-screen-stage">
      {/* Left: Profile list */}
      <section className="mm-panel" aria-label="Список профилей">
        <div className="mm-panel-head">
          <h2>
            <Layers size={16} /> Профили захвата
            <span className="mm-badge mm-mono">{profiles.length}</span>
          </h2>
          <div className="flex items-center gap-1.5">
            {hasUnsavedChanges && (
              <button
                type="button"
                className="mm-btn mm-btn-sm mm-btn-primary"
                onClick={onSaveActiveProfile}
              >
                <Save size={13} /> Сохранить
              </button>
            )}
            <button
              type="button"
              className="mm-btn mm-btn-sm"
              onClick={() => {
                setCreating((v) => !v);
                setFormError(null);
              }}
              aria-expanded={creating}
            >
              <FolderPlus size={13} /> Новый профиль
            </button>
          </div>
        </div>

        {formError && (
          <div className="mm-banner" data-tone="error" role="alert">
            <span>{formError}</span>
          </div>
        )}

        {/* Inline create form */}
        <div className="mm-collapse" data-open={creating}>
          <div>
            <form
              onSubmit={handleCreateSubmit}
              className="flex items-center gap-2 p-2.5 rounded-[6px] border mb-1"
              style={{ background: "var(--d-field)", borderColor: "var(--d-accent)" }}
            >
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Например: LoL Clash 34→27"
                aria-label="Название нового профиля"
                className="mm-input flex-1"
              />
              <button type="submit" className="mm-btn mm-btn-sm mm-btn-primary">
                Создать
              </button>
              <button
                type="button"
                className="mm-btn mm-btn-sm"
                onClick={() => {
                  setCreating(false);
                  setNewName("");
                  setFormError(null);
                }}
              >
                Отмена
              </button>
            </form>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--d-muted)" }}>
            Встроенные ({builtInProfiles.length})
          </span>
          {builtInProfiles.map(renderProfileCard)}
        </div>

        <div className="flex flex-col gap-1.5 pt-1 border-t" style={{ borderColor: "var(--d-line)" }}>
          <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--d-muted)" }}>
            Пользовательские ({customProfiles.length})
          </span>
          {customProfiles.length > 0 ? (
            customProfiles.map(renderProfileCard)
          ) : (
            <div
              className="rounded-[6px] border border-dashed p-3 text-center text-[12px]"
              style={{ borderColor: "var(--d-line)", color: "var(--d-muted)" }}
            >
              Пользовательских профилей пока нет. Создайте новый или продублируйте встроенный.
            </div>
          )}
        </div>
      </section>

      {/* Right: Active profile summary */}
      <aside className="mm-panel" aria-label="Сводка активного профиля">
        <div className="mm-panel-head">
          <h2>Сводка профиля</h2>
          {hasUnsavedChanges ? (
            <span className="mm-badge" data-tone="warning">Есть изменения</span>
          ) : (
            <span className="mm-badge" data-tone="output">Сохранён</span>
          )}
        </div>

        {activeProfile && (
          <>
            <div>
              <strong className="text-[15px]">{activeProfile.name}</strong>
              <div className="mm-panel-sub mt-0.5">
                {activeProfile.builtIn
                  ? "Встроенный шаблон. Изменения сохраняются локально и сбрасываются в один клик."
                  : "Пользовательский профиль. Хранится локально на этом устройстве."}
              </div>
            </div>

            <div className="mm-kv-grid">
              <div className="mm-kv">
                <small>Источник (Source)</small>
                <strong>{displayLabel(activeProfile.sourceDisplayId)}</strong>
              </div>
              <div className="mm-kv">
                <small>Вывод (Output)</small>
                <strong>{displayLabel(activeProfile.outputDisplayId)}</strong>
              </div>
              <div className="mm-kv">
                <small>Область захвата</small>
                <strong className="mm-mono">
                  {activeProfile.captureRegion.width}×{activeProfile.captureRegion.height} px
                </strong>
              </div>
              <div className="mm-kv">
                <small>Координаты захвата</small>
                <strong className="mm-mono">
                  X {activeProfile.captureRegion.x}, Y {activeProfile.captureRegion.y}
                </strong>
              </div>
              <div className="mm-kv">
                <small>Позиция вывода</small>
                <strong>{PRESET_LABEL[activeProfile.output.preset] ?? activeProfile.output.preset}</strong>
              </div>
              <div className="mm-kv">
                <small>Частота и масштаб</small>
                <strong className="mm-mono">
                  {activeProfile.output.targetFps ? activeProfile.output.targetFps + " FPS" : "Auto"} · {Math.round(activeProfile.output.scale * 100)}%
                </strong>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap pt-1">
              <button
                type="button"
                className="mm-btn mm-btn-primary flex-1"
                disabled={!hasUnsavedChanges}
                onClick={onSaveActiveProfile}
              >
                <Save size={14} /> Сохранить в профиль
              </button>
              <button
                type="button"
                className="mm-btn"
                onClick={() => onDuplicateProfile(activeProfile.id)}
              >
                <Copy size={14} /> Дублировать
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
