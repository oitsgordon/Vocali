// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { PageTransition, navBack, navForward, navTab } from "./PageTransition";

describe("PageTransition", () => {
  it("renders the page even where React has no ViewTransition", () => {
    render(<PageTransition><p>Home</p></PageTransition>);
    expect(screen.getByText("Home")).toBeTruthy();
  });

  it("names one transition type per direction", () => {
    expect([navForward, navBack, navTab]).toEqual([["nav-forward"], ["nav-back"], ["nav-tab"]]);
  });
});
