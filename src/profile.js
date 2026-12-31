// Provisional local profile. No official API or credentials.
export const profile = {
  id: "playx-offline-canvas-v0",
  maxBytes: 8_000_000,
  maxFiles: 512,
  maxInput: 32_000_000,
  // A place to walk through carries models, textures and ambience. It declares
  // itself in index.html. The limit stays below Cloudflare's 25 MiB per file.
  scene: {
    id: "playx-offline-scene-v0",
    maxBytes: 24_000_000,
    mark: '<meta name="playx:kind" content="scene">',
  },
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
