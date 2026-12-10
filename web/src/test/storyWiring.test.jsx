import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { createHost, buildSteps, readVerdict } from "../storyWiring.js";
import { STEPS } from "../storyScript.js";
import { RUN_END, RUN_START, announce } from "../targets/announce.js";
import { useLabHarness, userEvent } from "./util.jsx";

afterEach(cleanup);

describe("story host", () => {
  it("counts one run per announce, ends it with ok, and waits for the page to draw before it says the run is done", async () => {
    vi.useFakeTimers();
    const host = createHost();
    const m = host.mark();
    expect(host.runInFlight()).toBe(false);
    window.dispatchEvent(new CustomEvent(RUN_START));
    expect(host.runInFlight()).toBe(true); expect(host.runStarted(m)).toBe(true);
    const done = host.waitForRun(m, 5000);
    window.dispatchEvent(new CustomEvent(RUN_END, { detail: { ok: true } }));
    await vi.advanceTimersByTimeAsync(400);
    await expect(done).resolves.toEqual({ ok: true });
    expect(host.runInFlight()).toBe(false);
    host.dispose(); vi.useRealTimers();
  });

  it("a failed request ends the wait with a reason, a Reset ends it too, and a timeout does not hang", async () => {
    vi.useFakeTimers();
    const host = createHost();
    let m = host.mark(); window.dispatchEvent(new CustomEvent(RUN_START));
    let p = host.waitForRun(m, 5000); window.dispatchEvent(new CustomEvent(RUN_END, { detail: { ok: false } }));
    expect((await p).ok).toBe(false);
    m = host.mark(); p = host.waitForRun(m, 5000); window.dispatchEvent(new CustomEvent("q4t:reset"));
    expect((await p).reason).toMatch(/reset/);
    m = host.mark(); p = host.waitForRun(m, 1000); await vi.advanceTimersByTimeAsync(1100);
    expect((await p).reason).toMatch(/did not finish in time/);
    host.dispose(); vi.useRealTimers();
  });

  it("announce fires exactly one start and one end around a whole sequence, and an error still ends the run", async () => {
    const seen = [];
    const on = (e) => seen.push(e.type); window.addEventListener(RUN_START, on); window.addEventListener(RUN_END, on);
    await announce(async () => { await Promise.resolve(); return { ok: true }; });
    await expect(announce(async () => { throw new Error("x"); })).rejects.toThrow();
    window.removeEventListener(RUN_START, on); window.removeEventListener(RUN_END, on);
    expect(seen).toEqual([RUN_START, RUN_END, RUN_START, RUN_END]);
  });

  it("Play for me presses the card's own run button with a script-made (untrusted) click, and refuses a missing or disabled one", () => {
    document.body.innerHTML = '<button data-testid="run-vault">Fetch</button><button data-testid="run-opa" disabled>Decide</button>';
    const host = createHost();
    const seen = []; document.querySelector("[data-testid=run-vault]").addEventListener("click", (e) => seen.push(e.isTrusted));
    host.send({ prompt: { press: "[data-testid=run-vault]" } });
    expect(seen).toEqual([false]);
    expect(() => host.send({ prompt: { press: "[data-testid=run-opa]" } })).toThrow(/not available/);
    expect(() => host.send({ prompt: { press: "[data-testid=nope]" } })).toThrow(/not available/);
    host.dispose(); document.body.innerHTML = "";
  });
});

describe("story steps", () => {
  it("every intro step opens its card and is the prompt that presses the card's button, every run step reads the verdict word from the page", () => {
    const opened = [];
    const host = { openCard: (id) => { opened.push(id); } };
    const steps = buildSteps({ host });
    expect(steps.length).toBe(STEPS.length);
    for (const s of steps.filter((x) => x.key.endsWith("_intro"))) { s.before(); }
    expect(opened).toEqual(["jit", "vault", "opa", "cloud", "edr", "graphql", "inspect"]);
    document.body.innerHTML = '<span data-testid="verdict-word-jit"> REFUSED </span>';
    expect(steps.find((s) => s.key === "opa_intro").prompt.press).toBe("[data-testid=run-opa]");
    const run = steps.find((s) => s.key === "jit_run");
    expect(run.live()).toEqual({ verdict: "REFUSED" });
    expect(steps.find((s) => s.key === "graphql_run").target).toBe("[data-testid=verdict-graphql]");
    expect(readVerdict("vault")).toBeUndefined();
    document.body.innerHTML = "";
  });
});

const ctx = useLabHarness();
describe("story in the page", () => {
  it("the Demo | Story toggle is in the header, Demo is the default and shows no Story bar; the Real-or-mock modal does not cover Story", async () => {
    const user = await ctx.mount({ modal: true });
    expect(screen.getByTestId("story-toggle-demo")).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByTestId("story-bar")).toBeNull();
    await user.click(screen.getByTestId("mode-modal-ok"));
    await user.click(screen.getByTestId("story-toggle-story"));
    expect(await screen.findByTestId("story-bar")).toBeInTheDocument();
    expect(screen.queryByTestId("mode-modal")).toBeNull();
    await waitFor(() => expect(document.documentElement.classList.contains("story-on")).toBe(true));
    await user.click(screen.getByTestId("story-toggle-demo"));
    await waitFor(() => expect(screen.queryByTestId("story-bar")).toBeNull());
  });

  it("GraphQL shows its result bubble after the run, anchored to the surviving verdict", { timeout: 45000 }, async () => {
    const user = await ctx.mount();
    await user.click(screen.getByTestId("story-toggle-story"));
    await screen.findByTestId("story-bar");
    const next = async () => {
      await waitFor(() => expect(screen.getByTestId("story-next")).toBeEnabled());
      await user.click(screen.getByTestId("story-next"));
      await waitFor(() => expect(screen.getByTestId("story-msg")).toHaveTextContent(/Your turn: press the highlighted button|\d+ of \d+/));
    };
    for (const [index, id] of ["jit", "vault", "opa", "cloud", "edr"].entries()) {
      if (screen.queryByTestId(`toggle-${id}`)?.getAttribute("aria-expanded") !== "true") await user.click(screen.getByTestId(`toggle-${id}`));
      await screen.findByTestId(`run-${id}`, {}, { timeout: 10000 });
      await user.click(screen.getByTestId(`run-${id}`));
      await waitFor(() => expect(screen.getByTestId(`verdict-word-${id}`)).toBeInTheDocument());
      await next();
      // From the second card the run was pressed before Next: its already-drawn verdict is shown immediately, then one more Next opens the next card.
      if (index > 0) await next();
    }
    if (screen.queryByTestId("toggle-graphql")?.getAttribute("aria-expanded") !== "true") await user.click(screen.getByTestId("toggle-graphql"));
    await screen.findByTestId("run-graphql");
    await user.click(screen.getByTestId("run-graphql"));
    await waitFor(() => expect(screen.getByTestId("verdict-word-graphql")).toHaveTextContent("ALLOWED"));
    await waitFor(() => expect(screen.getByTestId("story-next")).toBeEnabled(), { timeout: 10000 });
    await user.click(screen.getByTestId("story-next"));
    await waitFor(() => {
      expect(document.querySelector(".story-bub")).toHaveTextContent("A denied field refuses the whole document");
      expect(document.querySelector(".story-bub")).toHaveTextContent("ALLOWED");
      expect(document.querySelector('[data-testid="verdict-graphql"]')).toBeInTheDocument();
    });
    expect(document.querySelector(".story-hl")).toBeInTheDocument();
    expect(screen.queryByTestId("story-warn")).toBeNull();
  });
});
void render; void userEvent;
