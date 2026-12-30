// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const router = vi.hoisted(() => ({ prefetch: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

import { PracticeHub } from "./PracticeHub";

describe("PracticeHub", () => {
  afterEach(cleanup);

  it("loads the session screen before Start practice is tapped", () => {
    render(<PracticeHub initialCategory="talk-about-yourself" />);

    expect(router.prefetch).toHaveBeenCalledWith(
      expect.stringMatching(/^\/practice\/session\?category=talk-about-yourself&/),
    );
    expect(router.push).not.toHaveBeenCalled();
  });

  it("starts the chosen topic with the chosen times", () => {
    render(<PracticeHub initialCategory="talk-about-yourself" />);
    fireEvent.click(screen.getByRole("button", { name: "Interview practice" }));
    fireEvent.click(screen.getByRole("button", { name: "15 seconds" }));
    fireEvent.click(screen.getByRole("button", { name: "90 seconds" }));
    fireEvent.click(screen.getByRole("button", { name: "Start" }));

    expect(router.push.mock.calls[0][0]).toBe(
      "/practice/session?category=interview-practice&plan=15&speak=90&source=practice",
    );
  });
});
