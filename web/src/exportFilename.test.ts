import { describe, it, expect } from "vitest";
import { exportFileName } from "./exportFilename";

describe("exportFileName", () => {
  it("falls back when the script sets nothing usable", () => {
    expect(exportFileName("", "stl")).toBe("openrscad.stl");
    expect(exportFileName("  ", "stl")).toBe("openrscad.stl");
    expect(exportFileName("..", "stl")).toBe("openrscad.stl");
    expect(exportFileName("", "zip", "frames")).toBe("frames.zip");
  });

  it("uses the script's name and keeps ordinary characters", () => {
    expect(exportFileName("box_20mm", "3mf")).toBe("box_20mm.3mf");
    expect(exportFileName("Gehäuse v1.5 (links)", "stl")).toBe(
      "Gehäuse v1.5 (links).stl",
    );
  });

  it("replaces an export extension instead of doubling it", () => {
    expect(exportFileName("box.stl", "stl")).toBe("box.stl");
    expect(exportFileName("box.STL", "3mf")).toBe("box.3mf");
  });

  it("cannot leave the target folder", () => {
    expect(exportFileName("../../etc/passwd", "stl")).toBe(
      "_.._etc_passwd.stl",
    );
    expect(exportFileName("/tmp/x", "stl")).toBe("_tmp_x.stl");
    expect(exportFileName("C:\\x", "stl")).toBe("C__x.stl");
  });

  it("drops control and bidi characters", () => {
    expect(exportFileName("a\u0000b\nc", "stl")).toBe("abc.stl");
    expect(exportFileName("x\u202egpj", "stl")).toBe("xgpj.stl");
  });

  it("avoids hidden files, trailing dots and Windows device names", () => {
    expect(exportFileName(".hidden", "stl")).toBe("hidden.stl");
    expect(exportFileName("box. .", "stl")).toBe("box.stl");
    expect(exportFileName("CON", "stl")).toBe("_CON.stl");
    expect(exportFileName("nul.txt", "stl")).toBe("_nul.txt.stl");
    expect(exportFileName("console", "stl")).toBe("console.stl");
  });

  it("caps the length in bytes without splitting a character", () => {
    const name = exportFileName("ä".repeat(500), "stl");
    expect(name).toBe(`${"ä".repeat(100)}.stl`);
  });
});
