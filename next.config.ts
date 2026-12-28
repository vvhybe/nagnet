import type { NextConfig } from "next";

// A static export: every file can be kept by the service worker, so the page opens with no internet at all.
const config: NextConfig = {
  output: "export",
  distDir: process.env.NODE_ENV === "production" ? "dist" : ".next",
  reactStrictMode: true,
};

export default config;
