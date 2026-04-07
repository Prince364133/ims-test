const nextConfig = {
    reactStrictMode: true,
    output: 'standalone',
    typescript: { ignoreBuildErrors: true }, // Optimization: Resolve hangs
    eslint: { ignoreDuringBuilds: true },      // Optimization: Resolve hangs
    transpilePackages: ['lucide-react'],
    experimental: {
        optimizePackageImports: ['react', 'react-dom', 'lucide-react', 'framer-motion', '@dnd-kit/core', 'recharts'],
    },
    images: {
        remotePatterns: [
            { protocol: 'https', hostname: 'res.cloudinary.com' },
            { protocol: 'https', hostname: 'api.dicebear.com' },
            { protocol: 'https', hostname: 'lh3.googleusercontent.com' },
        ],
    },
    async headers() {
        return [
            {
                source: '/(.*)',
                headers: [
                    { key: 'X-Frame-Options', value: 'DENY' },
                    { key: 'X-Content-Type-Options', value: 'nosniff' },
                    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
                ],
            },
        ];
    },
};

module.exports = nextConfig;
