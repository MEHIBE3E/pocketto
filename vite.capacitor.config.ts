import { defineConfig } from "vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";

const rootDir = import.meta.dirname;

export default defineConfig({
  root: path.resolve(rootDir, "capacitor"),
  publicDir: path.resolve(rootDir, "public"),
  envPrefix: ["VITE_"],
  define: {
    "import.meta.env.VITE_POCKETTO_CAPACITOR": JSON.stringify("1"),
  },
  resolve: {
    alias: {
      "@": path.resolve(rootDir, "src"),
      "@/lib/agent": path.resolve(rootDir, "src/lib/agent.capacitor-stub.ts"),
    },
  },
  plugins: [tailwindcss(), viteReact()],
  build: {
    outDir: path.resolve(rootDir, "www"),
    emptyOutDir: true,
    assetsDir: "assets",
    sourcemap: false,
  },
  server: {
    host: "127.0.0.1",
    port: 8090,
    strictPort: true,
  },
});
