/**
 * Story & Emotion Engine for "ระหว่างเรา (The Memories Between Us)"
 * Inspired by VichaCheewit's state-driven narrative, dynamic text interpolation,
 * character pose swapping, mood transitions, and 5-branch ending archetypes.
 */

export const PAPER_MOOD_THEMES = {
  warm: {
    id: 'warm',
    paperBg: '#FAF6F0',
    outerStage: '#2B2521',
    accent: '#6E8A9E',
    topWash: [218, 196, 168],
    botWash: [232, 220, 200],
    frameInk: [124, 101, 86],
    moteInk: [152, 120, 96],
    dreamyEdge: null,
  },
  nostalgic: {
    id: 'nostalgic',
    paperBg: '#F6EFE4',
    outerStage: '#2A2420',
    accent: '#7A8C99',
    topWash: [214, 189, 158],
    botWash: [227, 211, 189],
    frameInk: [122, 98, 82],
    moteInk: [160, 126, 94],
    dreamyEdge: null,
  },
  twilight: {
    id: 'twilight',
    paperBg: '#EEF2F6',
    outerStage: '#222830',
    accent: '#5E7C92',
    topWash: [110, 138, 158],
    botWash: [198, 213, 224],
    frameInk: [96, 120, 140],
    moteInk: [104, 134, 156],
    dreamyEdge: [156, 182, 202],
  },
  rainy: {
    id: 'rainy',
    paperBg: '#E9EFF4',
    outerStage: '#1F262E',
    accent: '#56758C',
    topWash: [98, 127, 150],
    botWash: [188, 206, 220],
    frameInk: [88, 114, 136],
    moteInk: [95, 126, 150],
    dreamyEdge: [142, 170, 192],
  },
  dawn: {
    id: 'dawn',
    paperBg: '#FBF4E8',
    outerStage: '#2D2520',
    accent: '#6E8A9E',
    topWash: [235, 196, 150],
    botWash: [239, 222, 194],
    frameInk: [138, 106, 82],
    moteInk: [186, 138, 92],
    dreamyEdge: [236, 196, 154],
  },
  golden: {
    id: 'golden',
    paperBg: '#FAF1E3',
    outerStage: '#2E241E',
    accent: '#B8764C',
    topWash: [232, 179, 132],
    botWash: [237, 212, 182],
    frameInk: [142, 102, 76],
    moteInk: [192, 132, 88],
    dreamyEdge: [238, 188, 146],
  },
};

export const MEMORY_ARCHETYPES = {
  'gentle-keeper': {
    id: 'gentle-keeper',
    title: 'ผู้เก็บรักษาความทรงจำอย่างอ่อนโยน',
    englishTitle: 'The Gentle Keeper',
    hashtag: '#ความทรงจำที่เติบโตไปพร้อมกัน',
    mood: 'dawn',
    accentHex: '#B8764C',
    softBgHex: '#FAF1E3',
    badgeBg: 'rgba(184, 118, 76, 0.14)',
    badgeText: '#8C522E',
    summary:
      'คุณเรียนรู้ที่จะวางเรื่องราวเก่า ๆ ไว้ในมุมที่อบอุ่นของหัวใจ แม้บางวันจะยังนึกถึงอยู่บ้าง แต่คุณก็ยอมรับความจริงและยิ้มให้กับสิ่งที่เคยเกิดขึ้นได้แล้ว',
    blessing:
      'ขอบคุณหัวใจที่ยังคงอ่อนโยนกับอดีต และใจดีกับตัวเองในวันนี้เสมอนะ',
    emblem: 'pressed_flower',
  },
  'rainy-wanderer': {
    id: 'rainy-wanderer',
    title: 'นักเดินทางกลางสายฝนแห่งความทรงจำ',
    englishTitle: 'The Rainy Wanderer',
    hashtag: '#อนุญาตให้ตัวเองคิดถึงได้นะ',
    mood: 'rainy',
    accentHex: '#56758C',
    softBgHex: '#EBF1F6',
    badgeBg: 'rgba(86, 117, 140, 0.14)',
    badgeText: '#3F5C73',
    summary:
      'ความทรงจำบางเรื่องยังคงชัดเจนและหนักแน่นอยู่ในใจคุณในวันนี้ ไม่แปลกเลยหากบางคืนยังมีฝนตกเบา ๆ ในความรู้สึก เพราะนั่นแปลว่าครั้งหนึ่งคุณเคยรักอย่างตั้งใจมากจริง ๆ',
    blessing:
      'ไม่จำเป็นต้องรีบหายดีในวันเดียว ค่อย ๆ เดินต่อไปทีละก้าวในจังหวะของตัวเองก็พอ',
    emblem: 'rain_umbrella',
  },
  'hopeful-horizon': {
    id: 'hopeful-horizon',
    title: 'ผู้เฝ้ารอแสงแรกของเช้าวันใหม่',
    englishTitle: 'The Hopeful Horizon',
    hashtag: '#ความหวังที่ยังอบอุ่นในใจ',
    mood: 'golden',
    accentHex: '#C28246',
    softBgHex: '#FCF3E6',
    badgeBg: 'rgba(194, 130, 70, 0.15)',
    badgeText: '#8E5825',
    summary:
      'ในหัวใจของคุณยังมีพื้นที่เล็ก ๆ ให้กับความเป็นไปได้และความปรารถนาดี ไม่ว่าเส้นทางข้างหน้าจะได้กลับมาพบกันอีกหรือไม่ ความรู้สึกจริงใจที่คุณมีก็งดงามเสมอ',
    blessing:
      'ขอให้วันข้างหน้าพาความสบายใจและคำตอบที่อ่อนโยนที่สุดมาให้คุณนะ',
    emblem: 'sunrise_window',
  },
  'unspoken-letter': {
    id: 'unspoken-letter',
    title: 'ผู้เก็บถ้อยคำไว้ในซองจดหมาย',
    englishTitle: 'The Unspoken Letter',
    hashtag: '#ถ้อยคำที่รอวันวางลงอย่างเบาใจ',
    mood: 'nostalgic',
    accentHex: '#7A635D',
    softBgHex: '#F5EFEA',
    badgeBg: 'rgba(122, 99, 93, 0.14)',
    badgeText: '#5C4843',
    summary:
      'ยังมีบางประโยคหรือบางคำถามที่ค้างอยู่ในใจรอวันที่จะถูกเข้าใจ การได้ลองเขียนหรือทบทวนมันออกมาในวันนี้ คือจุดเริ่มต้นของการปลดปล่อยให้ใจเบาขึ้นทีละน้อย',
    blessing:
      'บางคำตอบอาจไม่จำเป็นต้องมาจากใครอีกคน นอกจากความเข้าใจที่เรามอบให้ตัวเอง',
    emblem: 'sealed_letter',
  },
  'new-chapter': {
    id: 'new-chapter',
    title: 'ผู้ก้าวเดินสู่หน้ากระดาษบทใหม่',
    englishTitle: 'The New Chapter',
    hashtag: '#ขอบคุณอดีตที่พาเรามาถึงวันนี้',
    mood: 'warm',
    accentHex: '#5B8276',
    softBgHex: '#F1F6F3',
    badgeBg: 'rgba(91, 130, 118, 0.14)',
    badgeText: '#3F6358',
    summary:
      'คุณได้ปิดสมุดบทเก่าลงอย่างสงบและพร้อมเขียนเรื่องราวบทใหม่ของชีวิตแล้ว อดีตไม่ได้รั้งคุณไว้อีกต่อไป แต่กลายเป็นบทเรียนที่ทำให้คุณรู้จักตัวเองมากขึ้น',
    blessing:
      'ขอให้หน้ากระดาษถัดไปเต็มไปด้วยเรื่องราวที่ทำให้คุณยิ้มได้กว้างกว่าเดิมนะ',
    emblem: 'paper_plane',
  },
};

/**
 * Compute one of 5 emotional archetypes from survey answers
 * (mirrors VichaCheewit's calculate_branch pattern)
 */
export function calculateMemoryArchetype(answers = {}) {
  const q5 = answers.q5?.choice || '';
  const q13 = answers.q13?.choice || '';
  const q17 = answers.q17?.choice || '';
  const q18 = answers.q18?.choice || '';

  if (
    q17 === 'ไม่ได้คิดถึงแล้ว' ||
    (q13 === 'รู้สึกโล่งใจ' && q5 === 'แทบไม่ได้นึกถึง')
  ) {
    return MEMORY_ARCHETYPES['new-chapter'];
  }

  if (
    q17 === 'ยังมีความหวังว่าจะกลับมาเป็นเหมือนเดิม' ||
    q18 === 'อยากกลับไปเริ่มต้นใหม่'
  ) {
    return MEMORY_ARCHETYPES['hopeful-horizon'];
  }

  if (
    q17 === 'ยังมีเรื่องที่ค้างคาใจ' ||
    q18 === 'อยากขอโทษหรือพูดบางสิ่งที่ยังค้างคาใจ'
  ) {
    return MEMORY_ARCHETYPES['unspoken-letter'];
  }

  if (
    q17 === 'ยังคิดถึง แต่ยอมรับความสัมพันธ์ที่จบลงแล้ว' &&
    q13 !== 'เศร้าหรือเสียใจ' &&
    q13 !== 'เสียดายกับสิ่งที่ผ่านมา'
  ) {
    return MEMORY_ARCHETYPES['gentle-keeper'];
  }

  if (
    q13 === 'เศร้าหรือเสียใจ' ||
    q13 === 'เสียดายกับสิ่งที่ผ่านมา' ||
    q13 === 'คิดถึงเขามากกว่าเดิม' ||
    q5 === 'เกือบทุกวัน'
  ) {
    return MEMORY_ARCHETYPES['rainy-wanderer'];
  }

  return MEMORY_ARCHETYPES['gentle-keeper'];
}

/**
 * Determine active emotional mood + hand-drawn character pose for any scene
 */
export function computeEmotionalState(answers = {}, scene = { type: 'cover', theme: 'cover' }) {
  const theme = scene?.theme || 'cover';
  const q5 = answers.q5?.choice || '';
  const q10 = answers.q10?.choice || '';
  const q13 = answers.q13?.choice || '';
  const q17 = answers.q17?.choice || '';
  const q7Choices = Array.isArray(answers.q7?.choices) ? answers.q7.choices : [];

  const isQ13Melancholic =
    q13 === 'เศร้าหรือเสียใจ' ||
    q13 === 'เสียดายกับสิ่งที่ผ่านมา' ||
    q13 === 'คิดถึงเขามากกว่าเดิม';

  const isMelancholic = isQ13Melancholic || q5 === 'เกือบทุกวัน';

  const isWarmRelieved =
    q13 === 'มีความสุขกับความทรงจำ' || q13 === 'รู้สึกโล่งใจ';

  if (theme === 'cover') {
    return {
      mood: 'warm',
      pose: 'holding_letter',
      paperTheme: PAPER_MOOD_THEMES.warm,
    };
  }

  if (theme === 'part1') {
    return {
      mood: 'warm',
      pose: 'opening_journal',
      paperTheme: PAPER_MOOD_THEMES.warm,
    };
  }

  if (theme === 'part2') {
    const mood = q5 === 'เกือบทุกวัน' ? 'rainy' : 'nostalgic';
    return {
      mood,
      pose: 'gazing_photo',
      paperTheme: PAPER_MOOD_THEMES[mood],
    };
  }

  if (theme === 'part3') {
    const hasHeavyTrigger =
      q7Choices.includes('ความเหงาหรือช่วงเวลาที่อยู่คนเดียว') ||
      q7Choices.includes('เรื่องที่ยังค้างคาใจ');
    const mood = q5 === 'เกือบทุกวัน' || hasHeavyTrigger ? 'rainy' : 'twilight';
    return {
      mood,
      pose: 'train_window',
      paperTheme: PAPER_MOOD_THEMES[mood],
    };
  }

  if (theme === 'part4') {
    if (isWarmRelieved) {
      return {
        mood: 'dawn',
        pose: 'gentle_exhale',
        paperTheme: PAPER_MOOD_THEMES.dawn,
      };
    }
    if (isQ13Melancholic) {
      return {
        mood: 'rainy',
        pose: 'hugging_knees',
        paperTheme: PAPER_MOOD_THEMES.rainy,
      };
    }
    const baseMood = q5 === 'เกือบทุกวัน' ? 'rainy' : 'twilight';
    return {
      mood: baseMood,
      pose: q10 === 'ไม่เคย' ? 'gentle_exhale' : 'reading_chat',
      paperTheme: PAPER_MOOD_THEMES[baseMood],
    };
  }

  if (theme === 'part5') {
    if (
      q17 === 'ยังมีความหวังว่าจะกลับมาเป็นเหมือนเดิม' ||
      q17 === 'ยังมีเรื่องที่ค้างคาใจ'
    ) {
      return {
        mood: 'dawn',
        pose: 'looking_horizon',
        paperTheme: PAPER_MOOD_THEMES.dawn,
      };
    }
    if (q17 === 'ไม่ได้คิดถึงแล้ว' || q17 === 'ยังคิดถึง แต่ยอมรับความสัมพันธ์ที่จบลงแล้ว') {
      return {
        mood: 'dawn',
        pose: 'sunlit_window',
        paperTheme: PAPER_MOOD_THEMES.dawn,
      };
    }
    const mood = isMelancholic ? 'twilight' : 'dawn';
    return {
      mood,
      pose: isMelancholic ? 'looking_horizon' : 'sunlit_window',
      paperTheme: PAPER_MOOD_THEMES[mood],
    };
  }

  if (theme === 'part6') {
    return {
      mood: 'golden',
      pose: 'writing_letter',
      paperTheme: PAPER_MOOD_THEMES.golden,
    };
  }

  // Ending
  const archetype = calculateMemoryArchetype(answers);
  const endMood = archetype.mood || 'golden';
  return {
    mood: endMood,
    pose: 'waving_goodbye',
    paperTheme: PAPER_MOOD_THEMES[endMood] || PAPER_MOOD_THEMES.golden,
  };
}

/**
 * Dynamic Story Beats Interpolation (like VichaCheewit's compile_label)
 * Gently reflects earlier answers in the narrative beats WITHOUT altering any of the 23 research questions.
 */
export function getPersonalizedBeatText(part, beatIndex, baseText, answers = {}) {
  if (!part || !baseText) return baseText;

  // Part 3, beat 0: acknowledge elapsed time from q4
  if (part.id === 'part3' && beatIndex === 0) {
    const q4 = answers.q4?.choice;
    if (q4) {
      const phrase =
        q4 === 'ยังไม่ถึง 1 เดือน'
          ? 'แม้เรื่องราวจะเพิ่งจบลงไปได้ไม่นาน'
          : `แม้เวลาจะผ่านไป${q4 === 'มากกว่า 1 ปี' ? 'มากกว่า 1 ปีแล้ว' : `แล้วราว ${q4}`}`;
      return `${phrase}\nแต่บางสิ่งรอบตัว ไม่ว่าจะเป็นท่วงทำนองเพลง\nกลิ่นฝน หรือมุมถนนเดิม ๆ`;
    }
  }

  // Part 4, beat 1: reflect special memory item from q9 if user shared it
  if (part.id === 'part4' && beatIndex === 1) {
    const detail = (answers.q9?.detailText || '').trim();
    if (detail.length >= 2) {
      const clean = detail.length > 36 ? `${detail.slice(0, 36)}…` : detail;
      return `เหมือนกับเรื่องราวของ “${clean}”\nข้อความเก่า ๆ ที่เคยส่งหากัน\nยังคงเก็บน้ำเสียงและความรู้สึกในวันนั้นไว้เสมอ`;
    }
  }

  // Part 5, beat 0: empathetically respond to q10 / q13
  if (part.id === 'part5' && beatIndex === 0) {
    const q10 = answers.q10?.choice;
    const q13 = answers.q13?.choice;
    if (q10 === 'ไม่เคย') {
      return 'แม้คุณจะเลือกไม่ย้อนกลับไปเปิดข้อความเก่าเหล่านั้น\nแต่เมื่อเวลาผ่านไป\nความรู้สึกที่มีต่ออดีตก็ค่อย ๆ เปลี่ยนรูปร่างไปตามกาลเวลา';
    }
    if (
      q13 === 'เศร้าหรือเสียใจ' ||
      q13 === 'เสียดายกับสิ่งที่ผ่านมา' ||
      q13 === 'คิดถึงเขามากกว่าเดิม'
    ) {
      return 'ไม่เป็นไรเลยนะ ถ้าการย้อนมองกลับไป\nยังทำให้หัวใจรู้สึกหน่วงอยู่บ้าง\nเพราะทุกความรู้สึกที่เกิดขึ้น ล้วนเป็นส่วนหนึ่งของการเติบโต';
    }
    if (q13 === 'มีความสุขกับความทรงจำ' || q13 === 'รู้สึกโล่งใจ') {
      return 'ดีใจจัง ที่เมื่อมองย้อนกลับไป\nเรื่องราวเหล่านั้นค่อย ๆ กลายเป็นความอบอุ่นที่ยิ้มให้ได้แล้ว';
    }
  }

  // Part 6, beat 0: gently reflect q17 current feeling before the final letter
  if (part.id === 'part6' && beatIndex === 0) {
    const q17 = answers.q17?.choice;
    if (q17 === 'ยังคิดถึง แต่ยอมรับความสัมพันธ์ที่จบลงแล้ว') {
      return 'การยอมรับว่าความสัมพันธ์จบลงแล้ว ทั้งที่ยังคิดถึงอยู่\nต้องใช้ความกล้าหาญและอ่อนโยนมากจริง ๆ\nก่อนจบเรื่องราวนี้ ลองฝากข้อความเล็ก ๆ ให้ความทรงจำกันนะ';
    }
    if (q17 === 'ไม่ได้คิดถึงแล้ว') {
      return 'คุณเดินทางมาไกลจากวันนั้นมากแล้วนะ\nก่อนจะปิดสมุดเล่มนี้ลง\nลองบันทึกมุมมองของตัวเองในวันนี้เก็บไว้สักหน่อยไหม';
    }
    if (q17 === 'ยังมีเรื่องที่ค้างคาใจ') {
      return 'หากยังมีบางประโยคที่ค้างอยู่ในใจ\nหน้ากระดาษนี้พร้อมรับฟังโดยไม่ตัดสินใด ๆ\nลองวางมันลงบนพื้นที่เล็ก ๆ ตรงนี้ดูนะ';
    }
  }

  return baseText;
}

/**
 * Pick bespoke full-screen one-shot transition animation between chapters
 */
export function getChapterTransitionType(fromScene, toScene) {
  if (!fromScene || !toScene) return 'page_flip';
  if (fromScene.type === 'cover') return 'book_open';
  if (toScene.type === 'ending') return 'book_close';

  const target = toScene.theme;
  if (target === 'part2') return 'page_flip';
  if (target === 'part3') return 'door_open';
  if (target === 'part4') return 'rain_curtain';
  if (target === 'part5') return 'sunlight_part';
  if (target === 'part6') return 'letter_unfold';
  return 'page_flip';
}

/**
 * Extract the user's most meaningful personal reflection quote for the Souvenir Card
 */
export function pickPersonalQuote(answers = {}) {
  const candidates = [
    { key: 'q21', label: 'ประโยคที่อยากบอกเขา', text: answers.q21 },
    { key: 'q22', label: 'ประโยคที่อยากบอกตัวเองในวันนั้น', text: answers.q22 },
    { key: 'q23', label: 'ความทรงจำที่อยากบันทึกไว้', text: answers.q23 },
  ];
  for (const item of candidates) {
    if (typeof item.text === 'string' && item.text.trim().length >= 3) {
      const cleaned = item.text.trim().replace(/\s+/g, ' ');
      return {
        label: item.label,
        text: cleaned.length > 140 ? `${cleaned.slice(0, 138)}…` : cleaned,
      };
    }
  }
  return null;
}
