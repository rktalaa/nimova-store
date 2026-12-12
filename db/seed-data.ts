// Starting content, copied from the Shopify store on 12 Dec 2026.
// Prices outside AED, and all delivery settings, are SAMPLES to replace in Atlas.

export const COUNTRIES = [
  { code: "AE", name: "United Arab Emirates", currency: "AED", enabled: true, warehouseCode: "DXB-01", tatMinDays: 1, tatMaxDays: 3, shippingFee: 1500, freeShippingOver: 10000, codEnabled: true, codFee: 1000, sortOrder: 1 },
  { code: "SA", name: "Saudi Arabia", currency: "SAR", enabled: true, warehouseCode: "DXB-01", tatMinDays: 3, tatMaxDays: 5, shippingFee: 2500, freeShippingOver: 20000, codEnabled: true, codFee: 1500, sortOrder: 2 },
  { code: "US", name: "United States", currency: "USD", enabled: true, warehouseCode: "DXB-01", tatMinDays: 7, tatMaxDays: 12, shippingFee: 1500, freeShippingOver: 6000, codEnabled: false, codFee: 0, sortOrder: 3 },
  { code: "IN", name: "India", currency: "INR", enabled: false, warehouseCode: null, tatMinDays: 0, tatMaxDays: 0, shippingFee: 0, freeShippingOver: null, codEnabled: false, codFee: 0, sortOrder: 4 },
];

const BOWL_POINTS = [
  "Stainless steel bowl for purées, mashed foods and soft foods",
  "Straw and filter for use as a soup cup",
  "Snack catcher lid for snack time",
  "Suction base to help keep the bowl steady at the table",
];
const BOWL_BODY = "A baby-led weaning essential. The suction base helps keep the bowl steady for less mealtime mess. Use it for soups and purées, or add the snack catcher lid for snack time. Pair with our spoon and fork set for a mealtime-ready duo.";

export const PRODUCTS = [
  { handle: "mealtime-starter-set", sku: "NIM-SET-MEALTIME-1", title: "5-Piece Baby Weaning Set 4M+", productType: "Feeding & Weaning Set", ageFrom: "4M+", weightGrams: 1150,
    tags: ["4 months plus", "baby feeding", "starter set", "weaning set"], lead: "The first-meal basics, together in one set.",
    points: ["3-section divider plate", "Adjustable catch-all bib", "Soft-tip spoon and fork", "Training cup"], body: null,
    images: ["/img/set-1.jpg"], prices: { AED: 6900, SAR: 7000, USD: 1900 } },
  { handle: "firsthold-spoon-fork", sku: "NIM-CUTLERY-FIRSTHOLD", title: "First Hold Spoon & Fork 4M+", productType: "Cutlery", ageFrom: "4M+", weightGrams: 180,
    tags: ["4 months plus", "cutlery", "self feeding"], lead: "Made for first self-feeding.",
    points: ["Stainless steel spoon and fork heads", "Easy-grip handles for small hands", "Travel case included"],
    body: "A diaper-bag must-have: the included travel case keeps the spoon and fork together for feeding your baby on the go.",
    images: ["/img/cutlery-1.jpg", "/img/banner-cutlery.jpg"], prices: { AED: 2900, SAR: 3000, USD: 800 } },
  { handle: "softstart-divided-plate", sku: "NIM-BOWL-3IN1-WWO", title: "3 in 1 Stainless Steel Suction Bowl - Warm White & Orange 6M+", productType: "Suction Bowls", ageFrom: "6M+", weightGrams: 450,
    tags: ["6 months plus", "weaning"], lead: "One bowl, three ways through mealtime.", points: BOWL_POINTS, body: BOWL_BODY,
    images: ["/img/bowl-orange-1.jpg"], prices: { AED: 4900, SAR: 5000, USD: 1300 } },
  { handle: "3-in-1-baby-bowl", sku: "NIM-BOWL-3IN1", title: "3 in 1 Stainless Steel Suction Bowl - Apple Green 6M+", productType: "Suction Bowls", ageFrom: "6M+", weightGrams: 320,
    tags: ["6 months plus", "weaning"], lead: "One bowl, three ways through mealtime.", points: BOWL_POINTS, body: BOWL_BODY,
    images: ["/img/bowl-green-1.jpg", "/img/banner-bowl.jpg"], prices: { AED: 4900, SAR: 5000, USD: 1300 } },
];

// [handle, title, date, author, summary, cover]. Full article bodies come over in the content import.
export const POSTS: [string, string, string, string, string, string][] = [

  ['introducing-new-flavours-and-textures','Introducing New Flavours and Textures','2026-11-15','Raman Kumar','One day your baby is happily eating purée. The next, they are pushing away a piece of banana, making a face at yoghurt, or staring suspiciously at anything with a lump in it.','/img/hero.jpg'],
  ['gift-guide-what-to-give-a-baby-at-6-months-and-at-first-birthday','Gift Guide: What to Give a Baby at 6 Months and at First Birthday','2026-11-15','Anadya Sahni','Looking for a gift for a 6-month-old baby or a first birthday? A practical guide to feeding sets, stainless suction bowls and self-feeding gear.','/img/set-1.jpg'],
  ['how-to-choose-a-suction-bowl-what-to-look-for-mess-free-recipes','How to Choose a Suction Bowl: What to Look For & Mess-Free Recipes','2026-10-16','Anadya Sahni','How to choose a baby suction bowl that stays put: stainless steel, built-in soup straws, airtight lids and easy self-feeding recipes.','/img/banner-bowl.jpg'],
  ['platinum-cured-vs-food-grade-silicone-explained','Platinum-Cured vs Food-Grade Silicone Explained','2026-10-15','','The difference between platinum-cured and standard food-grade silicone, why it matters for your baby, and how to test material purity at home.','/img/bowl-green-1.jpg'],
  ['is-silicone-safe-for-babies-materials-explained','Is Silicone Safe for Babies? Make the Right Choices','2026-10-15','','Why food-grade silicone is clean, how FDA and LFGB standards compare, and 3 simple safety tests.','/img/bowl-orange-1.jpg'],
  ['are-baby-products-made-in-china-safe-how-to-check','Are Baby Products Made in China Safe? How to Check?','2026-10-15','','How to verify product safety using third-party lab testing, factory audit certifications and a simple at-home silicone test.','/img/cutlery-1.jpg'],
  ['weaning-checklist-what-you-actually-need-and-what-you-dont',"Weaning Checklist: What You Actually Need (And What You Don't)",'2026-10-15','','Starting solid foods doesn\'t require a mountain of baby gear. The tableware, training cups and bibs you actually need.','/img/set-1.jpg'],
  ['how-to-sterilise-and-clean-silicone-feeding-products','How to Sterilise and Clean Silicone Feeding Products','2026-10-15','','How to safely sterilise and clean silicone feeding gear using boiling water, steam, UV light or the dishwasher.','/img/bowl-green-1.jpg'],
  ['silicone-vs-plastic-baby-plates-whats-safer-for-babies',"Silicone vs Plastic Baby Plates: What's Safer for Babies?",'2026-10-15','','Thermal stability, physical safety and hygiene compared, to see which material is best for baby plates.','/img/set-1.jpg'],
  ['a-simple-guide-to-starting-solids-for-your-baby','When to Start Weaning: Signs Your Baby Is Ready','2026-10-13','','Readiness signs, best first foods and simple tips for starting solids.','/img/hero.jpg'],
  ['baby-led-weaning-or-spoon-feeding-understanding-the-difference','Baby-Led Weaning vs. Spoon-Feeding? Pick One?','2026-10-13','','Both approaches work well; many parents combine soft-tip spoons for purées with a suction plate for finger foods.','/img/banner-cutlery.jpg'],
  ['from-spills-to-smears','From Spills to Smears','2026-09-29','','8 practical, stress-free tips to handle mealtime mess, reduce food throwing and build self-feeding habits.','/img/bowl-orange-1.jpg'],
  ['tracking-weaning-progress','Tracking Weaning Progress','2026-09-24','','When starting solid foods, it is natural to look for clear metrics to confirm that your baby is progressing.','/img/banner-bowl.jpg'],
  ['why-pediatric-feeding-experts-recommend-suction-bowls','Why Pediatric Feeding Experts Recommend Suction Bowls','2026-09-24','','Suction bowls aren\'t just a mess-control gadget for parents, according to pediatric feeding guides.','/img/bowl-green-1.jpg'],
  ['the-high-chair-olympics-a-scientist-s-guide-to-your-baby-s-secret-tabletop-experiments','The High Chair Olympics: A Scientist’s Guide to Your Baby’s Secret Tabletop Experiments','2026-09-24','','Everyday mealtime messes are key developmental milestones. The science behind your baby\'s high chair experiments.','/img/cutlery-1.jpg'],
  ['when-weaning-feels-exhausting-for-parents','When Weaning Feels Exhausting for Parents','2026-09-24','','How to let go of mealtime pressure, use simple shortcuts and build a calm feeding routine.','/img/set-1.jpg']
];

export const FULL_POSTS: Record<string, string> = {
  "introducing-new-flavours-and-textures": `
<p>It can be tempting to think they simply don't like the food. However, when babies are starting solids, eating is about much more than finishing a meal. They are learning what food feels like, how it tastes, how to move it around their mouth, and eventually how to chew and swallow it.</p>
<h2>Start with flavours</h2><p>When your baby is ready for solids, there is no need to stick to one particular order of foods. You can introduce a variety of vegetables, fruits, grains, proteins, and other suitable foods as your baby develops.</p>
<h2>Texture is a learning experience</h2><p>A baby who is comfortable with a purée may need time to adjust to mashed food. From there, they can gradually explore lumpier textures and appropriately prepared finger foods as their eating skills develop.</p>
<h2>Don't worry about the funny faces</h2><p>A scrunched-up nose or a dramatic expression after a taste doesn't necessarily mean your baby hates the food. Babies may need repeated opportunities to try a food before accepting it.</p>
<h2>Let your baby get involved</h2><p>A stable bowl, a soft spoon, and a fork designed for little hands can make it easier for your baby to gradually participate in meals rather than having every bite fed to them.</p>`,
};

export const PAGES = [
  { handle: "about-us", title: "About Us", bodyHtml: `<p>We started Nimova with a simple goal: baby essentials should work just as beautifully as they look. Feeding is one of the very first routines you and your baby navigate together. We wanted to create products parents can trust, babies can comfortably hold, and families can count on every single day. We don't add features just to pad a feature list. We listen to parents, test products in real homes, and make essentials that truly earn their place at the family table.</p>
<p>Every Nimova product focuses on the details that actually matter: <b>100% food-grade, BPA-free materials, dishwasher-safe designs, and soft, comfortable forms</b> sized for little hands learning to feed themselves. Every Nimova product is tested and refined by real parents before reaching your home. Because the best products aren't <b><i>just made for parents, they're shaped by listening to them</i></b>.</p>` },
  { handle: "contact", title: "Contact", bodyHtml: `<p>Questions about an order or a product? Email us and the team replies within a working day.</p>` },
];

export const HOME_BLOCKS: { type: string; data: Record<string, unknown> }[] = [
  { type: "hero", data: { image: "/img/hero.jpg", title: "Introducing nimova", text: "Thoughtful, practical baby feeding essentials, designed with parents and made for daily use.", ctaLabel: "Shop now", ctaHref: "/collections/all" } },
  { type: "products", data: { title: "Shop the range", handles: ["mealtime-starter-set", "firsthold-spoon-fork", "3-in-1-baby-bowl", "softstart-divided-plate"] } },
  { type: "banner", data: { image: "/img/banner-bowl.jpg", title: "3 in one suction bowl", text: "A bowl for purées, a soup cup with its straw filter, and a snack catcher, on a suction base that stays put.", ctaLabel: "Shop the bowl", ctaHref: "/products/3-in-1-baby-bowl", tone: "soft" } },
  { type: "banner", data: { image: "/img/banner-cutlery.jpg", title: "First Hold Spoon & Fork", text: "Stainless heads and easy-grip handles for first self-feeding, with a travel case for the diaper bag.", ctaLabel: "Shop now", ctaHref: "/products/firsthold-spoon-fork", tone: "peach", flip: true } },
  { type: "values", data: { items: [["Designed with parents", "Shaped by listening to parents and testing in real homes."], ["Made for daily use", "Food-grade, BPA-free and dishwasher-safe."], ["Thoughtful essentials", "Only the details that earn a place at the table."]] } },
  { type: "journal", data: { title: "The Nimova Journal", blog: "news" } },
  { type: "soon", data: { title: "Dropping in a few weeks", items: ["Full Body Bib with Travel Bag", "Lightweight Pacifier Set of 2", "Silicone Pacifier 2-Pack", "Puree Spoon Set", "3-in-1 Training & Sippy Cup", "Training Straw Cup"] } },
];
