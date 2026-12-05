// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

const mocks = vi.hoisted(() => ({ pathname: "/home" }));

vi.mock("next/navigation", () => ({ usePathname: () => mocks.pathname }));
vi.mock("next/link", () => ({
  default: ({ children, ...props }: React.ComponentProps<"a">) => <a {...props}>{children}</a>,
}));

import { BottomNav } from "./BottomNav";

afterEach(cleanup);

describe("BottomNav", () => {
  it("puts Practice right after Home", () => {
    render(<BottomNav />);

    const labels = screen.getAllByRole("link").map((link) => link.textContent);
    expect(labels).toEqual(["Home", "Practice", "Progress", "Profile"]);
  });

  it.each([
    ["/progress/attempt/attempt-1", "Progress"],
    ["/settings", "Profile"],
    ["/practice", "Practice"],
  ])("highlights the right tab on %s", (pathname, label) => {
    mocks.pathname = pathname;
    render(<BottomNav />);

    expect(screen.getByRole("link", { current: "page" }).textContent).toBe(label);
  });
});
