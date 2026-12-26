// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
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
});
