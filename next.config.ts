import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    resolveAlias: {
      // The Word engine can also run on a server and mentions these; browsers don't have them.
      fs: { browser: "./utils/emptyModule.ts" },
      "fs/promises": { browser: "./utils/emptyModule.ts" },
    },
  },
};

export default nextConfig;
