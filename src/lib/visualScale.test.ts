import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function listTsxFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return listTsxFiles(path);
    return path.endsWith(".tsx") ? [path] : [];
  });
}

const files = listTsxFiles(join(process.cwd(), "src"));

describe("shared visual scale", () => {
  it("uses the shared corner radii instead of one-off rem values", () => {
    const offenders = files.filter((file) => /rounded(-[trbl]{1,2})?-\[[0-9.]+rem\]/.test(readFileSync(file, "utf8")));
    expect(offenders).toEqual([]);
  });

  it("uses the shared orange button shadow", () => {
    const offenders = files.filter((file) => /shadow-\[0_14px_\d+px_rgb\(255_122_26/.test(readFileSync(file, "utf8")));
    expect(offenders).toEqual([]);
  });
});
