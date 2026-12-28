// Provisional local profile. No official API or credentials.
export const profile = {
  id: "playx-offline-canvas-v0",
  maxBytes: 8_000_000,
  maxFiles: 512,
  maxInput: 16_000_000,
  entry: "index.html",
  network: [
    "fetch",
    "XMLHttpRequest",
    "WebSocket",
    "EventSource",
    "sendBeacon",
    "WebTransport",
    "RTCPeerConnection",
    "Worker",
    "SharedWorker",
  ],
};
