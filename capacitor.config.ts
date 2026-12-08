import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "app.pocketto",
  appName: "Pocketto",
  webDir: "www",
  // Local assets only — no remote server URL.
  server: {
    androidScheme: "https",
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;
