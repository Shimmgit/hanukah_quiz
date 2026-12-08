import type { Question } from "./types";

export type { Question };

/**
 * Most questions are from ליאת ונגרובסקי's Hanukkah quiz.
 * Five language questions stay from the Academy of the Hebrew Language, Kislev 5787.
 */
const QUESTION_MS = 40_000;

export function durationFor(question: Question) {
  return question.durationMs ?? QUESTION_MS;
}

export const QUESTIONS: Question[] = [
  {
    id: "miracle",
    night: 1,
    prompt: "מהו הנס המרכזי שמציינים בהדלקת נרות חנוכה?",
    choices: ["ניצחון מעטים מול רבים", "פך השמן הספיק לשמונה ימים", "קריעת ים סוף", "לחם הפנים"],
    correct: 1,
  },
  {
    id: "menorah-name",
    night: 1,
    prompt: "מהו השם המסורתי של החנוכייה?",
    choices: ["חשמונאית", "מנורה", "מנור", "מנורת חנוכה"],
    correct: 3,
    note: "שאלת האקדמיה ללשון. השם המסורתי הוא מנורת חנוכה.",
  },
  {
    id: "shamash",
    night: 2,
    prompt: "מיהו הנר שממנו מדליקים את שאר הנרות בחנוכייה?",
    choices: ["נר נשמה", "נר לי דקיק", "השמש", "הנר הראשון"],
    correct: 2,
  },
  {
    id: "where-light",
    night: 2,
    prompt: "היכן עדיף להניח את החנוכייה הדולקת?",
    choices: [
      "בחדר השינה ליד המיטה",
      "בתוך ארון תשמישי קדושה",
      "בפתח הבית מבחוץ, או בחלון לרשות הרבים",
      "במחסן",
    ],
    correct: 2,
    note: "כדי לפרסם את הנס: בפתח מול המזוזה, או בחלון שפונה החוצה.",
  },
  {
    id: "poll-filling",
    night: 2,
    poll: true,
    prompt: "מילוי סופגנייה האהוב עליך ביותר?",
    choices: ["שוקולד / ריבת חלב", "ריבת תות קלאסית", "משהו מיוחד (פיסטוק / חלווה)", "בלי מילוי בכלל"],
    correct: -1,
  },
  {
    id: "when-light",
    night: 3,
    prompt: "מתי מצווה מן המובחר להדליק את נרות החנוכה?",
    choices: ["בצהריים לפני מנחה", "רק אחרי שכולם ישנים", "בחצות הלילה", "מיד לאחר שקיעת החמה"],
    correct: 3,
  },
  {
    id: "olive-oil",
    night: 3,
    prompt: "מאיזה חומר מצווה מן המובחר להכין את נרות החנוכה?",
    choices: ["שעווה צבעונית", "שמן קנולה", "שמן זית זך", "שמן קוקוס"],
    correct: 2,
  },
  {
    id: "bialik-dreidel",
    night: 3,
    double: true,
    prompt: "כיצד נקרא הסביבון בלשונו של חיים נחמן ביאליק?",
    choices: ["כִּרְכָּר", "סַב", "גַּלְגִּלּוֹן", "חֲזַרְזַר"],
    correct: 0,
    note: "שאלת האקדמיה ללשון. ביאליק חידש כִּרְכָּר. את ״סביבון״ חידש איתמר בן־אב״י.",
  },
  {
    id: "dolek",
    night: 3,
    prompt: "הנר דולק או דלוק?",
    choices: ["הנר דולק", "הנר דלוק", "שתי התשובות נכונות"],
    correct: 2,
    note: "שאלת האקדמיה ללשון. כבר בספרות חז״ל יש נרות דולקים וגם נרות דלוקים.",
  },
  {
    id: "shabbat-order",
    night: 4,
    prompt: "בערב שבת מדליקים גם נרות שבת וגם נרות חנוכה. מה סדר ההדלקה?",
    choices: [
      "קודם נרות חנוכה, ואחר כך נרות שבת",
      "קודם נרות שבת, ואחר כך נרות חנוכה",
      "נרות חנוכה רק אחרי שנכנסה השבת",
      "את שניהם ביחד, באותו רגע",
    ],
    correct: 0,
    note: "כל עוד מותר להדליק, מדליקים קודם חנוכה ואחר כך שבת.",
  },
  {
    id: "light-direction",
    night: 4,
    prompt: "איזה נר מדליקים ראשון בכל ערב?",
    choices: [
      "הנר הוותיק, הימני ביותר",
      "הנר החדש, השמאלי ביותר",
      "מה זה משנה העיקר שידלק",
      "הנר האמצעי",
    ],
    correct: 1,
  },
  {
    id: "al-hanisim",
    night: 4,
    prompt: "איזה קטע מוסיפים בתפילת העמידה ובברכת המזון בכל ימי החנוכה?",
    choices: ["יעלה ויבוא", "על הניסים", "אתה חוננתנו", "עננו"],
    correct: 1,
  },
  {
    id: "hallel",
    night: 5,
    prompt: "מה אומרים בכל יום מימי חנוכה?",
    choices: ["תיקון הכללי", "קבלת שבת", "שירת הים", "הלל שלם"],
    correct: 3,
  },
  {
    id: "poll-custom",
    night: 5,
    poll: true,
    prompt: "איזה ממנהגי החג אהוב עליך ביותר?",
    choices: ["משחק בסביבונים", "סופגניות ולביבות", "דמי חנוכה ושירים", "הדלקת הנרות עם המשפחה"],
    correct: -1,
  },
  {
    id: "blessings-rest",
    night: 5,
    prompt: "כמה ברכות מברכים מהנר השני והלאה?",
    choices: ["3 ברכות", "ברכה אחת", "לא מברכים בכלל", "2 ברכות"],
    correct: 3,
  },
  {
    id: "pach-or-pach",
    night: 5,
    prompt: "מה אומרים: נס פך השמן או נס פח השמן?",
    choices: ["פך השמן", "פח השמן", "שתי התשובות נכונות"],
    correct: 0,
    note: "שאלת האקדמיה ללשון. פך הוא כד קטן. פח הוא לוח מתכת או מכל מפח.",
  },
  {
    id: "blessings-first",
    night: 6,
    prompt: "כמה ברכות מברכים בלילה הראשון של חנוכה, לפני ההדלקה?",
    choices: ["2 ברכות", "ברכה אחת", "3 ברכות", "4 ברכות"],
    correct: 2,
    note: "להדליק, שעשה ניסים, ובלילה הראשון גם שהחיינו.",
  },
  {
    id: "eight-candles-gender",
    night: 7,
    prompt: "כיצד נכון לומר?",
    choices: [
      "שמונֶה נרות ושמש, ובכל החג ארבעים וארבע נרות",
      "שמונֶה נרות ושמש, ובכל החג ארבעים וארבעה נרות",
      "שמונָה נרות ושמש, ובכל החג ארבעים וארבע נרות",
      "שמונָה נרות ושמש, ובכל החג ארבעים וארבעה נרות",
    ],
    correct: 3,
    double: true,
    note: "שאלת האקדמיה ללשון. נרות ממין זכר: שמונה נרות, ארבעים וארבעה נרות.",
  },
  {
    id: "fry-sufganiya",
    night: 7,
    prompt: "במה מטגנים סופגניות?",
    choices: ["חומוס", "שמן כלשהו", "שמן זית זך בלבד", "מיץ תפוזים"],
    correct: 1,
  },
  {
    id: "candle-count",
    night: 8,
    prompt: "כמה נרות מדליקים בכל שמונת הימים, כולל השמש?",
    choices: ["40 נרות", "63 נרות", "50 נרות", "44 נרות"],
    correct: 3,
    note: "36 נרות המצווה, ועוד שמש אחד בכל יום.",
  },
];

function assertDeck(items: Question[]) {
  if (items.length < 8) {
    throw new Error(`החפיסה קצרה מדי: ${items.length}`);
  }
  if (items[0]?.night !== 1) {
    throw new Error("החפיסה צריכה להיפתח בנר הראשון");
  }
  let last: Question["night"] = 1;
  for (const item of items) {
    if (item.night < last || item.night > last + 1) {
      throw new Error(`סדר הנרות נשבר בשאלה ${item.id}`);
    }
    last = item.night;
    if (item.choices.length < 2 || item.choices.length > 4) {
      throw new Error(`מספר תשובות לא תקין בשאלה ${item.id}`);
    }
    if (!item.poll && (item.correct < 0 || item.correct >= item.choices.length)) {
      throw new Error(`תשובה לא תקינה בשאלה ${item.id}`);
    }
  }
  if (last !== 8) {
    throw new Error("החפיסה צריכה להסתיים בנר השמיני");
  }
  for (let night = 1; night <= 8; night += 1) {
    if (!items.some((item) => item.night === night)) {
      throw new Error(`חסרות שאלות לנר ${night}`);
    }
  }
}

assertDeck(QUESTIONS);
