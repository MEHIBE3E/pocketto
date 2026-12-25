import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { mapVoiceError, shouldRestartContinuousListen, voiceErrorKind } from "./voice-errors.ts";

describe("mapVoiceError", () => {
  it("maps permission failures to PERMISSION_DENIED", () => {
    assert.equal(mapVoiceError("not-allowed"), "PERMISSION_DENIED");
    assert.equal(mapVoiceError("PERMISSION_DENIED"), "PERMISSION_DENIED");
    assert.equal(mapVoiceError(9), "PERMISSION_DENIED");
  });

  it("maps missing speech services to NO_SPEECH_SERVICE", () => {
    assert.equal(mapVoiceError("unsupported"), "NO_SPEECH_SERVICE");
    assert.equal(mapVoiceError("service-not-allowed"), "NO_SPEECH_SERVICE");
    assert.equal(mapVoiceError("NO_SPEECH_SERVICE"), "NO_SPEECH_SERVICE");
  });

  it("maps empty recognition, network, and cancel codes", () => {
    assert.equal(mapVoiceError("no-speech"), "NO_MATCH");
    assert.equal(mapVoiceError("NO_MATCH"), "NO_MATCH");
    assert.equal(mapVoiceError("network"), "NETWORK_ERROR");
    assert.equal(mapVoiceError("NETWORK_ERROR"), "NETWORK_ERROR");
    assert.equal(mapVoiceError("aborted"), "CANCELLED");
    assert.equal(mapVoiceError("CANCELLED"), "CANCELLED");
  });
});

describe("voiceErrorKind", () => {
  it("classifies banner-worthy microphone and speech-service errors", () => {
    assert.equal(voiceErrorKind("PERMISSION_DENIED"), "mic");
    assert.equal(voiceErrorKind("NO_SPEECH_SERVICE"), "speech");
    assert.equal(voiceErrorKind("NO_MATCH"), "other");
  });
});

describe("shouldRestartContinuousListen", () => {
  it("restarts only after NO_MATCH, not after CANCELLED", () => {
    assert.equal(shouldRestartContinuousListen("NO_MATCH"), true);
    assert.equal(shouldRestartContinuousListen("CANCELLED"), false);
    assert.equal(shouldRestartContinuousListen("PERMISSION_DENIED"), false);
  });
});
