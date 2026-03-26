import { LetterTile, Player } from './types/game';
import { createLetterTile } from './game-engine';
import { LETTERS_CONFIG, shuffleArray } from '@/storage/database/init-letters';

// AI难度等级
export type AIDifficulty = 'easy' | 'medium' | 'hard';

// AI配置
const AI_CONFIG: Record<AIDifficulty, {
  namePrefix: string;
  thinkTimeRange: [number, number];
  minWordLength: number;
  useOptimalWord: boolean;
  vocabularyLevel: number; // 1-5, 影响单词选择复杂度
}> = {
  easy: {
    namePrefix: '新手',
    thinkTimeRange: [4000, 8000],
    minWordLength: 2,
    useOptimalWord: false,
    vocabularyLevel: 1,
  },
  medium: {
    namePrefix: '进阶',
    thinkTimeRange: [3000, 6000],
    minWordLength: 3,
    useOptimalWord: true,
    vocabularyLevel: 3,
  },
  hard: {
    namePrefix: '大师',
    thinkTimeRange: [2000, 4000],
    minWordLength: 4,
    useOptimalWord: true,
    vocabularyLevel: 5,
  },
};

// AI名称池
const AI_NAMES = [
  'Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon',
  'Zeta', 'Eta', 'Theta', 'Iota', 'Kappa',
  'Lambda', 'Mu', 'Nu', 'Xi', 'Omicron',
];

// 根据玩家年级获取AI难度
export function getAIDifficultyByGrade(grade: number): AIDifficulty {
  if (grade <= 3) return 'easy';
  if (grade <= 6) return 'medium';
  return 'hard';
}

// 创建AI玩家
export function createAIPlayer(difficulty: AIDifficulty, index?: number): Player {
  const config = AI_CONFIG[difficulty];
  const aiIndex = index ?? Math.floor(Math.random() * AI_NAMES.length);
  const aiName = AI_NAMES[aiIndex % AI_NAMES.length];
  
  // 生成初始手牌（从字母池中随机选取）
  const hand: LetterTile[] = [];
  const letterPool = LETTERS_CONFIG.flatMap(l => Array(l.count).fill(l.letter));
  const shuffledPool = shuffleArray(letterPool);
  
  for (let i = 0; i < 6; i++) {
    const letter = shuffledPool[i] || 'E'; // 默认E（最常见的字母）
    hand.push(createLetterTile(letter));
  }
  
  return {
    id: `ai-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
    username: `${config.namePrefix}${aiName}`,
    grade: difficulty === 'easy' ? 3 : difficulty === 'medium' ? 6 : 9,
    isAI: true,
    hand,
    score: 0,
    currentWord: null,
    submittedAt: null,
    aiDifficulty: difficulty,
  };
}

// 获取AI思考时间
export function getAIThinkTime(difficulty: AIDifficulty): number {
  const config = AI_CONFIG[difficulty];
  const [min, max] = config.thinkTimeRange;
  return min + Math.random() * (max - min);
}

// 从字母牌中选择最佳单词
export function selectWord(
  hand: LetterTile[],
  difficulty: AIDifficulty,
  timeRemaining?: number
): { word: string; tiles: LetterTile[] } | null {
  const config = AI_CONFIG[difficulty];
  
  // 从手牌中提取可用的字母
  const availableLetters = hand.map(t => ({
    letter: t.isWildcard ? '*' : t.letter.toLowerCase(),
    tile: t,
  }));
  
  // 简单的单词选择策略
  // 根据难度选择不同策略
  const words = findPossibleWords(availableLetters, config.minWordLength, config.vocabularyLevel);
  
  if (words.length === 0) {
    return null;
  }
  
  // 根据难度选择单词
  let selectedWord;
  if (config.useOptimalWord) {
    // 选择得分最高的单词
    selectedWord = words.reduce((best, current) => 
      current.score > best.score ? current : best
    );
  } else {
    // 随机选择一个较短的单词
    const shorterWords = words.filter(w => w.word.length <= config.minWordLength + 2);
    const pool = shorterWords.length > 0 ? shorterWords : words;
    selectedWord = pool[Math.floor(Math.random() * pool.length)];
  }
  
  // 时间紧迫时，选择最快的单词
  if (timeRemaining && timeRemaining < 10 && words.length > 0) {
    selectedWord = words[0];
  }
  
  return {
    word: selectedWord.word.toUpperCase(),
    tiles: selectedWord.tiles,
  };
}

// 查找可能的单词（简化版）
function findPossibleWords(
  availableLetters: Array<{ letter: string; tile: LetterTile }>,
  minLength: number,
  vocabularyLevel: number
): Array<{ word: string; tiles: LetterTile[]; score: number }> {
  // 常见英语单词库（根据难度分级）
  const COMMON_WORDS: Record<number, string[]> = {
    1: ['a', 'i', 'am', 'an', 'as', 'at', 'be', 'by', 'do', 'go', 'he', 'if', 'in', 'is', 'it', 'me', 'my', 'no', 'of', 'on', 'or', 'so', 'to', 'up', 'us', 'we', 'and', 'are', 'big', 'but', 'can', 'day', 'did', 'end', 'for', 'get', 'got', 'had', 'has', 'her', 'him', 'his', 'how', 'its', 'let', 'man', 'may', 'new', 'not', 'now', 'old', 'one', 'our', 'out', 'put', 'ran', 'run', 'say', 'see', 'she', 'the', 'too', 'two', 'use', 'was', 'way', 'who', 'will', 'with', 'you'],
    2: ['able', 'also', 'area', 'away', 'baby', 'back', 'ball', 'been', 'best', 'both', 'call', 'came', 'come', 'cool', 'data', 'done', 'each', 'even', 'face', 'fact', 'fall', 'feel', 'fire', 'food', 'four', 'from', 'game', 'gave', 'give', 'goes', 'gold', 'good', 'hand', 'hard', 'have', 'head', 'help', 'here', 'high', 'home', 'idea', 'into', 'just', 'keep', 'kind', 'knew', 'know', 'last', 'late', 'left', 'less', 'life', 'like', 'line', 'live', 'long', 'look', 'made', 'make', 'many', 'more', 'most', 'much', 'must', 'name', 'need', 'next', 'only', 'open', 'over', 'part', 'past', 'plan', 'play', 'read', 'real', 'rest', 'rise', 'road', 'room', 'said', 'same', 'seem', 'self', 'show', 'side', 'some', 'such', 'sure', 'take', 'tell', 'than', 'that', 'them', 'then', 'they', 'this', 'time', 'took', 'tree', 'true', 'turn', 'type', 'upon', 'used', 'very', 'want', 'warm', 'week', 'well', 'went', 'what', 'when', 'will', 'wind', 'wish', 'with', 'word', 'work', 'year', 'your'],
    3: ['about', 'above', 'after', 'again', 'alone', 'along', 'among', 'asked', 'based', 'begin', 'being', 'below', 'black', 'bring', 'build', 'built', 'carry', 'catch', 'cause', 'child', 'clean', 'clear', 'close', 'could', 'cover', 'cross', 'doing', 'doubt', 'early', 'earth', 'eight', 'enjoy', 'enter', 'every', 'field', 'fight', 'final', 'first', 'found', 'front', 'given', 'going', 'great', 'green', 'group', 'happy', 'heart', 'heavy', 'human', 'hurry', 'ideas', 'known', 'large', 'later', 'laugh', 'learn', 'leave', 'level', 'light', 'listen', 'little', 'local', 'lower', 'money', 'month', 'morning', 'mother', 'moved', 'music', 'never', 'night', 'noise', 'north', 'often', 'order', 'other', 'paper', 'party', 'peace', 'people', 'phone', 'place', 'plain', 'plane', 'plant', 'point', 'power', 'press', 'price', 'print', 'quick', 'quiet', 'quite', 'reach', 'ready', 'right', 'river', 'round', 'scene', 'sense', 'serve', 'seven', 'short', 'should', 'since', 'skill', 'sleep', 'small', 'smart', 'sound', 'south', 'space', 'speak', 'speed', 'spend', 'sport', 'stage', 'stand', 'start', 'state', 'still', 'stone', 'store', 'story', 'study', 'stuff', 'style', 'table', 'teach', 'thank', 'their', 'there', 'these', 'thing', 'think', 'third', 'those', 'three', 'today', 'total', 'touch', 'tried', 'truth', 'under', 'until', 'using', 'value', 'voice', 'watch', 'water', 'where', 'which', 'while', 'white', 'whole', 'whose', 'woman', 'world', 'would', 'write', 'wrong', 'young'],
    4: ['action', 'actually', 'address', 'against', 'already', 'always', 'another', 'answer', 'anyone', 'anything', 'appear', 'around', 'arrive', 'become', 'before', 'behind', 'believe', 'better', 'between', 'beyond', 'business', 'cannot', 'certain', 'change', 'chapter', 'choice', 'choose', 'church', 'circle', 'city', 'close', 'color', 'common', 'company', 'consider', 'contain', 'continue', 'control', 'country', 'course', 'create', 'current', 'decide', 'degree', 'develop', 'difference', 'difficult', 'direct', 'discuss', 'doctor', 'dollar', 'during', 'effect', 'either', 'eleven', 'enough', 'entire', 'evening', 'everyone', 'everything', 'example', 'explain', 'express', 'family', 'father', 'figure', 'finally', 'financial', 'follow', 'force', 'foreign', 'former', 'forward', 'friend', 'future', 'general', 'govern', 'ground', 'growth', 'happen', 'having', 'health', 'herself', 'himself', 'history', 'however', 'hundred', 'husband', 'imagine', 'important', 'include', 'indeed', 'indicate', 'individual', 'instead', 'interest', 'itself', 'knowledge', 'language', 'later', 'leader', 'length', 'letter', 'likely', 'little', 'living', 'looking', 'making', 'market', 'matter', 'member', 'middle', 'military', 'million', 'minute', 'modern', 'moment', 'morning', 'mother', 'movement', 'myself', 'nation', 'national', 'natural', 'nature', 'necessary', 'neither', 'nobody', 'nothing', 'notice', 'number', 'office', 'officer', 'official', 'opportunity', 'original', 'others', 'outside', 'parents', 'particular', 'partner', 'patient', 'pattern', 'perhaps', 'period', 'person', 'personal', 'picture', 'political', 'position', 'positive', 'possible', 'present', 'president', 'pressure', 'private', 'probably', 'problem', 'process', 'produce', 'product', 'program', 'project', 'property', 'public', 'purpose', 'question', 'rather', 'reach', 'reader', 'ready', 'reason', 'recent', 'remember', 'report', 'represent', 'require', 'result', 'return', 'school', 'science', 'section', 'security', 'seems', 'senate', 'sense', 'series', 'serious', 'service', 'several', 'shall', 'should', 'simple', 'simply', 'single', 'sister', 'situation', 'slowly', 'social', 'society', 'something', 'sometimes', 'source', 'special', 'specific', 'speech', 'spend', 'standard', 'station', 'strategy', 'street', 'strong', 'student', 'subject', 'success', 'sudden', 'suffer', 'suggest', 'summer', 'support', 'suppose', 'system', 'teacher', 'technology', 'television', 'terms', 'themselves', 'theory', 'thousand', 'through', 'today', 'together', 'toward', 'trouble', 'understand', 'united', 'usually', 'various', 'version', 'wanted', 'weather', 'whether', 'window', 'within', 'without', 'wonder', 'worker', 'writer', 'writing', 'yesterday', 'yourself'],
    5: ['accept', 'achieve', 'acquire', 'address', 'advance', 'advantage', 'adventure', 'advice', 'affair', 'affect', 'afford', 'afternoon', 'agreement', 'agriculture', 'allow', 'almost', 'already', 'although', 'american', 'analyze', 'ancient', 'animal', 'announce', 'annual', 'another', 'anxious', 'anybody', 'apparent', 'appeal', 'appear', 'application', 'apply', 'appreciate', 'approach', 'appropriate', 'april', 'argue', 'argument', 'arise', 'arrange', 'arrangement', 'article', 'artist', 'asian', 'assume', 'assumption', 'atmosphere', 'attach', 'attack', 'attempt', 'attend', 'attention', 'attitude', 'attract', 'audience', 'august', 'author', 'authority', 'available', 'average', 'avoid', 'aware', 'awful', 'balance', 'basic', 'basis', 'beautiful', 'beauty', 'become', 'bedroom', 'beginning', 'behavior', 'behind', 'believe', 'belong', 'beneath', 'benefit', 'besides', 'billion', 'birthday', 'blanket', 'border', 'bottom', 'boundary', 'breadth', 'breath', 'brief', 'brilliant', 'british', 'broad', 'broken', 'brother', 'budget', 'burden', 'bureau', 'cabinet', 'calculate', 'campus', 'canada', 'canadian', 'capability', 'capable', 'capacity', 'capitalism', 'captain', 'capture', 'carbon', 'career', 'careful', 'carefully', 'carrier', 'carry', 'category', 'cause', 'cease', 'celebrate', 'celebration', 'celebrity', 'center', 'central', 'century', 'certainly', 'chain', 'challenge', 'chamber', 'champion', 'championship', 'chance', 'character', 'characteristic', 'characterize', 'charity', 'chart', 'chase', 'cheap', 'check', 'chicken', 'chief', 'childhood', 'chinese', 'choice', 'choose', 'christian', 'christmas', 'church', 'circle', 'circumstance', 'citizen', 'civilization', 'claim', 'classic', 'classroom', 'clearly', 'client', 'climate', 'climb', 'clinic', 'clinical', 'clothing', 'coach', 'coast', 'collapse', 'colleague', 'collect', 'collection', 'collective', 'college', 'colonial', 'colony', 'color', 'column', 'combat', 'combination', 'combine', 'comfort', 'comfortable', 'command', 'commander', 'comment', 'commercial', 'commission', 'commit', 'commitment', 'committee', 'commodity', 'common', 'communicate', 'communication', 'community', 'comparative', 'compare', 'comparison', 'compel', 'compete', 'competition', 'competitive', 'competitor', 'complain', 'complaint', 'complete', 'completely', 'complex', 'complexity', 'complicated', 'component', 'compose', 'composition', 'comprehensive', 'comprise', 'compromise', 'compute', 'computer', 'concentrate', 'concentration', 'concept', 'concern', 'concerned', 'conclude', 'conclusion', 'concrete', 'condition', 'conduct', 'conference', 'confidence', 'confident', 'confirm', 'conflict', 'confront', 'confusion', 'congress', 'congressional', 'connect', 'connection', 'consciousness', 'consensus', 'consequence', 'conservative', 'consider', 'considerable', 'consideration', 'consist', 'consistent', 'constant', 'constantly', 'constitute', 'constitutional', 'construct', 'construction', 'consultant', 'consumer', 'consumption', 'contact', 'contain', 'container', 'contemporary', 'content', 'contest', 'context', 'continent', 'continual', 'continuously', 'contract', 'contradiction', 'contrary', 'contrast', 'contribute', 'contribution', 'control', 'controversial', 'controversy', 'convention', 'conventional', 'conversation', 'convert', 'convince', 'convinced', 'cooking', 'cooperation', 'coordinate', 'coordination', 'copyright', 'corner', 'corporate', 'corporation', 'correct', 'correspond', 'correspondence', 'correspondent', 'corresponding', 'cotton', 'couch', 'couldn', 'council', 'count', 'counter', 'county', 'couple', 'courage', 'course', 'court', 'cousin', 'coverage', 'crack', 'craft', 'crash', 'crazy', 'cream', 'create', 'creation', 'creative', 'creature', 'credit', 'crew', 'crime', 'criminal', 'crisis', 'critic', 'critical', 'criticism', 'criticize', 'cross', 'crowd', 'crucial', 'cultural', 'culture', 'curiosity', 'curious', 'currency', 'current', 'currently', 'curriculum', 'customer', 'cycle', 'daily', 'damage', 'dance', 'danger', 'dangerous', 'database', 'daughter', 'deadline', 'dealer', 'dealing', 'death', 'debate', 'debt', 'decade', 'decide', 'decision', 'deck', 'declaration', 'declare', 'decline', 'decrease', 'dedicate', 'dedicated', 'deep', 'deeply', 'defeat', 'defend', 'defendant', 'defense', 'defensive', 'deficit', 'define', 'definitely', 'definition', 'degree', 'delay', 'deliberate', 'deliver', 'delivery', 'demand', 'democracy', 'democratic', 'demonstrate', 'demonstration', 'deny', 'department', 'depend', 'dependent', 'depending', 'depression', 'depth', 'deputy', 'derive', 'describe', 'description', 'deserve', 'design', 'designer', 'desirable', 'desire', 'despite', 'destroy', 'destruction', 'detail', 'detailed', 'detect', 'determine', 'develop', 'developing', 'development', 'device', 'devote', 'dialogue', 'dictionary', 'differ', 'difference', 'different', 'differently', 'difficult', 'difficulty', 'digital', 'dimension', 'dining', 'dinner', 'diplomatic', 'direct', 'direction', 'directly', 'director', 'disability', 'disagree', 'disappear', 'disaster', 'discipline', 'discourse', 'discover', 'discovery', 'discrimination', 'discuss', 'discussion', 'disease', 'dismiss', 'disorder', 'display', 'dispute', 'distance', 'distant', 'distinct', 'distinction', 'distinguish', 'distribute', 'distribution', 'district', 'diverse', 'diversity', 'divide', 'division', 'divorce', 'doctor', 'document', 'domestic', 'dominant', 'dominate', 'door', 'double', 'doubt', 'downtown', 'dozen', 'draft', 'drama', 'dramatic', 'dramatically', 'drawer', 'dream', 'dress', 'drink', 'drive', 'driver', 'driving', 'drought', 'drunk', 'during', 'dutch', 'eager', 'earnings', 'easier', 'easily', 'eastern', 'economic', 'economics', 'economist', 'economy', 'edition', 'editor', 'editorial', 'educate', 'educated', 'education', 'educational', 'educator', 'effect', 'effective', 'effectively', 'efficiency', 'efficient', 'effort', 'eight', 'eighteen', 'eighth', 'eighty', 'either', 'elaborate', 'elderly', 'elect', 'election', 'electric', 'electrical', 'electricity', 'electronic', 'element', 'elementary', 'eliminate', 'elite', 'elsewhere', 'email', 'embarrass', 'emerge', 'emergency', 'emission', 'emotion', 'emotional', 'emphasis', 'emphasize', 'empire', 'employ', 'employee', 'employer', 'employment', 'empty', 'enable', 'encounter', 'encourage', 'enemy', 'energy', 'enforcement', 'engage', 'engaged', 'engagement', 'engine', 'engineer', 'engineering', 'english', 'enhance', 'enjoy', 'enormous', 'enough', 'ensure', 'enter', 'enterprise', 'entertainment', 'entire', 'entirely', 'entrance', 'entry', 'environment', 'environmental', 'enzyme', 'episode', 'equal', 'equally', 'equipment', 'equivalent', 'era', 'error', 'escape', 'especially', 'essay', 'essential', 'essentially', 'establish', 'establishment', 'estate', 'estimate', 'etc', 'ethics', 'ethnic', 'evaluate', 'evaluation', 'evening', 'event', 'eventually', 'every', 'everybody', 'everyday', 'everyone', 'everything', 'everywhere', 'evidence', 'evolution', 'evolve', 'exact', 'exactly', 'examination', 'examine', 'example', 'exceed', 'excellent', 'except', 'exception', 'excess', 'excessive', 'exchange', 'exciting', 'exclude', 'exclusion', 'excuse', 'execute', 'executive', 'exercise', 'exhibit', 'exhibition', 'exist', 'existence', 'existing', 'expand', 'expansion', 'expect', 'expectation', 'expense', 'expensive', 'experience', 'experiment', 'experimental', 'expert', 'expertise', 'explain', 'explanation', 'explicit', 'explode', 'explore', 'explosion', 'export', 'expose', 'exposure', 'express', 'expression', 'extend', 'extension', 'extensive', 'extent', 'external', 'extra', 'extraordinary', 'extreme', 'extremely', 'fabric', 'facility', 'facing', 'factor', 'factory', 'faculty', 'failed', 'failure', 'fairly', 'faith', 'false', 'familiar', 'family', 'famous', 'fancy', 'fantasy', 'farmer', 'farming', 'fashion', 'fast', 'father', 'fault', 'favor', 'favorite', 'feature', 'federal', 'federation', 'feedback', 'feeling', 'fellow', 'female', 'feminist', 'fence', 'festival', 'fever', 'fewer', 'fiber', 'fiction', 'field', 'fierce', 'fifteen', 'fifth', 'fifty', 'fight', 'fighter', 'fighting', 'figure', 'filing', 'filled', 'filmmaker', 'final', 'finally', 'finance', 'financial', 'finding', 'finger', 'finish', 'finished', 'fired', 'firing', 'firmly', 'first', 'fiscal', 'fishing', 'fitness', 'fixed', 'flame', 'flash', 'flat', 'flavor', 'flesh', 'flexibility', 'flexible', 'flight', 'float', 'flood', 'floor', 'flour', 'flow', 'flower', 'focus', 'focused', 'folks', 'follow', 'following', 'football', 'force', 'forced', 'forecast', 'foreign', 'forest', 'forever', 'forget', 'formal', 'format', 'formation', 'former', 'formula', 'forth', 'fortune', 'forty', 'forum', 'forward', 'fossil', 'foster', 'found', 'foundation', 'founder', 'founding', 'frame', 'framework', 'franchise', 'frank', 'frankly', 'freedom', 'french', 'frequency', 'frequent', 'frequently', 'fresh', 'friday', 'fridge', 'friend', 'friendly', 'friendship', 'front', 'fruit', 'frustration', 'fulfill', 'fully', 'function', 'functional', 'fund', 'fundamental', 'funding', 'funeral', 'funny', 'furniture', 'furthermore', 'future', 'gained', 'galaxy', 'gallery', 'gambling', 'gaming', 'gap', 'garage', 'garden', 'garlic', 'gas', 'gate', 'gather', 'gathering', 'gauge', 'gave', 'gender', 'gene', 'general', 'generally', 'generate', 'generation', 'genetic', 'genius', 'genre', 'gentleman', 'genuine', 'german', 'germany', 'ghost', 'giant', 'girlfriend', 'given', 'glass', 'global', 'glory', 'golden', 'gonna', 'goodness', 'goods', 'gorgeous', 'gospel', 'gotta', 'govern', 'government', 'governor', 'grace', 'grade', 'gradually', 'graduate', 'grain', 'grand', 'grandfather', 'grandmother', 'grant', 'granted', 'graph', 'grasp', 'grass', 'grateful', 'grave', 'gravity', 'greater', 'greatly', 'greek', 'green', 'greenhouse', 'greeting', 'grew', 'gross', 'ground', 'group', 'growing', 'growth', 'guarantee', 'guard', 'guess', 'guest', 'guidance', 'guide', 'guideline', 'guilty', 'guitar', 'habit', 'habitat', 'half', 'halfway', 'handful', 'handle', 'hands', 'happened', 'happily', 'happiness', 'harbor', 'hardly', 'hardware', 'harmful', 'harmless', 'harmony', 'harsh', 'hastily', 'hate', 'haven', 'heading', 'headline', 'headquarters', 'healing', 'health', 'healthcare', 'healthy', 'hearing', 'heart', 'heat', 'heaven', 'heavily', 'heavy', 'height', 'helicopter', 'hello', 'helpful', 'heritage', 'hero', 'herself', 'hey', 'hidden', 'hierarchy', 'highlight', 'highly', 'highway', 'himself', 'hint', 'hip', 'hire', 'hired', 'hispanic', 'historian', 'historic', 'historical', 'history', 'hitting', 'hockey', 'holder', 'holding', 'holiday', 'hollow', 'holocaust', 'holy', 'homeless', 'homework', 'honest', 'honestly', 'honey', 'honor', 'hope', 'hopefully', 'horizon', 'horror', 'horse', 'hospital', 'host', 'hostage', 'hostile', 'hotel', 'hour', 'household', 'housing', 'however', 'huge', 'human', 'humanity', 'humor', 'hundred', 'hungry', 'hunter', 'hunting', 'hurricane', 'hurting', 'husband', 'hypothesis', 'ideal', 'identical', 'identification', 'identify', 'identity', 'ideology', 'ignorance', 'ignore', 'illness', 'illusion', 'illustrate', 'illustration', 'image', 'imagination', 'imagine', 'immediate', 'immediately', 'immigrant', 'immigration', 'immune', 'impact', 'implement', 'implementation', 'implication', 'imply', 'importance', 'impose', 'impossible', 'impress', 'impression', 'impressive', 'improve', 'improvement', 'incident', 'include', 'inclusion', 'income', 'incorporate', 'increase', 'increased', 'increasing', 'increasingly', 'incredible', 'incredibly', 'independence', 'independent', 'independently', 'index', 'indian', 'indicate', 'indication', 'indicator', 'indigenous', 'individual', 'indoor', 'industrial', 'industry', 'infant', 'infection', 'inflation', 'influence', 'influential', 'inform', 'information', 'ingredient', 'initial', 'initially', 'initiative', 'injection', 'injury', 'inner', 'innocent', 'innovation', 'innovative', 'input', 'inquiry', 'inside', 'insight', 'insist', 'inspection', 'inspector', 'inspiration', 'inspire', 'install', 'installation', 'instance', 'instant', 'instead', 'institution', 'institutional', 'instruction', 'instructor', 'instrument', 'insurance', 'intellectual', 'intelligence', 'intelligent', 'intend', 'intense', 'intensity', 'intention', 'interaction', 'interactive', 'interest', 'interested', 'interesting', 'internal', 'international', 'internet', 'interpret', 'interpretation', 'intervention', 'interview', 'introduce', 'introduction', 'invasion', 'invest', 'investigate', 'investigation', 'investigator', 'investment', 'investor', 'invite', 'involve', 'involved', 'involvement', 'iraqi', 'irish', 'iron', 'islamic', 'island', 'isolation', 'israeli', 'issue', 'italian', 'item', 'itself', 'jacket', 'japan', 'japanese', 'jersey', 'jesus', 'jewish', 'johnson', 'joint', 'joke', 'jones', 'journal', 'journalist', 'journey', 'judge', 'judgment', 'juice', 'jump', 'junior', 'jurisdiction', 'jury', 'justice', 'justify', 'keeps', 'keeping', 'kentucky', 'kick', 'kidney', 'killing', 'kingdom', 'kitchen', 'knee', 'knife', 'knock', 'knowledge', 'label', 'labor', 'laboratory', 'lack', 'ladder', 'lady', 'laid', 'lake', 'land', 'landscape', 'lane', 'language', 'laptop', 'large', 'largely', 'laser', 'late', 'later', 'latest', 'latin', 'latter', 'laugh', 'laughter', 'launch', 'lawsuit', 'lawyer', 'layer', 'lead', 'leader', 'leadership', 'leading', 'leaf', 'league', 'lean', 'leap', 'learn', 'learned', 'learning', 'lease', 'least', 'leather', 'leave', 'leaving', 'lecture', 'left', 'legacy', 'legal', 'legend', 'legendary', 'legislation', 'legislative', 'legislature', 'legitimate', 'lemon', 'length', 'less', 'lesser', 'lesson', 'letter', 'level', 'liberal', 'liberty', 'library', 'license', 'life', 'lifestyle', 'lifetime', 'lift', 'light', 'lighting', 'like', 'likelihood', 'likely', 'limb', 'limit', 'limitation', 'limited', 'lincoln', 'line', 'linear', 'link', 'lion', 'list', 'listen', 'literally', 'literary', 'literature', 'little', 'living', 'loan', 'local', 'locate', 'location', 'lock', 'log', 'logic', 'logical', 'lonely', 'long', 'longer', 'look', 'loop', 'loose', 'lord', 'lose', 'loss', 'lost', 'lots', 'lottery', 'louis', 'love', 'lovely', 'lover', 'lower', 'luck', 'lucky', 'lunch', 'lung', 'machine', 'mad', 'magazine', 'magic', 'magical', 'mail', 'main', 'mainstream', 'maintain', 'maintenance', 'major', 'majority', 'maker', 'makeup', 'male', 'mall', 'manager', 'manner', 'manufacturing', 'many', 'march', 'margin', 'marginal', 'marine', 'mark', 'market', 'marketing', 'marketplace', 'marriage', 'married', 'marry', 'mask', 'mass', 'massive', 'master', 'match', 'mate', 'material', 'math', 'mathematics', 'matter', 'mature', 'maximum', 'maybe', 'mayor', 'meal', 'meaning', 'meaningful', 'means', 'meantime', 'meanwhile', 'measure', 'measurement', 'meat', 'mechanism', 'medal', 'media', 'median', 'medical', 'medication', 'medicine', 'medium', 'meet', 'meeting', 'member', 'membership', 'membrane', 'memo', 'memorial', 'memory', 'mental', 'mention', 'mentor', 'menu', 'merchant', 'merely', 'merger', 'merit', 'mess', 'message', 'metal', 'meter', 'method', 'methodology', 'mexican', 'mexico', 'michigan', 'microphone', 'midnight', 'midst', 'might', 'migration', 'mild', 'military', 'milk', 'mill', 'million', 'mind', 'mine', 'mineral', 'minimum', 'minister', 'ministry', 'minor', 'minority', 'minute', 'miracle', 'mirror', 'missile', 'missing', 'mission', 'mistake', 'mix', 'mixed', 'mixture', 'mobile', 'mode', 'model', 'moderate', 'modern', 'modest', 'modify', 'molecule', 'moment', 'momentum', 'monday', 'monetary', 'money', 'monitor', 'monitoring', 'monkey', 'monster', 'month', 'monthly', 'monument', 'mood', 'moon', 'moral', 'moreover', 'morning', 'mortality', 'mortgage', 'moscow', 'mostly', 'motel', 'mother', 'motion', 'motivated', 'motivation', 'motor', 'mount', 'mountain', 'mouse', 'mouth', 'move', 'movement', 'movie', 'much', 'multiple', 'municipal', 'murder', 'muscle', 'museum', 'music', 'musical', 'musician', 'muslim', 'must', 'mutual', 'mysterious', 'mystery', 'myth', 'naked', 'name', 'narrative', 'narrow', 'nation', 'national', 'native', 'natural', 'naturally', 'nature', 'navigate', 'near', 'nearby', 'nearly', 'necessarily', 'necessary', 'necessity', 'neck', 'need', 'negative', 'negotiate', 'negotiation', 'neighbor', 'neighborhood', 'neither', 'nerve', 'nervous', 'nest', 'network', 'neutral', 'never', 'nevertheless', 'newark', 'newly', 'news', 'newspaper', 'next', 'nice', 'niche', 'night', 'nightmare', 'nine', 'nobody', 'nod', 'noise', 'nomination', 'none', 'nonetheless', 'nonprofit', 'normal', 'normally', 'north', 'northeast', 'northern', 'northwest', 'nose', 'notable', 'notably', 'note', 'notebook', 'nothing', 'notice', 'notion', 'novel', 'november', 'nowhere', 'nuclear', 'number', 'numerous', 'nurse', 'nutrition', 'obesity', 'object', 'objective', 'obligation', 'observation', 'observe', 'observer', 'obtain', 'obvious', 'obviously', 'occasion', 'occasional', 'occasionally', 'occupation', 'occupy', 'occur', 'ocean', 'october', 'odds', 'offensive', 'offer', 'offering', 'office', 'officer', 'official', 'often', 'okay', 'older', 'oldest', 'olympic', 'once', 'ongoing', 'onion', 'online', 'only', 'onto', 'open', 'opening', 'openly', 'operate', 'operating', 'operation', 'operational', 'operator', 'opinion', 'opponent', 'opportunity', 'oppose', 'opposed', 'opposite', 'opposition', 'option', 'oral', 'orange', 'order', 'ordinary', 'organic', 'organization', 'organizational', 'organize', 'organized', 'orient', 'orientation', 'origin', 'original', 'originally', 'otherwise', 'ought', 'outcome', 'outdoor', 'outer', 'outlet', 'outline', 'outlook', 'output', 'outside', 'outstanding', 'oven', 'overall', 'overcome', 'overlook', 'overnight', 'overseas', 'overwhelm', 'owe', 'owner', 'ownership', 'pace', 'pacific', 'pack', 'package', 'page', 'pain', 'painful', 'paint', 'painter', 'painting', 'pair', 'palace', 'pale', 'palestinian', 'palm', 'pan', 'panel', 'panic', 'paper', 'paragraph', 'parallel', 'parent', 'parish', 'park', 'parking', 'parliament', 'part', 'partial', 'partially', 'participant', 'participate', 'participation', 'particular', 'particularly', 'partly', 'partner', 'partnership', 'party', 'pass', 'passage', 'passenger', 'passing', 'passion', 'past', 'patch', 'path', 'patient', 'pattern', 'pause', 'paycheck', 'paying', 'payment', 'peace', 'peak', 'peasant', 'peer', 'penalty', 'pension', 'people', 'pepper', 'perceive', 'percent', 'percentage', 'perception', 'perfect', 'perfectly', 'perform', 'performance', 'perhaps', 'period', 'permanent', 'permission', 'permit', 'person', 'personal', 'personality', 'personally', 'personnel', 'perspective', 'persuade', 'pet', 'petition', 'phase', 'phenomenon', 'philosophy', 'phone', 'photo', 'photograph', 'photographer', 'photography', 'phrase', 'physical', 'physically', 'physician', 'piano', 'pick', 'picture', 'pie', 'piece', 'pig', 'pile', 'pilot', 'pine', 'pink', 'pioneer', 'pipe', 'pitch', 'pizza', 'place', 'plain', 'plan', 'plane', 'planet', 'planning', 'plant', 'plastic', 'plate', 'platform', 'play', 'player', 'please', 'pleased', 'pleasure', 'pledge', 'plenty', 'plot', 'plug', 'plus', 'pocket', 'poem', 'poet', 'poetry', 'point', 'poison', 'police', 'policy', 'polish', 'polite', 'political', 'politically', 'politician', 'politics', 'poll', 'pollution', 'pond', 'pool', 'poor', 'pop', 'popular', 'popularity', 'population', 'porch', 'port', 'portfolio', 'portion', 'portrait', 'portray', 'pose', 'position', 'positive', 'possess', 'possession', 'possibility', 'possible', 'possibly', 'post', 'pot', 'potato', 'potential', 'potentially', 'pound', 'pour', 'poverty', 'powder', 'power', 'powerful', 'practical', 'practice', 'pray', 'prayer', 'precisely', 'predict', 'prediction', 'prefer', 'preference', 'pregnancy', 'pregnant', 'preliminary', 'premier', 'premise', 'premium', 'preparation', 'prepare', 'prepared', 'prescription', 'presence', 'present', 'presentation', 'preserve', 'president', 'presidential', 'press', 'pressure', 'presumably', 'pretend', 'pretty', 'prevent', 'previous', 'previously', 'price', 'pride', 'priest', 'primarily', 'primary', 'prime', 'principal', 'principle', 'print', 'printer', 'printing', 'prior', 'priority', 'prison', 'prisoner', 'privacy', 'private', 'privilege', 'prize', 'probably', 'problem', 'procedure', 'proceed', 'process', 'produce', 'producer', 'product', 'production', 'profession', 'professional', 'professor', 'profile', 'profit', 'program', 'progress', 'progressive', 'project', 'prominent', 'promise', 'promote', 'promotion', 'prompt', 'proof', 'proper', 'properly', 'property', 'proportion', 'proposal', 'propose', 'proposed', 'proposition', 'prosecutor', 'prospect', 'protect', 'protection', 'protein', 'protest', 'proud', 'prove', 'provide', 'provider', 'province', 'provision', 'psychological', 'psychologist', 'psychology', 'public', 'publication', 'publicity', 'publicly', 'publish', 'publisher', 'publishing', 'pull', 'pulse', 'pump', 'punch', 'punishment', 'purchase', 'pure', 'purely', 'purple', 'purpose', 'pursue', 'pursuit', 'push', 'put', 'puzzle', 'qualify', 'quality', 'quantum', 'quarter', 'quarterback', 'queen', 'question', 'quick', 'quickly', 'quiet', 'quietly', 'quit', 'quite', 'quote', 'race', 'racial', 'racing', 'radical', 'radio', 'rage', 'raid', 'rail', 'rain', 'raise', 'ranch', 'random', 'range', 'rank', 'ranking', 'rapid', 'rapidly', 'rare', 'rarely', 'rate', 'rather', 'rating', 'ratio', 'rational', 'raw', 'reach', 'react', 'reaction', 'read', 'reader', 'reading', 'ready', 'real', 'realistic', 'reality', 'realize', 'really', 'realm', 'rear', 'reason', 'reasonable', 'reasonably', 'rebel', 'recall', 'receive', 'received', 'recent', 'recently', 'reception', 'recipe', 'recipient', 'recognition', 'recognize', 'recommend', 'recommendation', 'record', 'recording', 'recover', 'recovery', 'recruit', 'red', 'reduce', 'reduction', 'refer', 'reference', 'referendum', 'reflect', 'reflection', 'reform', 'refugee', 'refuse', 'regard', 'regarding', 'regardless', 'regime', 'region', 'regional', 'register', 'registration', 'regret', 'regular', 'regularly', 'regulate', 'regulation', 'regulatory', 'reinforce', 'reject', 'relate', 'related', 'relation', 'relationship', 'relative', 'relatively', 'relax', 'release', 'relevant', 'relief', 'religion', 'religious', 'rely', 'remain', 'remainder', 'remaining', 'remarkable', 'remember', 'remind', 'remote', 'remove', 'rent', 'rental', 'repair', 'repeat', 'repeatedly', 'replace', 'replacement', 'reply', 'report', 'reporter', 'reporting', 'represent', 'representation', 'representative', 'republic', 'republican', 'reputation', 'request', 'require', 'requirement', 'rescue', 'research', 'researcher', 'resemble', 'reservation', 'reserve', 'residence', 'resident', 'residential', 'resign', 'resist', 'resistance', 'resolution', 'resolve', 'resort', 'resource', 'respect', 'respond', 'respondent', 'response', 'responsibility', 'responsible', 'rest', 'restaurant', 'restore', 'restrain', 'restraint', 'restrict', 'restriction', 'result', 'retain', 'retire', 'retired', 'retirement', 'retreat', 'return', 'reveal', 'revenue', 'reverse', 'review', 'revolution', 'revolutionary', 'reward', 'rhetoric', 'rice', 'rich', 'ride', 'rider', 'ridge', 'rifle', 'right', 'ring', 'riot', 'rise', 'rising', 'risk', 'ritual', 'rival', 'river', 'road', 'robot', 'rock', 'role', 'roll', 'romantic', 'roof', 'room', 'root', 'rope', 'rose', 'rough', 'roughly', 'round', 'route', 'routine', 'row', 'royal', 'rubber', 'ruin', 'rule', 'ruling', 'run', 'running', 'rural', 'rush', 'russian', 'sacred', 'sacrifice', 'sad', 'safe', 'safety', 'sake', 'salad', 'salary', 'sale', 'sales', 'salmon', 'salt', 'same', 'sample', 'sanction', 'sand', 'satellite', 'satisfaction', 'satisfy', 'saturday', 'sauce', 'save', 'saving', 'say', 'scale', 'scandal', 'scared', 'scenario', 'scene', 'schedule', 'scheme', 'scholar', 'scholarship', 'school', 'science', 'scientific', 'scientist', 'scope', 'score', 'scratch', 'scream', 'screen', 'script', 'sea', 'search', 'season', 'seat', 'second', 'secondary', 'secret', 'secretary', 'section', 'sector', 'secular', 'secure', 'security', 'see', 'seed', 'seek', 'seem', 'segment', 'seize', 'select', 'selection', 'self', 'sell', 'seller', 'senate', 'senator', 'send', 'senior', 'sense', 'sensitive', 'sentence', 'separate', 'september', 'sequence', 'series', 'serious', 'seriously', 'servant', 'serve', 'server', 'service', 'session', 'set', 'setting', 'settle', 'settlement', 'seven', 'several', 'severe', 'sex', 'sexual', 'shade', 'shadow', 'shake', 'shall', 'shame', 'shape', 'shaped', 'share', 'sharp', 'she', 'shed', 'sheet', 'shelf', 'shell', 'shelter', 'shift', 'shine', 'ship', 'shipping', 'shirt', 'shock', 'shoe', 'shoot', 'shooting', 'shop', 'shopping', 'shore', 'short', 'shortly', 'shot', 'should', 'shoulder', 'shout', 'show', 'shower', 'shut', 'sick', 'side', 'sight', 'sign', 'signal', 'signature', 'significance', 'significant', 'significantly', 'silence', 'silent', 'silicon', 'silver', 'similar', 'similarly', 'simple', 'simplicity', 'simply', 'sin', 'since', 'sing', 'singer', 'single', 'sink', 'sir', 'sister', 'sit', 'site', 'sitting', 'situation', 'six', 'size', 'ski', 'skill', 'skin', 'sky', 'slave', 'slavery', 'sleep', 'slice', 'slide', 'slight', 'slightly', 'slip', 'slope', 'slot', 'slow', 'slowly', 'small', 'smart', 'smell', 'smile', 'smith', 'smoke', 'smoking', 'smooth', 'snap', 'snow', 'soccer', 'social', 'society', 'soft', 'software', 'soil', 'solar', 'soldier', 'solid', 'solution', 'solve', 'some', 'somebody', 'somehow', 'someone', 'something', 'sometimes', 'somewhat', 'somewhere', 'son', 'song', 'soon', 'sophisticated', 'sorry', 'sort', 'soul', 'sound', 'soup', 'source', 'south', 'southeast', 'southern', 'southwest', 'soviet', 'space', 'speak', 'speaker', 'speaking', 'special', 'specialist', 'species', 'specific', 'specifically', 'specify', 'spectacular', 'spectrum', 'speech', 'speed', 'spell', 'spelling', 'spend', 'spending', 'spin', 'spirit', 'spiritual', 'split', 'spokesman', 'sponsor', 'sport', 'spot', 'spread', 'spring', 'spy', 'square', 'squeeze', 'stability', 'stable', 'staff', 'stage', 'stair', 'stake', 'stand', 'standard', 'standing', 'star', 'stare', 'start', 'starting', 'state', 'statement', 'station', 'statistics', 'status', 'stay', 'steady', 'steal', 'steam', 'steel', 'steep', 'steer', 'stem', 'step', 'stick', 'sticking', 'still', 'stimulus', 'stir', 'stock', 'stomach', 'stone', 'stop', 'storage', 'store', 'storm', 'story', 'straight', 'strain', 'strange', 'stranger', 'strategic', 'strategy', 'stream', 'street', 'strength', 'strengthen', 'stress', 'stretch', 'strict', 'strike', 'string', 'strip', 'stroke', 'strong', 'strongly', 'structural', 'structure', 'struggle', 'student', 'studio', 'study', 'stuff', 'stupid', 'style', 'subject', 'submit', 'subsequent', 'substance', 'substantial', 'succeed', 'success', 'successful', 'successfully', 'such', 'sudden', 'suddenly', 'suffer', 'sufficient', 'sugar', 'suggest', 'suggestion', 'suicide', 'suit', 'summer', 'summit', 'sunday', 'super', 'supply', 'support', 'supporter', 'suppose', 'supposed', 'supreme', 'sure', 'surely', 'surface', 'surgeon', 'surgery', 'surplus', 'surprise', 'surprised', 'surprising', 'surround', 'surrounding', 'survey', 'survival', 'survive', 'survivor', 'suspect', 'suspend', 'suspension', 'sustain', 'sweep', 'sweet', 'swing', 'switch', 'symbol', 'sympathy', 'symptom', 'syndrome', 'system', 'table', 'tablet', 'tackle', 'tactic', 'tail', 'take', 'tale', 'talent', 'talk', 'tall', 'tank', 'tape', 'target', 'task', 'taste', 'tax', 'taxpayer', 'tea', 'teach', 'teacher', 'teaching', 'team', 'tear', 'tech', 'technical', 'technique', 'technology', 'teen', 'teenager', 'teeth', 'telephone', 'television', 'tell', 'temperature', 'temporary', 'ten', 'tenant', 'tend', 'tendency', 'tension', 'tent', 'term', 'terms', 'terrible', 'territory', 'terror', 'terrorism', 'terrorist', 'test', 'testify', 'testimony', 'testing', 'text', 'textbook', 'than', 'thank', 'that', 'theater', 'their', 'them', 'theme', 'themselves', 'then', 'theory', 'therapy', 'there', 'thereby', 'therefore', 'these', 'they', 'thick', 'thin', 'thing', 'think', 'thinking', 'third', 'thirty', 'this', 'thomas', 'those', 'though', 'thought', 'thousand', 'threat', 'threaten', 'three', 'throat', 'through', 'throughout', 'throw', 'thus', 'ticket', 'tide', 'tie', 'tight', 'tightly', 'till', 'timber', 'time', 'tiny', 'tip', 'tired', 'tissue', 'title', 'tobacco', 'today', 'toe', 'together', 'tokyo', 'told', 'tolerance', 'tomorrow', 'tone', 'tongue', 'tonight', 'too', 'tool', 'tooth', 'top', 'topic', 'tornado', 'torture', 'toss', 'total', 'totally', 'touch', 'tough', 'tour', 'tourism', 'tourist', 'tournament', 'toward', 'towards', 'tower', 'town', 'toxic', 'trace', 'track', 'trade', 'trader', 'tradition', 'traditional', 'traditionally', 'traffic', 'tragedy', 'trail', 'trailer', 'train', 'trainer', 'training', 'transfer', 'transform', 'transformation', 'transit', 'transition', 'translate', 'transmission', 'transport', 'transportation', 'trap', 'travel', 'traveler', 'treat', 'treatment', 'treaty', 'tree', 'tremendous', 'trend', 'trial', 'tribe', 'trick', 'trigger', 'trillion', 'trim', 'trip', 'troop', 'tropical', 'trouble', 'truck', 'true', 'truly', 'trunk', 'trust', 'truth', 'try', 'tube', 'tuesday', 'tumor', 'tune', 'tunnel', 'turn', 'turning', 'tv', 'twelve', 'twenty', 'twice', 'twin', 'twist', 'two', 'type', 'typical', 'typically', 'ugly', 'ultimate', 'ultimately', 'unable', 'uncle', 'under', 'undergo', 'understand', 'understanding', 'understood', 'unemployment', 'unexpected', 'unfortunately', 'uniform', 'union', 'unique', 'unit', 'united', 'unity', 'universal', 'universe', 'university', 'unknown', 'unless', 'unlike', 'unlikely', 'until', 'unusual', 'update', 'upon', 'upper', 'upset', 'urban', 'urge', 'us', 'use', 'used', 'useful', 'user', 'usual', 'usually', 'utility', 'vacation', 'valley', 'valuable', 'value', 'variable', 'variation', 'variety', 'various', 'vary', 'vast', 'vegetable', 'vehicle', 'venture', 'version', 'versus', 'very', 'vessel', 'veteran', 'via', 'victim', 'victory', 'video', 'view', 'viewer', 'village', 'violate', 'violation', 'violence', 'violent', 'virtual', 'virtually', 'virtue', 'virus', 'visible', 'vision', 'visit', 'visitor', 'visual', 'vital', 'voice', 'volume', 'volunteer', 'vote', 'voter', 'voting', 'vulnerable', 'wage', 'wait', 'wake', 'walk', 'walking', 'wall', 'wander', 'want', 'war', 'warm', 'warn', 'warning', 'warrant', 'warrior', 'wash', 'washington', 'waste', 'watch', 'water', 'wave', 'way', 'weak', 'weakness', 'wealth', 'wealthy', 'weapon', 'wear', 'weather', 'web', 'website', 'wedding', 'wednesday', 'week', 'weekend', 'weekly', 'weigh', 'weight', 'weird', 'welcome', 'welfare', 'well', 'west', 'western', 'west', 'wet', 'what', 'whatever', 'wheel', 'when', 'whenever', 'where', 'whereas', 'whether', 'which', 'while', 'whisper', 'white', 'who', 'whoever', 'whole', 'whom', 'whose', 'why', 'wide', 'widely', 'widespread', 'wife', 'wild', 'wildlife', 'will', 'willing', 'win', 'wind', 'window', 'wine', 'wing', 'winner', 'winter', 'wire', 'wisdom', 'wise', 'wish', 'with', 'withdraw', 'withdrawal', 'within', 'without', 'witness', 'woman', 'wonder', 'wonderful', 'wood', 'wooden', 'word', 'work', 'worker', 'working', 'workout', 'workplace', 'workshop', 'world', 'worried', 'worry', 'worse', 'worst', 'worth', 'worthy', 'would', 'wound', 'wrap', 'write', 'writer', 'writing', 'written', 'wrong', 'yard', 'yeah', 'year', 'yellow', 'yes', 'yesterday', 'yet', 'yield', 'york', 'young', 'younger', 'your', 'yours', 'yourself', 'youth', 'zone'],
  };
  
  const results: Array<{ word: string; tiles: LetterTile[]; score: number }> = [];
  
  // 根据词汇等级选择单词库
  const wordList = COMMON_WORDS[vocabularyLevel as keyof typeof COMMON_WORDS] || COMMON_WORDS[1];
  
  for (const word of wordList) {
    if (word.length < minLength) continue;
    
    // 检查是否能用手牌拼出这个单词
    const { canSpell, tiles, score } = canSpellWord(word, availableLetters);
    
    if (canSpell && tiles) {
      results.push({ word, tiles, score });
    }
  }
  
  // 按得分排序
  return results.sort((a, b) => b.score - a.score);
}

// 检查是否能拼写单词
function canSpellWord(
  word: string,
  availableLetters: Array<{ letter: string; tile: LetterTile }>
): { canSpell: boolean; tiles?: LetterTile[]; score: number } {
  const usedTiles: LetterTile[] = [];
  const usedIndices = new Set<number>();
  let totalScore = 0;
  
  for (const char of word.toLowerCase()) {
    let found = false;
    
    // 首先尝试匹配普通字母
    for (let i = 0; i < availableLetters.length; i++) {
      if (usedIndices.has(i)) continue;
      
      const item = availableLetters[i];
      if (item.letter === char) {
        usedTiles.push(item.tile);
        usedIndices.add(i);
        totalScore += item.tile.score;
        found = true;
        break;
      }
    }
    
    // 如果没找到，尝试使用万能牌
    if (!found) {
      for (let i = 0; i < availableLetters.length; i++) {
        if (usedIndices.has(i)) continue;
        
        const item = availableLetters[i];
        if (item.letter === '*') {
          // 使用万能牌
          const wildcardTile: LetterTile = {
            ...item.tile,
            wildcardChar: char.toUpperCase(),
          };
          usedTiles.push(wildcardTile);
          usedIndices.add(i);
          totalScore += 3; // 万能牌固定3分
          found = true;
          break;
        }
      }
    }
    
    if (!found) {
      return { canSpell: false, score: 0 };
    }
  }
  
  return { canSpell: true, tiles: usedTiles, score: totalScore };
}
