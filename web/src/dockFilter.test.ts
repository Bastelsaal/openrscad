import { describe, it, expect } from "vitest";
import { filterObjects, filterParams, matchesQuery } from "./dockFilter";
import type { Param } from "./customizer";

const param = (
  name: string,
  group = "",
  description: string | null = null,
): Param => ({
  name,
  group,
  description,
  type: "number",
  value: 1,
  control: { kind: "number" },
});

describe("matchesQuery", () => {
  it("matches everything for an empty or blank query", () => {
    expect(matchesQuery("", ["x"])).toBe(true);
    expect(matchesQuery("   ", [null])).toBe(true);
  });

  it("ignores case and accents", () => {
    expect(matchesQuery("HOHE", ["Höhe"])).toBe(true);
    expect(matchesQuery("höhe", ["hohe"])).toBe(true);
  });

  it("needs every word, in any order and across texts", () => {
    expect(matchesQuery("wall lid", ["lid_wall"])).toBe(true);
    expect(matchesQuery("lid wall", ["wall", null, "Lid"])).toBe(true);
    expect(matchesQuery("lid base", ["lid_wall"])).toBe(false);
  });

  it("does not match a word across two texts", () => {
    expect(matchesQuery("ab", ["a", "b"])).toBe(false);
  });

  it("takes regex characters literally", () => {
    expect(matchesQuery("cube([", ["cube([10, 20])"])).toBe(true);
    expect(matchesQuery(".*", ["anything"])).toBe(false);
  });
});

describe("filterParams", () => {
  const params = [
    param("wall", "Box", "Thickness of the walls"),
    param("lid_height", "Lid"),
    param("screw_d", "Lid", "Screw diameter"),
  ];
  const names = (q: string) => filterParams(params, q).map((p) => p.name);

  it("finds by name even when a description is the visible label", () => {
    expect(names("screw_d")).toEqual(["screw_d"]);
  });

  it("finds by description and by group, keeping source order", () => {
    expect(names("thickness")).toEqual(["wall"]);
    expect(names("lid")).toEqual(["lid_height", "screw_d"]);
  });

  it("returns nothing when nothing matches", () => {
    expect(names("gear")).toEqual([]);
  });
});

describe("filterObjects", () => {
  it("filters rows by their source label", () => {
    const row = (label: string) => ({
      span: [0, 1] as [number, number],
      label,
      triangles: 12,
      start: 0,
    });
    const rows = [row("cube([10, 20, 30]);"), row("sphere(r = 4);")];
    expect(filterObjects(rows, "sphere").map((r) => r.label)).toEqual([
      "sphere(r = 4);",
    ]);
    expect(filterObjects(rows, "")).toHaveLength(2);
  });
});
