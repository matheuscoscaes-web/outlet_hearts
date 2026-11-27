import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
    // Fotos de produto quase não mudam (trocar a foto gera um arquivo novo),
    // então guarda a versão otimizada por 30 dias em vez das 4h padrão: menos
    // conversões repetidas e carregamento instantâneo depois da 1ª visita.
    minimumCacheTTL: 60 * 60 * 24 * 30,
    // Menos larguras possíveis = menos variações pra converter e mais acerto
    // de cache. Cobre celular (até ~3x de densidade) e desktop.
    deviceSizes: [640, 828, 1080, 1200, 1920],
    imageSizes: [96, 256, 384],
    qualities: [75],
  },
};

export default nextConfig;
