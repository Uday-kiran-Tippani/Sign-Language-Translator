const STOP_WORDS = new Set([
  "a", "an", "the", "is", "am", "are", "was", "were", "be", "been", "being",
  "do", "does", "did", "will", "would", "could", "should", "shall", "may",
  "might", "must", "to", "of", "in", "for", "on", "with", "at", "by",
  "from", "as", "into", "through", "during", "before", "after", "above",
  "below", "between", "under", "again", "further", "then", "once",
  "very", "just", "also", "so", "than", "too", "quite", "rather",
]);

const PRONOUN_MAP: Record<string, string> = {
  "i": "I",
  "me": "I",
  "my": "MY",
  "mine": "MY",
  "myself": "I",
  "you": "YOU",
  "your": "YOUR",
  "yours": "YOUR",
  "yourself": "YOU",
  "he": "HE",
  "him": "HE",
  "his": "HIS",
  "himself": "HE",
  "she": "SHE",
  "her": "SHE",
  "hers": "HER",
  "herself": "SHE",
  "it": "IT",
  "its": "IT",
  "we": "WE",
  "us": "WE",
  "our": "OUR",
  "ours": "OUR",
  "they": "THEY",
  "them": "THEY",
  "their": "THEIR",
  "theirs": "THEIR",
};

const VERB_BASE_FORMS: Record<string, string> = {
  "going": "GO",
  "goes": "GO",
  "went": "GO",
  "gone": "GO",
  "coming": "COME",
  "comes": "COME",
  "came": "COME",
  "eating": "EAT",
  "eats": "EAT",
  "ate": "EAT",
  "eaten": "EAT",
  "drinking": "DRINK",
  "drinks": "DRINK",
  "drank": "DRINK",
  "drunk": "DRINK",
  "sleeping": "SLEEP",
  "sleeps": "SLEEP",
  "slept": "SLEEP",
  "running": "RUN",
  "runs": "RUN",
  "ran": "RUN",
  "walking": "WALK",
  "walks": "WALK",
  "walked": "WALK",
  "talking": "TALK",
  "talks": "TALK",
  "talked": "TALK",
  "working": "WORK",
  "works": "WORK",
  "worked": "WORK",
  "playing": "PLAY",
  "plays": "PLAY",
  "played": "PLAY",
  "learning": "LEARN",
  "learns": "LEARN",
  "learned": "LEARN",
  "teaching": "TEACH",
  "teaches": "TEACH",
  "taught": "TEACH",
  "helping": "HELP",
  "helps": "HELP",
  "helped": "HELP",
  "wanting": "WANT",
  "wants": "WANT",
  "wanted": "WANT",
  "needing": "NEED",
  "needs": "NEED",
  "needed": "NEED",
  "liking": "LIKE",
  "likes": "LIKE",
  "liked": "LIKE",
  "loving": "LOVE",
  "loves": "LOVE",
  "loved": "LOVE",
  "knowing": "KNOW",
  "knows": "KNOW",
  "knew": "KNOW",
  "known": "KNOW",
  "thinking": "THINK",
  "thinks": "THINK",
  "thought": "THINK",
  "seeing": "SEE",
  "sees": "SEE",
  "saw": "SEE",
  "seen": "SEE",
  "saying": "SAY",
  "says": "SAY",
  "said": "SAY",
  "making": "MAKE",
  "makes": "MAKE",
  "made": "MAKE",
  "giving": "GIVE",
  "gives": "GIVE",
  "gave": "GIVE",
  "given": "GIVE",
  "taking": "TAKE",
  "takes": "TAKE",
  "took": "TAKE",
  "taken": "TAKE",
  "buying": "BUY",
  "buys": "BUY",
  "bought": "BUY",
  "sitting": "SIT",
  "sits": "SIT",
  "sat": "SIT",
  "standing": "STAND",
  "stands": "STAND",
  "stood": "STAND",
  "reading": "READ",
  "reads": "READ",
  "writing": "WRITE",
  "writes": "WRITE",
  "wrote": "WRITE",
  "written": "WRITE",
  "living": "LIVE",
  "lives": "LIVE",
  "lived": "LIVE",
  "studying": "STUDY",
  "studies": "STUDY",
  "studied": "STUDY",
};

const NEGATION_WORDS = new Set(["not", "no", "never", "n't", "don't", "doesn't", "didn't", "won't", "wouldn't", "couldn't", "shouldn't", "can't", "isn't", "aren't", "wasn't", "weren't"]);

const QUESTION_WORDS = new Set(["what", "where", "when", "who", "why", "how", "which"]);

export type SignLanguageType = "ASL" | "ISL";

export function transformToSignGrammar(text: string, language: SignLanguageType): string {
  const cleaned = text.replace(/[^\w\s'-]/g, "").trim();
  if (!cleaned) return "";

  const words = cleaned.toLowerCase().split(/\s+/);

  let isNegative = false;
  let isQuestion = false;
  let questionWord = "";

  const filtered: string[] = [];
  for (const word of words) {
    if (NEGATION_WORDS.has(word) || word.includes("n't")) {
      isNegative = true;
      continue;
    }

    if (QUESTION_WORDS.has(word)) {
      isQuestion = true;
      questionWord = word.toUpperCase();
      continue;
    }

    if (STOP_WORDS.has(word)) continue;

    if (PRONOUN_MAP[word]) {
      filtered.push(PRONOUN_MAP[word]);
    } else if (VERB_BASE_FORMS[word]) {
      filtered.push(VERB_BASE_FORMS[word]);
    } else {
      filtered.push(word.toUpperCase());
    }
  }

  if (language === "ASL") {
    if (isQuestion && questionWord) {
      filtered.push(questionWord);
    }
    if (isNegative) {
      filtered.push("NOT");
    }
  } else {
    if (isNegative) {
      const verbIndex = filtered.findIndex(w =>
        Object.values(VERB_BASE_FORMS).includes(w)
      );
      if (verbIndex >= 0) {
        filtered.splice(verbIndex + 1, 0, "NOT");
      } else {
        filtered.push("NOT");
      }
    }
    if (isQuestion && questionWord) {
      filtered.unshift(questionWord);
    }
  }

  return filtered.join(" ");
}

export function getSignWords(text: string): string[] {
  return text.split(/\s+/).filter(w => w.length > 0);
}

export const COMMON_SIGNS: Record<string, { asl: string; isl: string }> = {
  "HELLO": { asl: "Open hand wave near forehead", isl: "Namaste gesture, palms together" },
  "THANK": { asl: "Flat hand from chin forward", isl: "Right hand touches forehead, moves down" },
  "YOU": { asl: "Point index finger forward", isl: "Point index finger forward" },
  "I": { asl: "Point to chest with index", isl: "Point to chest with index" },
  "PLEASE": { asl: "Flat hand circles on chest", isl: "Open palm gesture near chest" },
  "SORRY": { asl: "Fist circles on chest", isl: "Touch forehead, bring hand down" },
  "YES": { asl: "Fist nods up and down", isl: "Head nod with open palm" },
  "NO": { asl: "Index and middle finger tap thumb", isl: "Wave hand side to side" },
  "HELP": { asl: "Fist on open palm, lift up", isl: "Both palms up, lift gesture" },
  "WANT": { asl: "Both hands claw, pull toward body", isl: "Hand reaches forward, pulls back" },
  "NEED": { asl: "X handshape nods down", isl: "Fist taps chest" },
  "GO": { asl: "Both index fingers point and arc forward", isl: "Flat hand moves forward" },
  "COME": { asl: "Index fingers beckon toward body", isl: "Hand beckons toward body" },
  "EAT": { asl: "Flat O hand taps mouth", isl: "Fingers touch lips repeatedly" },
  "DRINK": { asl: "C hand tilts to mouth", isl: "Cupped hand to mouth" },
  "WATER": { asl: "W hand taps chin twice", isl: "Cupped hand scooping gesture" },
  "FOOD": { asl: "Flat O taps mouth", isl: "Fingers pinch, touch mouth" },
  "HOME": { asl: "Flat O moves from chin to cheek", isl: "Both hands form roof shape" },
  "SCHOOL": { asl: "Clap hands twice", isl: "Open book gesture" },
  "WORK": { asl: "Fists tap together twice", isl: "Fists alternate tapping" },
  "FRIEND": { asl: "Index fingers hook and reverse", isl: "Handshake gesture" },
  "FAMILY": { asl: "F hands circle forward", isl: "Both arms gather inward" },
  "LOVE": { asl: "Cross arms over chest", isl: "Both hands press to heart" },
  "GOOD": { asl: "Flat hand from chin forward down", isl: "Thumbs up" },
  "BAD": { asl: "Flat hand from chin, flip down", isl: "Thumbs down" },
  "HAPPY": { asl: "Flat hand brushes up on chest twice", isl: "Both hands circle near face" },
  "SAD": { asl: "Both hands drop down face", isl: "Index finger traces tear down cheek" },
  "LEARN": { asl: "Take from book to forehead", isl: "Point to head, then book" },
  "TEACH": { asl: "Both flat O hands move from forehead out", isl: "Hand moves from head outward" },
  "UNDERSTAND": { asl: "Index flicks up near forehead", isl: "Point to forehead, nod" },
  "NAME": { asl: "H fingers tap together", isl: "Point to self, spell gesture" },
  "WHAT": { asl: "Palms up, shake side to side", isl: "Open hand, questioning shake" },
  "WHERE": { asl: "Index finger wags side to side", isl: "Point around with index" },
  "WHEN": { asl: "Index circles then points", isl: "Point to wrist (watch area)" },
  "WHY": { asl: "Touch forehead, Y handshape", isl: "Open palm, questioning gesture" },
  "HOW": { asl: "Both fists knuckle roll out and up", isl: "Both palms up, questioning" },
  "NOT": { asl: "Thumb under chin, flick forward", isl: "Wave index finger side to side" },
  "MY": { asl: "Flat hand on chest", isl: "Pat chest with palm" },
  "YOUR": { asl: "Push flat hand toward person", isl: "Point palm toward person" },
  "MORE": { asl: "Both flat O hands tap together", isl: "Pinch fingers, move up" },
  "STOP": { asl: "Flat hand chops into open palm", isl: "Open palm faces forward" },
  "WAIT": { asl: "Both hands wiggle fingers, palms up", isl: "Hold up open palm" },
  "SIT": { asl: "Two bent fingers sit on other two", isl: "Pat downward with flat hand" },
  "STAND": { asl: "V fingers stand on palm", isl: "Flat hand rises upward" },
  "WALK": { asl: "Both hands alternate flat walking motion", isl: "Fingers walk forward" },
  "RUN": { asl: "L hands, thumbs hook, wiggle index", isl: "Quick alternating hand motion" },
  "SLEEP": { asl: "Open hand draws down over face", isl: "Head tilts, hands together by cheek" },
  "THINK": { asl: "Index finger touches forehead", isl: "Point to temple" },
  "SEE": { asl: "V hand from eyes outward", isl: "Point to eyes, then outward" },
  "TALK": { asl: "Index finger moves from mouth repeatedly", isl: "Hand opens/closes near mouth" },
  "LISTEN": { asl: "Cup hand behind ear", isl: "Point to ear" },
  "READ": { asl: "V hand scans open palm", isl: "Eyes scan open palm" },
  "WRITE": { asl: "Pinch fingers write on palm", isl: "Pen motion on open palm" },
  "LIKE": { asl: "Thumb and middle finger pull from chest", isl: "Thumbs up near chest" },
  "BIG": { asl: "Both L hands move apart", isl: "Both hands spread wide apart" },
  "SMALL": { asl: "Both flat hands move close together", isl: "Pinch fingers close together" },
  "FAST": { asl: "Both L hands snap into S", isl: "Quick forward hand motion" },
  "SLOW": { asl: "Hand slowly slides up other hand", isl: "Slow forward hand motion" },
  "HOT": { asl: "Claw hand turns from mouth outward", isl: "Fan face with hand" },
  "COLD": { asl: "Both fists shake near body", isl: "Arms cross, shiver motion" },
  "TODAY": { asl: "Both Y hands drop, then palm points down", isl: "Point down to ground" },
  "TOMORROW": { asl: "Thumb on cheek moves forward", isl: "Hand moves forward from face" },
  "YESTERDAY": { asl: "Thumb touches cheek then ear", isl: "Hand moves backward over shoulder" },
  "MORNING": { asl: "Flat hand in crook of elbow rises", isl: "Hand rises from horizon" },
  "NIGHT": { asl: "Bent hand drops over other arm", isl: "Both hands come together, close" },
  "BOY": { asl: "Flat hand grabs brim at forehead", isl: "Point, then masculine marker" },
  "GIRL": { asl: "Thumb traces jaw", isl: "Point, then feminine marker" },
  "MAN": { asl: "Open hand at forehead moves to chest", isl: "Strong fist gesture" },
  "WOMAN": { asl: "Open hand at chin moves to chest", isl: "Graceful hand near face" },
  "MOTHER": { asl: "Open hand thumb on chin", isl: "Point to self, cradle arms" },
  "FATHER": { asl: "Open hand thumb on forehead", isl: "Point to self, strong gesture" },
  "BABY": { asl: "Rock arms like holding baby", isl: "Rock arms like holding baby" },
  "DOCTOR": { asl: "D hand taps wrist pulse", isl: "Check pulse on wrist" },
  "MONEY": { asl: "Flat O hand taps open palm", isl: "Rub thumb against fingers" },
  "TIME": { asl: "Index taps wrist", isl: "Tap wrist" },
  "BEAUTIFUL": { asl: "Open hand circles face, closes", isl: "Circle face with fingers" },
  "SICK": { asl: "Middle finger taps forehead and stomach", isl: "Hold stomach, grimace gesture" },
  "PLAY": { asl: "Y hands shake", isl: "Both hands bounce playfully" },
  "STUDY": { asl: "Wiggle fingers at open palm book", isl: "Open book, read gesture" },
  "GIVE": { asl: "Both flat O hands push forward", isl: "Open palm extends forward" },
  "TAKE": { asl: "Open hand grabs and pulls", isl: "Grab motion toward self" },
  "MAKE": { asl: "Both S hands twist on top of each other", isl: "Shaping motion with hands" },
  "BUY": { asl: "Flat hand picks from palm forward", isl: "Count money, hand forward" },
  "SELL": { asl: "Both flat O hands push outward down", isl: "Hand extends forward with item" },
};

export const ASL_ALPHABET: Record<string, string> = {
  A: "Fist with thumb beside",
  B: "Flat hand, fingers together, thumb tucked",
  C: "Curved hand like holding a ball",
  D: "Index up, other fingers touch thumb",
  E: "Fingers curled, thumb tucked under",
  F: "O with index and thumb, other fingers up",
  G: "Index and thumb point sideways",
  H: "Index and middle point sideways",
  I: "Pinky up, fist closed",
  J: "Pinky up, trace J in air",
  K: "Index and middle up, thumb between",
  L: "L shape with index and thumb",
  M: "Thumb under three fingers on palm",
  N: "Thumb under two fingers on palm",
  O: "All fingers and thumb form O shape",
  P: "K handshape pointing down",
  Q: "G handshape pointing down",
  R: "Index and middle crossed",
  S: "Fist with thumb over fingers",
  T: "Thumb between index and middle",
  U: "Index and middle up together",
  V: "Index and middle up, spread (peace sign)",
  W: "Index, middle, ring up and spread",
  X: "Index finger bent like hook",
  Y: "Thumb and pinky out (hang loose)",
  Z: "Index draws Z in air",
};
