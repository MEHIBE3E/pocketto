import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DEFAULT_MODELS, migrateGeminiModel } from "./providers.ts";

describe("migrateGeminiModel", () => {
  it("uses gemini-3.5-flash-lite as the Gemini default", () => {
    assert.equal(DEFAULT_MODELS.gemini, "gemini-3.5-flash-lite");
  });

  it("migrates retired gemini-2.0-flash to the new default", () => {
    assert.equal(migrateGeminiModel("gemini-2.0-flash"), "gemini-3.5-flash-lite");
  });

  it("migrates gemini-1.5 family ids to the new default", () => {
    assert.equal(migrateGeminiModel("gemini-1.5-flash"), "gemini-3.5-flash-lite");
    assert.equal(migrateGeminiModel("gemini-1.5-pro"), "gemini-3.5-flash-lite");
    assert.equal(migrateGeminiModel("gemini-1.5-flash-latest"), "gemini-3.5-flash-lite");
  });

  it("keeps current Gemini ids unchanged", () => {
    assert.equal(migrateGeminiModel("gemini-3.5-flash-lite"), "gemini-3.5-flash-lite");
    assert.equal(migrateGeminiModel("gemini-3.8-flash"), "gemini-3.8-flash");
    assert.equal(migrateGeminiModel("gemini-2.5-flash"), "gemini-2.5-flash");
  });
});
