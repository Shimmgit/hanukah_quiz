import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // מאפשרים לטלפונים ברשת הבית לטעון את קבצי הפיתוח
  allowedDevOrigins: ["*.local", "10.100.102.7", "172.22.0.1", "192.168.*.*"],
};

export default nextConfig;
