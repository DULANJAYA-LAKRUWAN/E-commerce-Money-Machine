/** @type {import('next').NextConfig} */
const nextConfig = {
    serverExternalPackages: ['bullmq', 'ioredis'],
    experimental: {
        after: true,
    }
};
export default nextConfig;
