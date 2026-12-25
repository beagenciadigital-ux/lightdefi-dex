import type { Metadata } from "next";

/**
 * Metadata (title/description/Open Graph/Twitter/canonical) DE CADA
 * página: quem compartilha /pools/ ou /liquidity/ vê o título, a
 * descrição e a URL daquela página — não os da home.
 * A imagem é a logo oficial (200×200) servida em /logo-light.png.
 */
export function pageMetadata({
  title,
  description,
  path,
}: {
  /** Título completo da página, já com a marca (ex.: "Pools de liquidez | LightDex"). */
  title: string;
  description: string;
  /** Caminho canônico da página, com barra final (ex.: "/pools/"). */
  path: string;
}): Metadata {
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: "LightDex",
      locale: "pt_BR",
      url: path,
      title,
      description,
      images: [
        {
          url: "/logo-light.png",
          width: 200,
          height: 200,
          alt: "Logo oficial do Light DeFi",
        },
      ],
    },
    twitter: {
      card: "summary",
      title,
      description,
      images: ["/logo-light.png"],
    },
  };
}
