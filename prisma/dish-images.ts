// dish name -> local photo (public/dishes, credits in public/dishes/CREDITS.md)
export const DISH_IMAGES: Record<string, string> = {
  "Assiette de pâtisseries": "assiette-de-patisseries", "Briouates au fromage": "briouates-au-fromage", "Brochettes de bœuf": "brochettes-de-boeuf",
  "Café noir": "cafe-noir", "Couscous aux légumes": "couscous-aux-legumes", "Couscous royal": "couscous-royal", "Eau minérale 50cl": "eau-minerale",
  "Harira": "harira", "Jus d'orange pressé": "jus-d-orange", "Kefta grillée": "kefta-grillee", "Limonade menthe": "limonade-menthe",
  "Merguez maison": "merguez-maison", "Pastilla au lait": "pastilla-au-lait", "Pastilla au poulet": "pastilla-au-poulet", "Poulet rôti": "poulet-roti",
  "Salade d'oranges à la cannelle": "salade-d-oranges", "Salade marocaine": "salade-marocaine", "Tajine d'agneau aux pruneaux": "tajine-d-agneau",
  "Tajine de poulet aux olives": "tajine-de-poulet", "Thé à la menthe": "the-a-la-menthe", "Zaalouk": "zaalouk",
};
export const dishImage = (name: string) => (DISH_IMAGES[name] ? `/dishes/${DISH_IMAGES[name]}.jpg` : null);
