const { PHASE_PRODUCTION_BUILD } = require('next/constants');

const { withSentryConfig } = require("@sentry/nextjs");

/** @type {import('next').NextConfig} */
const nextConfig = (phase) => {
    const isBuild = phase === PHASE_PRODUCTION_BUILD;

    const config = {
        reactStrictMode: true,
        poweredByHeader: false,
        logging: {
            fetches: {
                fullUrl: true,
            },
        },
        // outputFileTracingRoot removed to avoid deep scan on OneDrive
        env: {
            NEXT_PHASE: phase,
        },
        typescript: {
            ignoreBuildErrors: true,
        },
        eslint: {
            ignoreDuringBuilds: true,
        },
        webpack: (config, { isServer }) => {
            config.optimization.minimize = false; // Disable minification to check if Terser/SWC is hanging
            if (!isServer) {
                config.resolve.fallback = { ...config.resolve.fallback, fs: false, net: false, tls: false };
            }
            // ROOT CAUSE FIX: Direct alias to top-level proxy-from-env (v1.1.0)
            // ensuring we use the CJS index.js and avoid any ESM mismatches.
            config.resolve.alias['proxy-from-env'] = require('path').resolve(
                __dirname,
                'node_modules/proxy-from-env/index.js'
            );
            return config;
        },
        images: {
            remotePatterns: [
                { protocol: 'https', hostname: 'res.cloudinary.com' },
                { protocol: 'https', hostname: 'api.dicebear.com' },
                { protocol: 'https', hostname: 'lh3.googleusercontent.com' },
            ],
        },
        // Only add headers if not in build phase to be super safe
        async headers() {
            if (isBuild) return [];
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

    return config;
};

module.exports = withSentryConfig(
    nextConfig,
    {
        // For all available options, see:
        // https://github.com/getsentry/sentry-webpack-plugin#options

        // Suppresses source map uploading logs during bundling
        silent: true,
        org: "z-snappy-pro",
        project: "javascript-nextjs",
    },
    {
        // For all available options, see:
        // https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/#use-hidden-source-map

        // Upload a larger set of source maps for prettier stack traces (increases build time)
        widenClientFileUpload: true,

        // Transpiles SDK to be compatible with IE11 (increases bundle size)
        transpileClientSDK: true,

        // Routes browser requests to Sentry through a Next.js rewrite to circumvent ad-blockers (increases server load)
        tunnelRoute: "/monitoring",

        // Hides source maps from generated client bundles
        hideSourceMaps: true,

        // Automatically tree-shake Sentry logger statements to reduce bundle size
        disableLogger: true,

        // Enables automatic instrumentation of Vercel Cron Monitors.
        // See the following for more information:
        // https://docs.sentry.io/product/crons/
        automaticVercelMonitors: true,
    }
);
