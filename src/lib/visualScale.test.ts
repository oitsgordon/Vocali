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

describe("readable colour", () => {
  // Conditional classes inside ${...} are separate strings, so read them apart.
  const classStringsIn = (file: string) =>
    (readFileSync(file, "utf8").match(/"[^"\n]*"|`[^`]*`/g) ?? []).flatMap((value) => [
      value.replace(/\$\{[^}]*\}/g, " "),
      ...(value.startsWith("`") ? value.match(/"[^"\n]*"/g) ?? [] : []),
    ]);
  const has = (value: string, name: string) => value.replace(/["`]/g, " ").split(/\s+/).includes(name);

  it("keeps white text off bright orange and bright teal", () => {
    const offenders = files.flatMap((file) =>
      classStringsIn(file)
        .filter((value) => has(value, "text-white") && (has(value, "bg-vocali-orange") || has(value, "bg-vocali-teal")))
        .map((value) => `${file}: ${value.slice(0, 80)}`),
    );
    expect(offenders).toEqual([]);
  });

  it("uses the shared icon line weight", () => {
    const offenders = files.filter((file) => /<[A-Z]\w* [^>]*strokeWidth=/.test(readFileSync(file, "utf8")));
    expect(offenders).toEqual([]);
  });
});

describe("type weight", () => {
  const headlineSize = /(^|[\s:"`])text-(xl|2xl|3xl|4xl|5xl|6xl|\[clamp\(|\[(1\.[3-9]|[2-9])[0-9.]*rem\])/;
  const filledButton = /(^|[\s"`])bg-vocali-(orange|teal|teal-ink|teal-deep|danger)(\s|$)/;

  it("keeps the heaviest weight for headlines and filled buttons", () => {
    const offenders = files.flatMap((file) => {
      const source = readFileSync(file, "utf8");
      const classStrings = source.match(/"[^"\n]*font-black[^"\n]*"|`[^`\n]*font-black[^`\n]*`/g) ?? [];
      return classStrings
        .filter((value) => !headlineSize.test(value))
        .filter((value) => !(filledButton.test(value) && value.includes(value.includes("bg-vocali-orange") ? "text-vocali-teal-deep" : "text-white")))
        .filter((value) => !/<h[12]\b[^>]*$/.test(source.slice(Math.max(0, source.indexOf(value) - 300), source.indexOf(value))))
        .map((value) => `${file}: ${value.slice(0, 80)}`);
    });
    expect(offenders).toEqual([]);
  });
});

describe("typography", () => {
  const filledButton = /(^|[\s"`])bg-vocali-(orange|teal|teal-ink|teal-deep|danger)(\s|$)/;

  it("sets headlines in the display serif and keeps heavy sans for filled buttons only", () => {
    const offenders = files.flatMap((file) => {
      const source = readFileSync(file, "utf8");
      const classStrings = source.match(/"[^"\n]*font-black[^"\n]*"|`[^`\n]*font-black[^`\n]*`/g) ?? [];
      return classStrings
        .filter((value) => !(filledButton.test(value) && value.includes(value.includes("bg-vocali-orange") ? "text-vocali-teal-deep" : "text-white")))
        .map((value) => `${file}: ${value.slice(0, 80)}`);
    });
    expect(offenders).toEqual([]);
  });

  it("does not squeeze the display serif with tight sans tracking", () => {
    const offenders = files.flatMap((file) => {
      const source = readFileSync(file, "utf8");
      const classStrings = source.match(/"[^"\n]*font-display[^"\n]*"|`[^`\n]*font-display[^`\n]*`/g) ?? [];
      return classStrings
        .filter((value) => /tracking-(\[-|tight)/.test(value))
        .map((value) => `${file}: ${value.slice(0, 80)}`);
    });
    expect(offenders).toEqual([]);
  });
});
