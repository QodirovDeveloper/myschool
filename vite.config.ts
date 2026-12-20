import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import saveHotspots from "./tools/hotspots/plugin.js";

// Port 5173 is the only CORS origin the backend allows: fail instead of moving.
export default defineConfig({
  plugins: [react(), saveHotspots()],
  server: {
    port: 5173,
    strictPort: true,
    // Dev only: page images through this server, so the hotspot tool may read their pixels.
    proxy: { "/media": { target: "https://api.myschool.memortech.uz", changeOrigin: true } },
  },
  preview: { port: 5173, strictPort: true },
  // E-board PCs often run old browsers: build for Chrome 87+ instead of the newest only.
  build: { target: ["chrome87", "edge88", "firefox78", "safari14"] },
});
