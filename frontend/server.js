import express from "express";
import path from "path";
import { fileURLToPath } from "url";

import { createProxyMiddleware } from "http-proxy-middleware";

const app = express();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT || 8080;

const distPath = path.join(__dirname, "dist");


// API PROXY:
// Forward frontend API requests through the same domain.
// This helps avoid cross-site session cookie issues
// when customers log in using different browsers and devices.
const API_TARGET =
  "https://movie-theater-api-ehd3e4epgqeea6ab.switzerlandnorth-01.azurewebsites.net";

app.use(
  createProxyMiddleware({
    pathFilter: "/api",
    target: API_TARGET,
    changeOrigin: true,
  })
);

// Serve static React files
app.use(express.static(distPath));

// React Router fallback
app.use((req, res) => {
  res.sendFile(path.join(distPath, "index.html"));
});

// Start server
app.listen(PORT, "0.0.0.0", () => {
  console.log(`Frontend running on port ${PORT}`);
});