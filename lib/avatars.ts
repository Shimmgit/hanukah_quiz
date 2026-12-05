export type AvatarDef = {
  id: string;
  label: string;
  short: string;
};

export const AVATARS: AvatarDef[] = [
  { id: "dreidel-nun", label: "סביבון נ", short: "נ" },
  { id: "dreidel-gimel", label: "סביבון ג", short: "ג" },
  { id: "dreidel-hei", label: "סביבון ה", short: "ה" },
  { id: "dreidel-pe", label: "סביבון פ", short: "פ" },
  { id: "donut-jam", label: "סופגניית ריבה", short: "ריבה" },
  { id: "donut-chocolate", label: "סופגניית שוקולד", short: "שוקולד" },
  { id: "donut-pink", label: "סופגנייה מצופה", short: "ציפוי" },
  { id: "latke", label: "לביבה", short: "לביבה" },
  { id: "jug", label: "פך שמן", short: "פך" },
  { id: "shamash", label: "נר שמש", short: "שמש" },
  { id: "gelt", label: "מטבע", short: "מטבע" },
  { id: "olive", label: "זית", short: "זית" },
  { id: "lion", label: "אריה", short: "אריה" },
  { id: "flame", label: "להבה", short: "להבה" },
  { id: "star", label: "מגן דוד", short: "מגן" },
  { id: "gift", label: "מתנה", short: "מתנה" },
];

export const AVATAR_IDS = new Set(AVATARS.map((avatar) => avatar.id));
