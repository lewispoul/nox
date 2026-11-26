import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  define: {
    global: "globalThis",
  },
  plugins: [react()],
  server: { host: "127.0.0.1", port: 3000 },
});
