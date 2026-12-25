import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { BUILTIN_PROVIDER_MODELS, fetchProviderModels } from "./providers.ts";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("fetchProviderModels without an API key", () => {
  it("returns builtin xAI models and does not call api.x.ai", async () => {
    let called = 0;
    globalThis.fetch = (async () => {
      called += 1;
      throw new Error("network should not run");
    }) as typeof fetch;

    const ids = await fetchProviderModels("xai", "");
    assert.equal(called, 0);
    assert.deepEqual(ids, BUILTIN_PROVIDER_MODELS.xai);
  });

  it("returns builtin provider models without a network call when the key is missing", async () => {
    let called = 0;
    globalThis.fetch = (async () => {
      called += 1;
      throw new Error("network should not run");
    }) as typeof fetch;

    const ids = await fetchProviderModels("openai", "   ");
    assert.equal(called, 0);
    assert.deepEqual(ids, BUILTIN_PROVIDER_MODELS.openai);
  });
});
