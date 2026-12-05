import type { Metadata } from "next";

export function publicMetadata(path: string, title: string, description: string, type: "website" | "article" = "website"): Metadata {
  const url = new URL(path, "https://dreamdayplatform.com").href;
  const images = [new URL("/logo.png", url).href];
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type, url, title, description, images, locale: "nl_NL", siteName: "DreamDay Platform" },
    twitter: { card: "summary", title, description, images },
  };
}
