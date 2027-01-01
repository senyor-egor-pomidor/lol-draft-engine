import type { CSSProperties } from "react";
import draftTokens from "./design/draft-tokens.json";
import { AppProvider, useAppContext } from "./context/AppContext";
import { Header } from "./components/Header";
import { RemoteModal } from "./components/RemoteModal";
import { UpdaterModal } from "./components/UpdaterModal";
import { DraftWorkspace } from "./features/draft/DraftWorkspace";
import { LiveTab } from "./features/live/LiveTab";
import { ClashTab } from "./features/clash/ClashTab";
import { TrainingTab } from "./features/training/TrainingTab";
import { PoolTab } from "./features/pool/PoolTab";
import { MapMirrorWorkspace } from "./features/mapMirror/MapMirrorWorkspace";

function AppShell() {
  const { th, tab, themeId } = useAppContext();

  const palette = draftTokens.themes[themeId];
  const colors = palette.light ? draftTokens.lightColors : draftTokens.colors;
  const theme = Object.fromEntries(Object.entries({ ...palette, ...colors }).map(([name, value]) => [`--d-${name}`, value])) as CSSProperties;
  return (
    <div style={theme}
      className={`h-screen w-screen ${th.appBg} ${th.text} flex flex-col overflow-hidden border ${th.appBorder} select-none`}
    >
      <div className={`h-1 w-full ${th.topStripe} shrink-0`} />
      <Header />
      <DraftWorkspace active={tab === "DRAFT"} />
      <MapMirrorWorkspace active={tab === "MIRROR"} />
      {tab === "LIVE" && <LiveTab />}
      {tab === "CLASH" && <ClashTab />}
      {tab === "TRAIN" && <TrainingTab />}
      {tab === "POOL" && <PoolTab />}
      <RemoteModal />
      <UpdaterModal />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
