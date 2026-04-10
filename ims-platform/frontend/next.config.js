const nextConfig = {
    reactStrictMode: true,
    output: 'standalone',
    poweredByHeader: false,
    outputFileTracingRoot: require('path').join(__dirname, '../../'), // Root of IMS-SYSTEM
    experimental: {
        optimizePackageImports: ['lucide-react', 'framer-motion', 'axios'],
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
