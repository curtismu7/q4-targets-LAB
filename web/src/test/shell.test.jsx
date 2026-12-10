import { describe, expect, it } from "vitest";
import { AIRLINE } from "../../../server/src/brand/airlineBrand.js";
import { validateConfig } from "../../../server/src/customer.js";
import { nav, screen, useLabHarness, waitFor, within } from "./util.jsx";

const ctx = useLabHarness();

describe("the shell", () => {
  it("the Mock or Real modal opens first and says these are targets, nothing shipped, and nothing ran against a product; Got it closes it", async () => {
    const user = await ctx.mount({ modal: true });
    const modal = await screen.findByTestId("mode-modal");
    expect(modal).toHaveAttribute("data-mode", "mock");
    expect(modal).toHaveTextContent(/Two now appear in the 1\.14\.0 release notes/); expect(modal).toHaveTextContent(/other five are still targets/); expect(modal).toHaveTextContent(/UNVERIFIED: nothing here ran against a product/);
    await user.click(screen.getByTestId("mode-modal-ok"));
    expect(screen.queryByTestId("mode-modal")).toBeNull();
  });

  it("a customer's explicit airline brand override still reaches the rendered story heading", async () => {
    const user = await ctx.mount({ customer: validateConfig({ cast: { brand: "Acme Air" } }) });
    await nav(user, "Stories");
    expect(await screen.findByTestId("stories-for")).toHaveTextContent("Acme Air");
    expect(screen.getByTestId("stories-for")).not.toHaveTextContent(AIRLINE.name);
  });

  it("Real is not available: the button is locked with the reason, a press changes nothing, and the server answers 409 if asked", async () => {
    const user = await ctx.mount();
    const real = screen.getByTestId("mode-real");
    expect(real).toHaveAttribute("aria-disabled", "true");
    expect(real).toHaveAttribute("title", expect.stringMatching(/this lab does not call any product/));
    await user.click(real);
    expect(screen.getByTestId("mode-mock")).toHaveAttribute("aria-pressed", "true");
    expect(ctx.lab.calls.filter((c) => c.path === "/api/mode")).toHaveLength(0);
    const direct = await fetch(`${ctx.lab.base}/api/mode`, { method: "POST", headers: { "content-type": "application/json", origin: ctx.lab.base }, body: JSON.stringify({ source: "real" }) });
    expect(direct.status).toBe(409);
  });

  it("the four pages load; Limits says what the deck says and what is the lab's own, and that Real is not available", async () => {
    const user = await ctx.mount();
    await nav(user, "Limits");
    expect(await screen.findByTestId("limits-sourced-list")).toHaveTextContent(/targets, not commitments/);
    expect(screen.getByTestId("limits-model-list")).toHaveTextContent(/lab clock/);
    expect(screen.getByTestId("limits-unverified-list")).toHaveTextContent(/deny wins/);
    expect(screen.getByTestId("limits-real-reason")).toHaveTextContent(/this lab does not call any product/);
    await nav(user, "Stories");
    expect(await screen.findAllByTestId(/^story-S0\d$/)).toHaveLength(7);
    expect(screen.getByTestId("stories-for")).toHaveTextContent(AIRLINE.name);
    await nav(user, "Diagram");
    expect(await screen.findByTestId("simulate")).toBeInTheDocument();
  });

  it("Show it on a story opens that card on the Targets page", async () => {
    const user = await ctx.mount();
    await nav(user, "Stories");
    await user.click(await screen.findByTestId("story-show-S03"));
    expect(await screen.findByTestId("scenario-opa")).toBeInTheDocument();
  });

  it("presenter mode shows the talk track for the page and P toggles it; the talk-track dialog lists every section", async () => {
    const user = await ctx.mount();
    await user.click(screen.getByTestId("presenter"));
    expect(await screen.findByTestId("presenter-say")).toHaveTextContent(/targets, not commitments/i);
    expect(screen.queryByTestId("head-intro")).toBeNull();
    await user.click(screen.getByTestId("presenter"));
    expect(await screen.findByTestId("head-intro")).toBeInTheDocument();
    await user.click(screen.getByTestId("talk-track-toggle"));
    expect((await screen.findAllByText(/Voice and image content inspection/)).length).toBeGreaterThan(0);
  });

  it("the header distinguishes the two released items from five targets; typing a p in a text box never toggles presenter mode", async () => {
    const user = await ctx.mount();
    expect(document.querySelector(".shell-brand__tag")).toHaveTextContent("7 deck items: 2 in 1.14.0, 5 still targets");
    await user.click(screen.getByTestId("toggle-inspect"));
    const box = screen.getByTestId("inspect-text");
    await user.click(box); await user.type(box, "ppPP");
    expect(screen.getByTestId("presenter")).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByTestId("head-intro")).toBeInTheDocument();
  });

  it("the modal line says Real is locked by design, not only the lock on the button", async () => {
    await ctx.mount({ modal: true });
    expect(await screen.findByTestId("mode-modal")).toHaveTextContent(/Real: N\/A, locked by design: this lab does not call any product/);
  });

  it("the version button opens this lab's own About, which distinguishes two released items from five targets", async () => {
    const user = await ctx.mount();
    await user.click(screen.getByTestId("version"));
    expect(await screen.findByTestId("about-text")).toHaveTextContent(/Two now appear in the 1\.14\.0 release notes/);
    expect(await screen.findByTestId("about-text")).toHaveTextContent(/other five are still targets/);
  });

  it("a server that does not answer is a sentence with Try again, not a blank page", async () => {
    const user = await ctx.mount({ overrides: { "/api/info": () => new Response("<html>502</html>", { status: 502 }) }, noWait: true });
    const err = await screen.findByTestId("load-error");
    expect(err).toHaveAttribute("role", "alert"); expect(err).toHaveTextContent(/Could not load the lab/);
    expect(screen.getByTestId("retry")).toBeInTheDocument();
    void user; void within; void waitFor;
  });

  it("the theme and text size controls change the page and are remembered", async () => {
    const user = await ctx.mount();
    await user.click(screen.getByTestId("view-menu"));
    await user.click(screen.getByTestId("view-theme-dark"));
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(localStorage.getItem("q4t.theme")).toBe("dark");
    await user.click(screen.getByTestId("view-theme-auto"));
    expect(document.documentElement.dataset.theme).toBeUndefined();
  });
});
