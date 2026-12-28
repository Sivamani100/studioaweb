import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "kolloiiwdphlutroydiw.supabase.co",
      },
    ],
  },
};

export default nextConfig;
