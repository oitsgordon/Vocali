// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Mascot, type MascotMood } from "@/components/brand/Mascot";
import { CELEBRATION_PIECES, Celebration } from "@/components/brand/Celebration";

afterEach(cleanup);

describe("Mascot", () => {
  it("is hidden from screen readers when it has no label", () => {
    const { container } = render(<Mascot />);
    const root = container.firstElementChild as HTMLElement;

    expect(root.getAttribute("aria-hidden")).toBe("true");
    expect(root.getAttribute("role")).toBeNull();
    expect(root.dataset.mood).toBe("idle");
  });

  it("exposes an accessible name when labelled", () => {
    render(<Mascot label="Vo is listening" mood="listening" />);

    expect(screen.getByRole("img", { name: "Vo is listening" })).toBeTruthy();
  });

  it.each<[MascotMood, string]>([
    ["thinking", ".vocali-mascot-dot"],
    ["listening", ".vocali-mascot-waves"],
    ["celebrating", ".vocali-mascot-sparkles"],
  ])("draws the %s extras", (mood, selector) => {
    const { container } = render(<Mascot mood={mood} />);

    expect(container.querySelector(selector)).not.toBeNull();
  });

  it("keeps the listening level between 0 and 1", () => {
    const { container } = render(<Mascot mood="listening" level={4} />);
    const waves = container.querySelector(".vocali-mascot-waves") as SVGGElement;

    expect(waves.style.getPropertyValue("--vocali-wave-level")).toBe("1");
  });

  it("applies the requested size", () => {
    const { container } = render(<Mascot size="5rem" />);
    const root = container.firstElementChild as HTMLElement;

    expect(root.style.width).toBe("5rem");
    expect(root.style.height).toBe("5rem");
  });
});

describe("Celebration", () => {
  it("renders a fixed, decorative set of confetti pieces", () => {
    const { container } = render(<Celebration />);
    const root = container.firstElementChild as HTMLElement;

    expect(root.getAttribute("aria-hidden")).toBe("true");
    expect(root.querySelectorAll(".vocali-confetti")).toHaveLength(CELEBRATION_PIECES.length);
  });
});
