export const DOCUMENT_CATEGORIES: Record<string, string> = {
  uncategorized: "Zonder categorie",
  offerte: "Offerte",
  factuur: "Factuur",
  contract: "Contract",
  moodboard: "Moodboard",
  inspiratie: "Inspiratie",
  overig: "Overig",
};

export const DOCUMENT_ACCEPT = ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.odt,.ods,.zip";

export function isDocumentImage(doc: { name: string; mimeType: string; category: string }) {
  return doc.mimeType.toLowerCase().startsWith("image/") ||
    ["vendor-photo", "moodboard-photo"].includes(doc.category) ||
    /\.(?:avif|bmp|gif|heic|heif|ico|jpe?g|png|svg|tiff?|webp)$/i.test(doc.name);
}
