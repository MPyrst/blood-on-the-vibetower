import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  // Rutas relativas: funciona en https://USUARIO.github.io/REPO/ con cualquier nombre de repo.
  base: "./",
  plugins: [react(), tailwindcss()],
});
