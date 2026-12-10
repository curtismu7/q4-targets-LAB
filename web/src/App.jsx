import React, { Suspense, lazy, useEffect, useRef, useState } from "react";
import TopMenu, { applyFontSize } from "./top-menu/TopMenu.jsx";
import TalkTrackDialog from "./talk-track/TalkTrackDialog.jsx";
import AboutDialog from "./about/AboutDialog.jsx";
import ModeModal from "./mode-modal/ModeModal.jsx";
import StoryToggle, { storyKey } from "./story/StoryToggle.jsx";
import PresenterSay from "./components/PresenterSay.jsx";
import { Notice } from "./components/Bits.jsx";
import useLab from "./hooks/useLab";
import TargetsPage from "./pages/TargetsPage.jsx";
import DiagramPage from "./pages/DiagramPage.jsx";
import StoriesPage from "./pages/StoriesPage.jsx";
import LimitsPage from "./pages/LimitsPage.jsx";
import { visible } from "./safeText";
import { FORGOTTEN_EVENT } from "./workspace";

export const PAGES = [
  { id: "targets", label: "Targets", View: TargetsPage },
  { id: "diagram", label: "Diagram", View: DiagramPage },
  { id: "stories", label: "Stories", View: StoriesPage },
  { id: "limits", label: "Limits", View: LimitsPage },
];
// The Real-or-mock modal's lines. They say it before anything else: these are previews, two items now appear in the 1.14.0
// release notes, the lab does not call any product, and Real stays locked.
export const MODE_LINES = {
  mock: "Seven items from the 2026-11-23 deck. Two now appear in the 1.14.0 release notes (EDR + GraphQL); the other five are still targets. Everything here is a mock preview with invented data and the lab's own mechanics; no product is called. UNVERIFIED: nothing here ran against a product. Real: N/A, locked by design: this lab does not call any product.",
  real: "Real: N/A, locked by design: this lab does not call any product. Nothing here is faked as Real; the lab stays Mock.",
};
// One line per page above the content.
const PAGE_INTRO = {
  targets: (cast) => `Seven items from the deck's Q4 2026 list, each a small mock you can run. Two now appear in the 1.14.0 release notes; the rest are still targets.${cast?.castBrand && cast?.castApp ? ` In this story ${cast.castApp} at ${cast.castBrand} is the agent.` : ""} Open a card, run it and read the verdict: every rule, name and number is invented.`,
  diagram: "Where the seven deck items would sit beside one gateway decision, drawn from diagram-studio data. Drag the boxes, Simulate the arrows, Reset puts everything back.",
  stories: "Seven stories as data, told for an invented company, one per deck item. The talk track is the script behind them.",
  limits: "What the deck says, what the 1.14.0 release notes add for two items, and what is this lab's own. Real mode is not available: the lab does not call any product.",
};
// Which talk-track items the presenter sees on each page (ids from the server's talkTrack). The Targets page shows the story of the card in view.
const PRESENTER_TALK = { diagram: ["what-is-simulated-and-what-is-not"], limits: ["what-is-simulated-and-what-is-not"], stories: ["before-you-start"] };
const THEME_KEY = "q4t.theme";
const FONT_KEY = "q4t.font";
const THEMES = ["auto", "light", "dark"];
function initialTheme() { try { const v = localStorage.getItem(THEME_KEY); if (THEMES.includes(v)) return v; } catch { /* storage blocked */ } return "auto"; }
function initialFont() { try { const f = localStorage.getItem(FONT_KEY); return ["S", "M", "L"].includes(f) ? f : "M"; } catch { return "M"; } }
// "#targets/<id>" opens the Targets page and that card: the page is the part before the slash.
const pageFromHash = () => { const h = window.location.hash.replace("#", "").split("/")[0]; return PAGES.some((p) => p.id === h) ? h : "targets"; };

// Story mode: the toggle sits in the shell's extra slot; the walk-through itself is lazy-loaded, so Demo mode never pays for it.
const STORY_PREFIX = "q4t";
const StoryRoot = lazy(() => import("./StoryRoot.jsx"));
// If the Story chunk cannot load (the lab was rebuilt, a stale file name, the network) the page must survive: Demo mode is never taken down by Story.
class StoryBoundary extends React.Component {
  constructor(props) { super(props); this.state = { failed: false }; }
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="story-bar" role="alert" data-testid="story-error">
        <span className="story-msg">Story could not load. Reload the page and try again.</span>
        <button type="button" onClick={this.props.onExit}>Exit</button>
      </div>
    );
  }
}

export default function App() {
  const lab = useLab();
  const [page, setPage] = useState(pageFromHash());
  const [presenter, setPresenter] = useState(false);
  const [talkOpen, setTalkOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [theme, setTheme] = useState(initialTheme);
  const [fontStep, setFontStep] = useState(initialFont);
  const [resetMsg, setResetMsg] = useState("");
  const [forgotten, setForgotten] = useState(false);
  const [storyOn, setStoryOn] = useState(() => { try { return localStorage.getItem(storyKey(STORY_PREFIX)) === "story" || new URLSearchParams(window.location.search).has("story"); } catch { return false; } });
  const [toggleKey, setToggleKey] = useState(0);
  const forgottenRef = useRef(lab.workspaceForgotten);
  forgottenRef.current = lab.workspaceForgotten;

  useEffect(() => { if (theme === "auto") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = theme; }, [theme]);
  // The server forgot this tab's workspace (the 20-workspace cap, a restart) and built a fresh one: say so, and show the defaults.
  const clearRef = useRef(null);
  clearRef.current = () => clearCardHash();
  useEffect(() => { const on = () => { setForgotten(true); clearRef.current(); forgottenRef.current(); }; window.addEventListener(FORGOTTEN_EVENT, on); return () => window.removeEventListener(FORGOTTEN_EVENT, on); }, []);
  useEffect(() => { applyFontSize(fontStep); try { localStorage.setItem(FONT_KEY, fontStep); } catch { /* not remembered */ } }, [fontStep]);
  useEffect(() => { const on = () => setPage(pageFromHash()); window.addEventListener("hashchange", on); return () => window.removeEventListener("hashchange", on); }, []);
  useEffect(() => {
    const on = (e) => {
      // Only a plain "p": not with ctrl, meta or alt (browser and OS shortcuts), not a held key, and not while typing or on a control.
      if (e.target && (/^(INPUT|TEXTAREA|SELECT|BUTTON|SUMMARY|A)$/.test(e.target.tagName) || e.target.isContentEditable)) { if (e.key !== "Escape") return; }
      if ((e.key === "p" || e.key === "P") && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat) setPresenter((v) => !v);
      else if (e.key === "Escape") setPresenter(false);
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);

  const pickTheme = (next) => { try { if (next === "auto") localStorage.removeItem(THEME_KEY); else localStorage.setItem(THEME_KEY, next); } catch { /* not remembered */ } setTheme(next); };
  const select = (id) => { setPage(id); try { window.history.replaceState(null, "", `#${id}`); } catch { /* ignore */ } };
  // Anything that restarts the page (Reset, a mode switch, a vertical change) leaves only the page in the address, so the remount does not open a card again.
  const clearCardHash = () => { try { window.history.replaceState(null, "", `#${page}`); } catch { /* ignore */ } };
  const switchMode = async (source) => { if (source !== lab.source) clearCardHash(); return lab.switchMode(source); };
  const pickVertical = (v) => { clearCardHash(); lab.setVertical(v); };
  const reset = async () => {
    clearCardHash();
    setForgotten(false);
    window.dispatchEvent(new CustomEvent("q4t:reset"));
    const ok = await lab.reset();
    setResetMsg(ok ? "Reset: the lab clock is at zero, every grant and fetch is gone, the stand-in vault is back up, no preview is open, the last run is cleared and the diagram is back in place." : "Reset failed on the server; the view was reloaded.");
  };
  const onStoryView = (on) => { setStoryOn(on); try { localStorage.setItem(storyKey(STORY_PREFIX), on ? "story" : "demo"); } catch { /* storage blocked: the choice just does not persist */ } };
  // Exit in the Story bar: back to Demo, remembered, and ?story=1 dropped from the address so a reload stays in Demo.
  const leaveStory = () => {
    try { const u = new URL(window.location.href); if (u.searchParams.has("story")) { u.searchParams.delete("story"); window.history.replaceState(null, "", u); } } catch { /* no address to tidy */ }
    onStoryView(false); setToggleKey((k) => k + 1);
  };

  const { source, story, info } = lab;
  const View = PAGES.find((p) => p.id === page).View;
  const openId = (() => { const [p, id] = window.location.hash.replace("#", "").split("/"); return p === "targets" ? id : null; })();
  const say = !story ? [] : page === "targets" ? story.talkTrack.filter((x) => x.id === (story.stories.find((s) => s.target === openId)?.id || "before-you-start")) : story.talkTrack.filter((x) => (PRESENTER_TALK[page] || []).includes(x.id));

  return (
    <div className={`app${presenter ? " app--presenter" : ""}`}>
      <header className="shell-bar">
        <span className="shell-brand">
          <span className="brand-mark" aria-hidden="true">Q4</span>
          <span className="shell-brand__text">
            <h1 className="shell-brand__name">{visible(story?.name || "Q4 Targets LAB")}</h1>
            <span className="shell-brand__tag">7 deck items: 2 in 1.14.0, 5 still targets</span>
          </span>
        </span>
        <TopMenu
          mode={{ value: source === "real" ? "real" : "mock", onChange: switchMode, realAvailable: info ? info.realAvailable === true : false, realHint: info?.realReason || "Real is N/A, locked by design: this lab does not call any product." }}
          vertical={{ value: lab.vertical || story?.vertical || "airlines", onChange: pickVertical, options: story ? story.verticals.map((v) => v.id) : ["airlines"] }}
          theme={{ value: theme, onChange: pickTheme }}
          fontSize={{ value: fontStep, onChange: setFontStep }}
          present={{ active: presenter, onToggle: () => setPresenter((v) => !v), label: "Present (P)" }}
          talkTrack={{ active: talkOpen, onToggle: () => setTalkOpen((v) => !v) }}
          shelf={{ credentials: "same-origin" }}
          help={{ href: "https://github.com/curtismu7/q4-targets-LAB#readme" }}
          version={info?.version ? `v${info.version}` : null}
          onVersion={() => setAboutOpen((v) => !v)}
          onReset={reset}
        >
          <nav className="lab-nav" aria-label="Lab sections">
            {PAGES.map((p) => <a key={p.id} href={`#${p.id}`} aria-current={page === p.id ? "page" : undefined} onClick={(e) => { e.preventDefault(); select(p.id); }}>{p.label}</a>)}
          </nav>
          <span className="lab-story"><StoryToggle key={`${toggleKey}-${storyOn}`} prefix={STORY_PREFIX} onChange={onStoryView} /></span>
        </TopMenu>
      </header>
      <main className="page" id="main">
        {lab.modeError && <Notice tone="error" title="The mode did not change" testId="mode-error-banner">{visible(lab.modeError)}</Notice>}
        {lab.error && (
          <Notice tone="error" title="Could not load the lab" testId="load-error" action={<button type="button" onClick={lab.reload} data-testid="retry">Try again</button>}>
            {visible(lab.error)} Is the server running? Start it, then try again.
          </Notice>
        )}
        {forgotten && (
          <Notice tone="info" title="The server forgot this workspace" testId="workspace-forgotten" action={<button type="button" onClick={() => setForgotten(false)} data-testid="workspace-forgotten-dismiss">Dismiss</button>}>
            The lab was reset to its defaults.
          </Notice>
        )}
        <p className={resetMsg ? "reset-note" : "sr-only"} role="status" aria-live="polite" data-testid="reset-note">{resetMsg}</p>
        {!presenter && <div className="page-head"><p className="head__intro" data-testid="head-intro">{typeof PAGE_INTRO[page] === "function" ? PAGE_INTRO[page](story?.cast) : PAGE_INTRO[page]}</p></div>}
        {presenter && <PresenterSay say={say} heading={null} />}
        <div id={`panel-${page}`}>
          {lab.error && !story ? null : !story || !info || !lab.targets ? <p className="muted" role="status">Loading...</p> : <View key={`${page}-${lab.epoch}`} lab={lab} />}
        </div>
      </main>
      <ModeModal mode={info ? source : null} lines={MODE_LINES} suppress={storyOn} storageKey="q4t-mode" />
      <AboutDialog isOpen={aboutOpen} onClose={() => setAboutOpen(false)} info={info} version={info?.version ? `v${info.version}` : ""} />
      <TalkTrackDialog isOpen={talkOpen} onClose={() => setTalkOpen(false)} talk={(story?.talkTrack ?? []).map((t) => ({ ...t, title: visible(t.title), say: visible(t.say) }))} />
      {storyOn && (
        <StoryBoundary onExit={leaveStory}>
          <Suspense fallback={null}>
            <StoryRoot mode={source || "mock"} ready={Boolean(info && lab.targets && story)} onExit={leaveStory} prefix={STORY_PREFIX} />
          </Suspense>
        </StoryBoundary>
      )}
    </div>
  );
}
