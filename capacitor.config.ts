import type { CapacitorConfig } from "@capacitor/cli";

// Set POCKETTO_START_URL to your stable HTTPS deploy before building the AAB.
const startUrl = process.env.POCKETTO_START_URL || "https://example.invalid";

const config: CapacitorConfig = {
  appId: "app.pocketto",
  appName: "Pocketto",
  webDir: "www",
  server: {
    url: startUrl,
    cleartext: false,
    allowNavigation: ["*.tmp.now", "*.vercel.app", "localhost", "127.0.0.1"],
  },
  android: {
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
    },
  },
};

export default config;
