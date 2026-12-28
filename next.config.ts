
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,

  async redirects() {
    return [
      {
        source: "/dashboard",
        destination: "/data-sources",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
