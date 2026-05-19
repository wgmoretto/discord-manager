/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@discord-manager/ui'],
  experimental: {
    typedRoutes: true,
  },
};

export default nextConfig;
