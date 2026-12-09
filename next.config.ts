import type {NextConfig} from 'next';

const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://placehold.co",
  "font-src 'self' data:",
  "connect-src 'self' blob: data:",
  // Chapter 5 classroom clips play from the R2 custom domain. The kept
  // CodeBrick and Bilibili players are iframed on that same page.
  "media-src 'self' data: blob: https://videos.sunyancai.top",
  "worker-src 'self' blob:",
  "frame-src 'self' blob: https://player.bilibili.com https://www.codebrick.tech https://51.sunyancai.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
  ...(process.env.NODE_ENV === 'production' ? ['upgrade-insecure-requests'] : []),
].join('; ');

const nextConfig: NextConfig = {
  outputFileTracingRoot: __dirname,
  // 允许开发环境从非 localhost 的来源（例如局域网/容器转发地址）加载 /_next 资源
  // Next.js 只校验 hostname（不含协议/端口）
  allowedDevOrigins: ['192.168.64.94'],
  eslint: {
    ignoreDuringBuilds: false,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'placehold.co',
        port: '',
        pathname: '/**',
      },
    ],
  },
  // 说明：
  // - optimizePackageImports 在 Next 15 的 dev/HMR 场景下偶发触发 RSC Client Manifest 不一致
  //   （例如 MetadataBoundary 找不到），这里直接关闭以换取稳定性。
  experimental: {
    // 禁用 PPR 以避免预取问题
    ppr: false,
  },
  // 优化路由预取行为
  serverExternalPackages: ['@prisma/client'],
  // 添加路由预取配置
  async headers() {
    return [
      {
        source: '/api/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-store, max-age=0',
          },
        ],
      },
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Content-Security-Policy',
            value: contentSecurityPolicy,
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()',
          },
          {
            key: 'Cross-Origin-Opener-Policy',
            value: 'same-origin',
          },
          {
            key: 'Cross-Origin-Resource-Policy',
            value: 'same-origin',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000; includeSubDomains',
          },
        ],
      },
      // Allow same-origin iframe embedding for course materials served as
      // static files (PDFs, SVG diagrams). Course page uses inline previews.
      {
        source: '/resources/:path*',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
        ],
      },
    ];
  },
  output: 'standalone',
  compress: true,
  poweredByHeader: false,
  generateEtags: true,
  webpack: (config, { isServer, dev }) => {
    // Fix for handlebars and other Node.js modules
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
      path: false,
      os: false,
      crypto: false,
      stream: false,
      util: false,
      buffer: false,
    };
    
    // Ignore problematic modules
    config.externals = config.externals || [];
    if (!isServer) {
      config.externals.push({
        'handlebars': 'commonjs handlebars',
      });
    }

    return config;
  },
};

export default nextConfig;
