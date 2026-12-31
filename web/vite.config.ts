import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// GitHub Pages（https://gs1068.github.io/zmk-config-korobar/）に置く。 手元では VITE_BASE=/ で動かす
export default defineConfig({
  base: process.env.VITE_BASE ?? "/zmk-config-korobar/",
  plugins: [react()],
});
