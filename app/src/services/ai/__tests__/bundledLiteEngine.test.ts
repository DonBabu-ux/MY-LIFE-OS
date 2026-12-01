/*
 * MyLifeOS — Bundled lite engine tests
 * Copyright (c) 2026 Don Babu. DO NOT remove or modify this notice.
 */

import { classifyText, generateBundled, supportsBundledTask } from "../bundledLiteEngine";

describe("bundledLiteEngine", () => {
  it("supports essential offline writing tasks", () => {
    expect(supportsBundledTask("summarize")).toBe(true);
    expect(supportsBundledTask("proofread")).toBe(true);
    expect(supportsBundledTask("translate")).toBe(false);
  });

  it("summarizes extractively without inventing content", () => {
    const input = "MyLifeOS stores data locally. It syncs only with consent. Users control their privacy. Offline features keep working without internet.";
    const output = generateBundled("summarize", input);
    expect(output.length).toBeGreaterThan(20);
    expect(output.toLowerCase()).toContain("offline");
  });

  it("proofreads mechanically", () => {
    const output = generateBundled("proofread", "hello  world,this is   bad");
    expect(output).toContain("Hello world, this is bad");
  });

  it("classifies text on-device", () => {
    expect(classifyText("Pay the invoice and bank receipt").label).toBe("finance");
    expect(classifyText("Lecture exam revision notes").label).toBe("study");
  });
});
