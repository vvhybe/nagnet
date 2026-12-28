import type { NextConfig } from "next";

// A static export: plain files, which Cloudflare Pages serves for nothing and nobody has to look after.
const config: NextConfig = {
  output: "export",
  distDir: process.env.NODE_ENV === "production" ? "dist" : ".next",
  reactStrictMode: true,
};

export default config;
