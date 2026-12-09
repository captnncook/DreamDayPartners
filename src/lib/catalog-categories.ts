export const CATEGORY_VALUES = [
  "trouwlocatie", "fotograaf", "videograaf", "bloemist", "catering", "bakker", "weddingplanner",
  "haarstylist", "dj", "liveband", "ceremoniespreker", "decoratie", "vervoer", "fotocabine",
  "bruidsmode", "herenmode", "juwelier", "overig",
] as const;

export const CATEGORY_GROUPS = [
  { nl: "Planning en ceremonie", en: "Planning and ceremony", types: ["weddingplanner", "ceremoniespreker", "trouwlocatie", "vervoer"] },
  { nl: "Beeld en muziek", en: "Photography and music", types: ["fotograaf", "videograaf", "fotocabine", "dj", "liveband"] },
  { nl: "Bloemen en aankleding", en: "Flowers and styling", types: ["bloemist", "decoratie"] },
  { nl: "Eten en drinken", en: "Food and drinks", types: ["catering", "bakker"] },
  { nl: "Kleding en verzorging", en: "Attire and beauty", types: ["bruidsmode", "herenmode", "haarstylist", "juwelier"] },
  { nl: "Overige diensten", en: "Other services", types: ["overig"] },
];
