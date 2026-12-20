import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Port 5173 is the only CORS origin the backend allows: fail instead of moving.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true },
  preview: { port: 5173, strictPort: true },
  // E-board PCs often run old browsers: build for Chrome 87+ instead of the newest only.
  build: { target: ["chrome87", "edge88", "firefox78", "safari14"] },
});
