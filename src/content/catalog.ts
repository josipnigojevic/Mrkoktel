export type FlavorProfile = {
  sweetness: number | null;
  acidity: number | null;
  bitterness: number | null;
  strength: number | null;
  body: number | null;
  aroma: number | null;
};

export type DisplayQuantity = {
  ingredient: string;
  ingredientSlug: string;
  role: string;
  ml?: number;
  display?: string;
  optional?: boolean;
};

export type CatalogCocktail = {
  slug: string;
  name: string;
  status: "Canonical" | "Established";
  ibaCategory: "The Unforgettables" | "Contemporary Classics" | "New Era" | "Other";
  family: string;
  base: string;
  description: string;
  ingredients: DisplayQuantity[];
  steps: string[];
  technique: string;
  glass: string;
  ice: string;
  garnish: string | null;
  estimatedAbv: number | null;
  expectedDilution: string;
  finishedVolume: string;
  difficulty: "Easy" | "Moderate" | "Advanced" | "Unknown";
  preparationMinutes: number | null;
  profile: FlavorProfile;
  flavors: string[];
  tags: string[];
  sourceTitle: string;
  sourceUrl: string;
  sourceRetrieved: string | null;
  history: string | null;
  originConfidence: "unknown" | "disputed" | "documented";
};

export type CatalogIngredient = {
  slug: string;
  name: string;
  category: string;
  alcoholic: boolean | null;
  typicalAbv: [number, number] | null;
  description: string;
  flavorFamilies: string[];
  dominantFlavors: string[];
  roles: string[];
  pairings: string[];
  unusualPairings: string[];
  substitutes: string[];
  storage: string;
  confidence: "high" | "medium" | "limited";
  accent: string;
};

const sourceRetrieved = "2026-08-23";

export const cocktails: CatalogCocktail[] = [
  {
    slug: "daiquiri",
    name: "Daiquiri",
    status: "Canonical",
    ibaCategory: "The Unforgettables",
    family: "Sour",
    base: "White rum",
    description: "A spare rum sour in which lime, sugar and dilution leave nowhere for imprecision to hide.",
    ingredients: [
      { ingredient: "White Cuban rum", ingredientSlug: "white-rum", role: "Base", ml: 60 },
      { ingredient: "Fresh lime juice", ingredientSlug: "lime-juice", role: "Acid", ml: 20 },
      { ingredient: "Superfine sugar", ingredientSlug: "superfine-sugar", role: "Sweet", display: "2 bar spoons" }
    ],
    steps: ["Stir the ingredients briefly in a shaker to dissolve the sugar.", "Add ice, shake, and strain into a chilled cocktail glass."],
    technique: "Shake",
    glass: "Cocktail",
    ice: "Shaken with cubed ice; served up",
    garnish: null,
    estimatedAbv: 25,
    expectedDilution: "34-38% of final liquid",
    finishedVolume: "105-115 ml",
    difficulty: "Easy",
    preparationMinutes: 3,
    profile: { sweetness: 34, acidity: 72, bitterness: 4, strength: 69, body: 34, aroma: 58 },
    flavors: ["lime", "cane", "light tropical"],
    tags: ["refreshing", "citrus", "classic", "three ingredient"],
    sourceTitle: "IBA Daiquiri",
    sourceUrl: "https://iba-world.com/iba-cocktail/daiquiri/",
    sourceRetrieved,
    history: null,
    originConfidence: "unknown"
  },
  {
    slug: "negroni",
    name: "Negroni",
    status: "Canonical",
    ibaCategory: "The Unforgettables",
    family: "Bitter equal-parts",
    base: "Gin",
    description: "Juniper, bitter orange and aromatized wine held in deliberate equal tension.",
    ingredients: [
      { ingredient: "Gin", ingredientSlug: "gin", role: "Base", ml: 30 },
      { ingredient: "Campari", ingredientSlug: "campari", role: "Bitter modifier", ml: 30 },
      { ingredient: "Sweet red vermouth", ingredientSlug: "sweet-vermouth", role: "Aromatized wine", ml: 30 }
    ],
    steps: ["Stir all ingredients with ice.", "Strain over fresh ice in a chilled old fashioned glass."],
    technique: "Stir",
    glass: "Old fashioned",
    ice: "Large cube or fresh cubed ice",
    garnish: "Orange half-slice",
    estimatedAbv: 24,
    expectedDilution: "29-33% of final liquid",
    finishedVolume: "125-135 ml",
    difficulty: "Easy",
    preparationMinutes: 3,
    profile: { sweetness: 53, acidity: 10, bitterness: 91, strength: 66, body: 70, aroma: 86 },
    flavors: ["bitter orange", "juniper", "herbal", "spice"],
    tags: ["bitter", "aperitif", "spirit-forward", "equal parts"],
    sourceTitle: "IBA Negroni",
    sourceUrl: "https://iba-world.com/iba-cocktail/negroni/",
    sourceRetrieved,
    history: null,
    originConfidence: "unknown"
  },
  {
    slug: "old-fashioned",
    name: "Old Fashioned",
    status: "Canonical",
    ibaCategory: "The Unforgettables",
    family: "Old Fashioned",
    base: "Whiskey",
    description: "Whiskey lightly seasoned with sugar, aromatic bitters and controlled water.",
    ingredients: [
      { ingredient: "Bourbon or rye whiskey", ingredientSlug: "american-whiskey", role: "Base", ml: 45 },
      { ingredient: "Sugar cube", ingredientSlug: "superfine-sugar", role: "Sweet", display: "1 cube" },
      { ingredient: "Angostura aromatic bitters", ingredientSlug: "aromatic-bitters", role: "Bitter and aroma", display: "Few dashes" },
      { ingredient: "Water", ingredientSlug: "water", role: "Dilution", display: "Few dashes" }
    ],
    steps: ["Dissolve the sugar and bitters with a small amount of water in the serving glass.", "Add ice and whiskey, then stir until chilled and integrated."],
    technique: "Build and stir",
    glass: "Old fashioned",
    ice: "Large cube",
    garnish: "Orange slice or zest and cocktail cherry",
    estimatedAbv: 32,
    expectedDilution: "18-26% of final liquid at service",
    finishedVolume: "65-75 ml",
    difficulty: "Easy",
    preparationMinutes: 4,
    profile: { sweetness: 26, acidity: 2, bitterness: 30, strength: 88, body: 58, aroma: 75 },
    flavors: ["oak", "vanilla", "baking spice", "orange oil"],
    tags: ["spirit-forward", "whiskey", "classic", "slow sipping"],
    sourceTitle: "IBA Old Fashioned",
    sourceUrl: "https://iba-world.com/iba-cocktail/old-fashioned/",
    sourceRetrieved,
    history: null,
    originConfidence: "unknown"
  },
  {
    slug: "manhattan",
    name: "Manhattan",
    status: "Canonical",
    ibaCategory: "The Unforgettables",
    family: "Aromatized-wine cocktail",
    base: "Rye whiskey",
    description: "Rye's spice lengthened and rounded by sweet vermouth, with bitters tightening the finish.",
    ingredients: [
      { ingredient: "Rye whiskey", ingredientSlug: "rye-whiskey", role: "Base", ml: 50 },
      { ingredient: "Sweet red vermouth", ingredientSlug: "sweet-vermouth", role: "Aromatized wine", ml: 20 },
      { ingredient: "Angostura aromatic bitters", ingredientSlug: "aromatic-bitters", role: "Bitter and aroma", display: "1 dash" }
    ],
    steps: ["Stir all ingredients with ice.", "Strain into a chilled cocktail glass."],
    technique: "Stir",
    glass: "Cocktail",
    ice: "Stirred with cubed ice; served up",
    garnish: "Cocktail cherry",
    estimatedAbv: 30,
    expectedDilution: "29-33% of final liquid",
    finishedVolume: "95-105 ml",
    difficulty: "Easy",
    preparationMinutes: 3,
    profile: { sweetness: 40, acidity: 5, bitterness: 31, strength: 82, body: 63, aroma: 76 },
    flavors: ["rye spice", "dried fruit", "herbs", "vanilla"],
    tags: ["whiskey", "stirred", "spirit-forward", "classic"],
    sourceTitle: "IBA Manhattan",
    sourceUrl: "https://iba-world.com/iba-cocktail/manhattan/",
    sourceRetrieved,
    history: null,
    originConfidence: "unknown"
  },
  {
    slug: "margarita",
    name: "Margarita",
    status: "Canonical",
    ibaCategory: "Contemporary Classics",
    family: "Daisy",
    base: "Tequila",
    description: "Agave, orange liqueur and lime form a dry-edged Daisy with a saline aromatic frame.",
    ingredients: [
      { ingredient: "Tequila", ingredientSlug: "tequila-blanco", role: "Base", ml: 50 },
      { ingredient: "Triple sec", ingredientSlug: "orange-liqueur", role: "Sweet modifier", ml: 20 },
      { ingredient: "Fresh lime juice", ingredientSlug: "lime-juice", role: "Acid", ml: 15 }
    ],
    steps: ["Shake all ingredients with ice.", "Strain into a chilled cocktail glass, optionally with a half salt rim."],
    technique: "Shake",
    glass: "Cocktail",
    ice: "Shaken with cubed ice; served up",
    garnish: "Optional half salt rim",
    estimatedAbv: 28,
    expectedDilution: "34-38% of final liquid",
    finishedVolume: "120-130 ml",
    difficulty: "Easy",
    preparationMinutes: 4,
    profile: { sweetness: 38, acidity: 67, bitterness: 7, strength: 75, body: 42, aroma: 70 },
    flavors: ["agave", "lime", "orange peel", "saline"],
    tags: ["citrus", "tequila", "refreshing", "daisy"],
    sourceTitle: "IBA Margarita",
    sourceUrl: "https://iba-world.com/iba-cocktail/margarita/",
    sourceRetrieved,
    history: null,
    originConfidence: "disputed"
  },
  {
    slug: "whiskey-sour",
    name: "Whiskey Sour",
    status: "Canonical",
    ibaCategory: "The Unforgettables",
    family: "Sour",
    base: "Bourbon",
    description: "Bourbon's oak and vanilla are sharpened by lemon, then softened with syrup and optional foam.",
    ingredients: [
      { ingredient: "Bourbon whiskey", ingredientSlug: "bourbon", role: "Base", ml: 45 },
      { ingredient: "Fresh lemon juice", ingredientSlug: "lemon-juice", role: "Acid", ml: 25 },
      { ingredient: "Sugar syrup", ingredientSlug: "simple-syrup", role: "Sweet", ml: 20 },
      { ingredient: "Egg white", ingredientSlug: "egg-white", role: "Texture", ml: 20, optional: true }
    ],
    steps: ["Shake all ingredients with ice.", "Strain over fresh ice or serve up; if using egg white, ensure a stable foam and use pasteurized product."],
    technique: "Shake",
    glass: "Old fashioned or cobbler",
    ice: "Fresh cubed ice or served up",
    garnish: "Orange half-slice and cocktail cherry",
    estimatedAbv: 18,
    expectedDilution: "32-37% of final liquid",
    finishedVolume: "135-155 ml",
    difficulty: "Moderate",
    preparationMinutes: 4,
    profile: { sweetness: 51, acidity: 74, bitterness: 9, strength: 58, body: 61, aroma: 59 },
    flavors: ["lemon", "oak", "vanilla", "caramel"],
    tags: ["whiskey", "citrus", "foam optional", "classic"],
    sourceTitle: "IBA Whiskey Sour",
    sourceUrl: "https://iba-world.com/iba-cocktail/whiskey-sour/",
    sourceRetrieved,
    history: null,
    originConfidence: "unknown"
  },
  {
    slug: "last-word",
    name: "Last Word",
    status: "Canonical",
    ibaCategory: "The Unforgettables",
    family: "Equal-parts sour",
    base: "Gin",
    description: "Four equal measures create a compact collision of juniper, alpine herbs, cherry kernel and lime.",
    ingredients: [
      { ingredient: "Gin", ingredientSlug: "gin", role: "Base", ml: 22.5 },
      { ingredient: "Green Chartreuse", ingredientSlug: "green-chartreuse", role: "Herbal modifier", ml: 22.5 },
      { ingredient: "Maraschino liqueur", ingredientSlug: "maraschino", role: "Sweet modifier", ml: 22.5 },
      { ingredient: "Fresh lime juice", ingredientSlug: "lime-juice", role: "Acid", ml: 22.5 }
    ],
    steps: ["Shake all ingredients with ice.", "Strain into a chilled cocktail glass."],
    technique: "Shake",
    glass: "Cocktail",
    ice: "Shaken with cubed ice; served up",
    garnish: null,
    estimatedAbv: 24,
    expectedDilution: "34-38% of final liquid",
    finishedVolume: "125-135 ml",
    difficulty: "Moderate",
    preparationMinutes: 3,
    profile: { sweetness: 51, acidity: 63, bitterness: 46, strength: 68, body: 52, aroma: 96 },
    flavors: ["alpine herbs", "lime", "juniper", "cherry kernel"],
    tags: ["equal parts", "herbal", "citrus", "spirit-forward"],
    sourceTitle: "IBA Last Word",
    sourceUrl: "https://iba-world.com/iba-cocktail/last-word/",
    sourceRetrieved,
    history: null,
    originConfidence: "unknown"
  },
  {
    slug: "french-75",
    name: "French 75",
    status: "Canonical",
    ibaCategory: "Contemporary Classics",
    family: "Sparkling sour",
    base: "Gin",
    description: "A short gin sour extended with dry sparkling wine for lift, length and a sharper aromatic release.",
    ingredients: [
      { ingredient: "Gin", ingredientSlug: "gin", role: "Base", ml: 30 },
      { ingredient: "Fresh lemon juice", ingredientSlug: "lemon-juice", role: "Acid", ml: 15 },
      { ingredient: "Sugar syrup", ingredientSlug: "simple-syrup", role: "Sweet", ml: 15 },
      { ingredient: "Champagne", ingredientSlug: "champagne", role: "Sparkling lengthener", ml: 60 }
    ],
    steps: ["Shake gin, lemon and syrup with ice, then strain into a flute.", "Top gently with Champagne; do not shake the carbonated component."],
    technique: "Shake and top",
    glass: "Champagne flute",
    ice: "Shaken with cubed ice; served without ice",
    garnish: null,
    estimatedAbv: 14,
    expectedDilution: "Shake dilution plus the measured sparkling top",
    finishedVolume: "145-155 ml",
    difficulty: "Moderate",
    preparationMinutes: 4,
    profile: { sweetness: 39, acidity: 62, bitterness: 5, strength: 43, body: 33, aroma: 72 },
    flavors: ["lemon", "juniper", "white flowers", "toast"],
    tags: ["sparkling", "celebratory", "citrus", "refreshing"],
    sourceTitle: "IBA French 75",
    sourceUrl: "https://iba-world.com/iba-cocktail/french-75/",
    sourceRetrieved,
    history: null,
    originConfidence: "unknown"
  },
  {
    slug: "paper-plane",
    name: "Paper Plane",
    status: "Canonical",
    ibaCategory: "New Era",
    family: "Equal-parts bitter sour",
    base: "Bourbon",
    description: "Bourbon and bittersweet modifiers are cut by lemon in a dry, orange-led equal-parts frame.",
    ingredients: [
      { ingredient: "Bourbon whiskey", ingredientSlug: "bourbon", role: "Base", ml: 30 },
      { ingredient: "Amaro Nonino", ingredientSlug: "amaro-nonino", role: "Herbal modifier", ml: 30 },
      { ingredient: "Aperol", ingredientSlug: "aperol", role: "Bitter-sweet modifier", ml: 30 },
      { ingredient: "Fresh lemon juice", ingredientSlug: "lemon-juice", role: "Acid", ml: 30 }
    ],
    steps: ["Shake all ingredients with ice.", "Strain into a chilled cocktail glass."],
    technique: "Shake",
    glass: "Cocktail",
    ice: "Shaken with cubed ice; served up",
    garnish: null,
    estimatedAbv: 17,
    expectedDilution: "34-38% of final liquid",
    finishedVolume: "165-180 ml",
    difficulty: "Easy",
    preparationMinutes: 3,
    profile: { sweetness: 55, acidity: 70, bitterness: 62, strength: 48, body: 53, aroma: 80 },
    flavors: ["bitter orange", "lemon", "caramel", "herbs"],
    tags: ["equal parts", "bitter", "citrus", "modern classic"],
    sourceTitle: "IBA Paper Plane",
    sourceUrl: "https://iba-world.com/iba-cocktail/paper-plane/",
    sourceRetrieved,
    history: null,
    originConfidence: "unknown"
  },
  {
    slug: "mojito",
    name: "Mojito",
    status: "Canonical",
    ibaCategory: "Contemporary Classics",
    family: "Herbal highball",
    base: "White rum",
    description: "Rum, lime and cane sugar lengthened with soda and carried by fresh mint aroma.",
    ingredients: [
      { ingredient: "White Cuban rum", ingredientSlug: "white-rum", role: "Base", ml: 45 },
      { ingredient: "Fresh lime juice", ingredientSlug: "lime-juice", role: "Acid", ml: 20 },
      { ingredient: "Mint sprigs", ingredientSlug: "mint", role: "Aroma", display: "6 sprigs" },
      { ingredient: "White cane sugar", ingredientSlug: "superfine-sugar", role: "Sweet", display: "2 teaspoons" },
      { ingredient: "Soda water", ingredientSlug: "soda-water", role: "Carbonated lengthener", display: "Top" }
    ],
    steps: ["Mix mint, sugar and lime gently in the glass.", "Add a splash of soda and ice, pour in rum, top with soda and stir lightly."],
    technique: "Build",
    glass: "Highball",
    ice: "Cubed or cracked ice",
    garnish: "Mint sprigs and lime slice",
    estimatedAbv: 11,
    expectedDilution: "Measured soda plus ongoing ice melt",
    finishedVolume: "180-240 ml",
    difficulty: "Moderate",
    preparationMinutes: 5,
    profile: { sweetness: 45, acidity: 67, bitterness: 5, strength: 34, body: 30, aroma: 92 },
    flavors: ["mint", "lime", "cane", "light rum"],
    tags: ["long", "mint", "sparkling", "refreshing"],
    sourceTitle: "IBA Mojito",
    sourceUrl: "https://iba-world.com/iba-cocktail/mojito/",
    sourceRetrieved,
    history: null,
    originConfidence: "unknown"
  },
  {
    slug: "boulevardier",
    name: "Boulevardier",
    status: "Canonical",
    ibaCategory: "The Unforgettables",
    family: "Bitter spirit-forward",
    base: "Whiskey",
    description: "A whiskey-led bitter aperitif cocktail with orange, herbs and dark grain weight.",
    ingredients: [
      { ingredient: "Bourbon or rye whiskey", ingredientSlug: "american-whiskey", role: "Base", ml: 45 },
      { ingredient: "Campari", ingredientSlug: "campari", role: "Bitter modifier", ml: 30 },
      { ingredient: "Sweet red vermouth", ingredientSlug: "sweet-vermouth", role: "Aromatized wine", ml: 30 }
    ],
    steps: ["Stir all ingredients with ice.", "Strain into a chilled cocktail glass."],
    technique: "Stir",
    glass: "Cocktail",
    ice: "Stirred with cubed ice; served up",
    garnish: "Orange zest, optional",
    estimatedAbv: 26,
    expectedDilution: "29-33% of final liquid",
    finishedVolume: "145-155 ml",
    difficulty: "Easy",
    preparationMinutes: 3,
    profile: { sweetness: 49, acidity: 7, bitterness: 84, strength: 72, body: 75, aroma: 82 },
    flavors: ["bitter orange", "oak", "dried fruit", "herbs"],
    tags: ["whiskey", "bitter", "aperitif", "stirred"],
    sourceTitle: "IBA Boulevardier",
    sourceUrl: "https://iba-world.com/iba-cocktail/boulevardier/",
    sourceRetrieved,
    history: null,
    originConfidence: "unknown"
  },
  {
    slug: "americano",
    name: "Americano",
    status: "Canonical",
    ibaCategory: "The Unforgettables",
    family: "Low-ABV highball",
    base: "Aperitivo and vermouth",
    description: "Bitter aperitivo and sweet vermouth opened with soda into a long, low-proof aperitif.",
    ingredients: [
      { ingredient: "Campari", ingredientSlug: "campari", role: "Bitter modifier", ml: 30 },
      { ingredient: "Sweet red vermouth", ingredientSlug: "sweet-vermouth", role: "Aromatized wine", ml: 30 },
      { ingredient: "Soda water", ingredientSlug: "soda-water", role: "Carbonated lengthener", display: "Splash" }
    ],
    steps: ["Build the Campari and vermouth over ice.", "Add a splash of soda and stir once to integrate."],
    technique: "Build",
    glass: "Old fashioned",
    ice: "Cubed ice",
    garnish: "Orange half-slice and lemon zest",
    estimatedAbv: 11,
    expectedDilution: "Measured soda plus ongoing ice melt",
    finishedVolume: "100-140 ml",
    difficulty: "Easy",
    preparationMinutes: 2,
    profile: { sweetness: 54, acidity: 6, bitterness: 82, strength: 30, body: 51, aroma: 78 },
    flavors: ["bitter orange", "herbs", "wine", "spice"],
    tags: ["low ABV", "aperitif", "bitter", "sparkling"],
    sourceTitle: "IBA Americano",
    sourceUrl: "https://iba-world.com/iba-cocktail/americano/",
    sourceRetrieved,
    history: null,
    originConfidence: "unknown"
  }
];

export const ingredients: CatalogIngredient[] = [
  {
    slug: "gin",
    name: "Gin",
    category: "Distilled spirit",
    alcoholic: true,
    typicalAbv: [37.5, 47],
    description: "A juniper-led spirit whose citrus, floral, spice and root notes vary widely by recipe and proof.",
    flavorFamilies: ["Berry & Bush", "Citrusy", "Floral"],
    dominantFlavors: ["juniper", "citrus peel", "coriander seed"],
    roles: ["base", "alcohol", "aroma", "botanical flavor"],
    pairings: ["lime", "lemon", "grapefruit", "mint", "cucumber", "blackberry"],
    unusualPairings: ["olive", "coffee", "chili"],
    substitutes: ["genever (contextual)", "juniper-forward zero-proof spirit"],
    storage: "Cool and dark; tightly closed.",
    confidence: "high",
    accent: "#b7cdb5"
  },
  {
    slug: "white-rum",
    name: "White rum",
    category: "Distilled spirit",
    alcoholic: true,
    typicalAbv: [37.5, 50],
    description: "A cane spirit ranging from clean and lightly floral to grassy, fruity or lightly funky.",
    flavorFamilies: ["Tropical", "Floral", "Fermented"],
    dominantFlavors: ["cane", "banana", "vanilla"],
    roles: ["base", "alcohol", "aroma"],
    pairings: ["lime", "pineapple", "coconut", "banana", "coffee"],
    unusualPairings: ["tomato", "black pepper", "olive"],
    substitutes: ["lightly aged rum", "cane eau-de-vie (rebalance proof)"],
    storage: "Cool and dark; tightly closed.",
    confidence: "high",
    accent: "#d9d5bd"
  },
  {
    slug: "bourbon",
    name: "Bourbon whiskey",
    category: "Distilled spirit",
    alcoholic: true,
    typicalAbv: [40, 55],
    description: "American whiskey commonly carrying oak, vanilla, caramel and baking-spice notes.",
    flavorFamilies: ["Woodland", "Roasted", "Spicy"],
    dominantFlavors: ["oak", "vanilla", "caramel"],
    roles: ["base", "alcohol", "body", "aroma"],
    pairings: ["lemon", "orange", "cherry", "coffee", "peach"],
    unusualPairings: ["tomato", "coconut", "black tea"],
    substitutes: ["rye whiskey", "aged rum (contextual)"],
    storage: "Cool and dark; tightly closed.",
    confidence: "high",
    accent: "#b67c3a"
  },
  {
    slug: "rye-whiskey",
    name: "Rye whiskey",
    category: "Distilled spirit",
    alcoholic: true,
    typicalAbv: [40, 55],
    description: "A spicy, grain-forward whiskey that can contribute pepper, mint, dill, oak and caramel.",
    flavorFamilies: ["Spicy", "Woodland", "Green & Grassy"],
    dominantFlavors: ["rye spice", "oak", "dill"],
    roles: ["base", "alcohol", "body", "aroma"],
    pairings: ["lemon", "orange", "cherry", "apple", "mint"],
    unusualPairings: ["pineapple", "cucumber", "cacao"],
    substitutes: ["high-rye bourbon", "Canadian rye (profile-dependent)"],
    storage: "Cool and dark; tightly closed.",
    confidence: "high",
    accent: "#9a6535"
  },
  {
    slug: "tequila-blanco",
    name: "Blanco tequila",
    category: "Agave spirit",
    alcoholic: true,
    typicalAbv: [35, 50],
    description: "An unaged or briefly rested agave spirit with vegetal, peppery, citrus and mineral possibilities.",
    flavorFamilies: ["Vegetal", "Hot Spice", "Mineral"],
    dominantFlavors: ["cooked agave", "pepper", "citrus"],
    roles: ["base", "alcohol", "aroma", "savory flavor"],
    pairings: ["lime", "grapefruit", "pineapple", "chili", "cucumber"],
    unusualPairings: ["coffee", "beet", "celery"],
    substitutes: ["reposado tequila", "mezcal (adds smoke)"],
    storage: "Cool and dark; tightly closed.",
    confidence: "high",
    accent: "#c7b98a"
  },
  {
    slug: "campari",
    name: "Campari",
    category: "Bitter aperitivo",
    alcoholic: true,
    typicalAbv: [20.5, 28.5],
    description: "A bitter-sweet red aperitivo that contributes alcohol, sugar, orange, herbs and persistent bitterness.",
    flavorFamilies: ["Bitter", "Citrusy", "Herbal"],
    dominantFlavors: ["bitter orange", "herbs", "spice"],
    roles: ["bitter modifier", "sweetness", "alcohol", "color", "aroma"],
    pairings: ["orange", "grapefruit", "gin", "whiskey", "coffee"],
    unusualPairings: ["pineapple", "strawberry", "coconut"],
    substitutes: ["another red bitter aperitivo (rebalance sugar and bitterness)"],
    storage: "Cool and dark; refrigerate after opening for best aromatic life.",
    confidence: "medium",
    accent: "#d84e3f"
  },
  {
    slug: "sweet-vermouth",
    name: "Sweet red vermouth",
    category: "Aromatized fortified wine",
    alcoholic: true,
    typicalAbv: [14.5, 18],
    description: "A wine-based modifier contributing sugar, herbs, spice, fruit, acidity and modest alcohol.",
    flavorFamilies: ["Herbal", "Spicy", "Dried Fruit"],
    dominantFlavors: ["dried fruit", "wormwood", "baking spice"],
    roles: ["modifier", "sweetness", "acidity", "bitterness", "alcohol", "body"],
    pairings: ["whiskey", "gin", "orange", "cherry", "coffee"],
    unusualPairings: ["pineapple", "coconut", "cucumber"],
    substitutes: ["another sweet vermouth with profile adjustment", "quinquina (contextual)"],
    storage: "Refrigerate after opening; date the bottle.",
    confidence: "medium",
    accent: "#78454a"
  },
  {
    slug: "lime-juice",
    name: "Fresh lime juice",
    category: "Fresh juice",
    alcoholic: false,
    typicalAbv: null,
    description: "A variable fresh acid source dominated by citric acid with malic acid and highly volatile peel-adjacent aromas.",
    flavorFamilies: ["Citrusy", "Green"],
    dominantFlavors: ["lime", "green citrus", "floral peel"],
    roles: ["acid", "aroma", "dilution"],
    pairings: ["mint", "ginger", "coconut", "pineapple", "chili", "raspberry"],
    unusualPairings: ["coffee", "chocolate", "olive"],
    substitutes: ["acid-adjusted juice with declared acid profile", "lemon juice (rebalance)"],
    storage: "Press close to service; refrigerate in a closed food-safe container.",
    confidence: "medium",
    accent: "#9fbf54"
  },
  {
    slug: "lemon-juice",
    name: "Fresh lemon juice",
    category: "Fresh juice",
    alcoholic: false,
    typicalAbv: null,
    description: "A bright, variable citric-acid source with lower green character than lime and a broad classic pairing range.",
    flavorFamilies: ["Citrusy"],
    dominantFlavors: ["lemon", "citric acid", "floral peel"],
    roles: ["acid", "aroma", "dilution"],
    pairings: ["gin", "whiskey", "honey", "ginger", "raspberry", "rosemary"],
    unusualPairings: ["coffee", "olive", "tomato"],
    substitutes: ["acid-adjusted juice with declared acid profile", "lime juice (rebalance)"],
    storage: "Press close to service; refrigerate in a closed food-safe container.",
    confidence: "medium",
    accent: "#e6d85d"
  },
  {
    slug: "simple-syrup",
    name: "Simple syrup",
    category: "Preparation",
    alcoholic: false,
    typicalAbv: null,
    description: "A sugar-and-water preparation whose concentration must be defined by mass or measured Brix.",
    flavorFamilies: ["Sweet"],
    dominantFlavors: ["clean sweetness"],
    roles: ["sweetness", "body", "dilution"],
    pairings: ["citrus", "spirits", "tea", "coffee", "herbs"],
    unusualPairings: [],
    substitutes: ["rich syrup at a lower volume", "honey syrup with flavor adjustment"],
    storage: "Refrigerate, use sanitized containers, and follow a validated house shelf-life policy.",
    confidence: "high",
    accent: "#d7c28f"
  },
  {
    slug: "mint",
    name: "Mint",
    category: "Fresh herb",
    alcoholic: false,
    typicalAbv: null,
    description: "A cooling, green aromatic herb that bruises and oxidizes readily when overworked.",
    flavorFamilies: ["Berry & Bush", "Green & Grassy"],
    dominantFlavors: ["menthol", "green herb", "sweet aroma"],
    roles: ["aroma", "fresh herbal flavor", "garnish"],
    pairings: ["lime", "pineapple", "raspberry", "blackberry", "chocolate"],
    unusualPairings: ["coffee", "tomato", "pea"],
    substitutes: ["spearmint cultivar", "basil (changes profile)"],
    storage: "Keep hydrated and cold without crushing; wash under a food-safe procedure.",
    confidence: "high",
    accent: "#4e9b6a"
  },
  {
    slug: "soda-water",
    name: "Soda water",
    category: "Carbonated mixer",
    alcoholic: false,
    typicalAbv: null,
    description: "Carbonated water that contributes dilution, lift, acid bite from dissolved carbon dioxide and texture.",
    flavorFamilies: ["Mineral"],
    dominantFlavors: ["carbonic bite", "mineral"],
    roles: ["carbonation", "lengthener", "dilution", "texture"],
    pairings: ["citrus", "bitter aperitivo", "whiskey", "herbs"],
    unusualPairings: [],
    substitutes: ["another unflavored high-carbonation water"],
    storage: "Keep sealed and very cold; open close to service.",
    confidence: "high",
    accent: "#95bdd0"
  },
  {
    slug: "egg-white",
    name: "Egg white",
    category: "Protein texture agent",
    alcoholic: false,
    typicalAbv: null,
    description: "A protein-rich foaming ingredient used for aeration, texture and aroma moderation; it contributes an egg allergen.",
    flavorFamilies: ["Neutral", "Creamy"],
    dominantFlavors: ["neutral protein"],
    roles: ["foam", "texture", "emulsification"],
    pairings: ["citrus", "whiskey", "gin", "berry"],
    unusualPairings: ["olive", "coffee"],
    substitutes: ["aquafaba (different flavor and stability)", "validated commercial foamer"],
    storage: "Use pasteurized product; keep refrigerated and follow food-safety guidance.",
    confidence: "high",
    accent: "#e8e1cf"
  }
];

export function findCocktail(slug: string): CatalogCocktail | undefined {
  return cocktails.find((cocktail) => cocktail.slug === slug);
}

export function findIngredient(slug: string): CatalogIngredient | undefined {
  return ingredients.find((ingredient) => ingredient.slug === slug);
}
