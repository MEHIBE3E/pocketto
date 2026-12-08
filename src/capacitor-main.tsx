import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AuthProvider } from "@/lib/auth/provider";
import { LocaleHtml } from "@/components/locale-html";
import { ThemeHtml } from "@/components/theme-html";
import { Shell } from "@/components/shell";
import { ensureBridge } from "@/lib/bridge";
import "@/styles.css";

ensureBridge();

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root");

createRoot(root).render(
  <StrictMode>
    <AuthProvider>
      <LocaleHtml />
      <ThemeHtml />
      <Shell />
    </AuthProvider>
  </StrictMode>,
);
