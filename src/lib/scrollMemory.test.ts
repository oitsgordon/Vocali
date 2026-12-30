import { expect, it } from "vitest";
import { markBackTo, rememberScroll, takeScrollFor } from "./scrollMemory";

it("restores the position only when going back", () => {
  rememberScroll("/progress", 420);
  expect(takeScrollFor("/progress")).toBeNull();

  markBackTo("/progress?from=attempt");
  expect(takeScrollFor("/progress")).toBe(420);
  expect(takeScrollFor("/progress")).toBeNull();
});

it("starts at the top for a screen it has not seen, and forgets unused marks", () => {
  markBackTo("/settings");
  expect(takeScrollFor("/settings")).toBe(0);

  markBackTo("/profile");
  expect(takeScrollFor("/home")).toBeNull();
  expect(takeScrollFor("/profile")).toBeNull();
});
