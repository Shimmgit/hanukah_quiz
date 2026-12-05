const NIGHTS = ["", "ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שביעי", "שמיני"];

export function nightTitle(night: number) {
  if (night < 1 || night > 8) return "";
  return `נר ${NIGHTS[night]}`;
}
