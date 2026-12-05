/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  serverExternalPackages: ['@libsql/client'],
  allowedDevOrigins: ['127.0.0.1', 'localhost'],
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
};

export default nextConfig;
