import { SPEAKER_NAMES, develop, meets, newCastState, type CastState, type Development, type When } from './cast'
import type { Expression, Pose } from './heroPixels'
import { PRACTICE_RIVAL, rivalById, type WarRecord } from './raids'
import { DEV_MODE } from './devMode'

/** Who is speaking a line. The narrator has no portrait; the hero's portrait is their own. */
export type Speaker = 'narrator' | 'hero' | 'holt' | 'brannoc' | 'wick' | 'mordrake' | 'morwen' | 'gorrak' | 'aldric' | 'mags' | 'ysolde' | 'ione' | 'tamsin' | 'wren'

/** Where a scene takes place. */
export type SceneId = 'fort-yard' | 'fort-cellar' | 'market' | 'keep-hall' | 'cinder-fen' | 'steppe-camp' | 'camp-night' | 'camp-raid' | 'harvest-fair' | 'lantern-citadel' | 'lantern-hall' | 'salt-road' | 'dungeon' | 'elven-forest' | 'volcano-fortress' | 'bone-desert' | 'burned-gate' | 'harrow-ford' | 'keep-courtyard' | 'burned-village' | 'moth-hill' | 'war-circle'

/**
 * A camera shot for a big moment, played as an animated scene: `close-up` slowly pushes in on the two faces with
 * cinema bars, a dimmed background, and the pair stepping closer; `kiss` brings them together with moths circling.
 */
export type Shot = 'close-up' | 'kiss'

/** What makes a kiss their own: Morwen's moths circling, Brannoc's coin spinning in the air, or stars falling for Tamsin. */
export type Flourish = 'moths' | 'coin' | 'stars'

/** The characters who can stand on stage; the narrator never does. */
export type Actor = Exclude<Speaker, 'narrator'>

export interface StoryLine {
  speaker: Speaker
  /** `{hero}` is replaced with the hero's name. */
  text: string
  /** Moves the story to a new place from this line on. */
  scene?: SceneId
  /** Who stands on stage from this line on, left to right. */
  cast?: Actor[]
  /** The speaker's pose for this line only, matching what they say or do. */
  pose?: Pose
  /** Poses held from this line on, e.g. a prisoner bound until freed. */
  poses?: Partial<Record<Actor, Pose>>
  /** The speaker's expression for this line only. */
  mood?: Expression
  /** Expressions held from this line on, e.g. listeners brightening at good news. */
  moods?: Partial<Record<Actor, Expression>>
  /** Only plays if a character stands where this says, e.g. a line only for a hero who freed Brannoc. */
  when?: When
  /** Plays this line as part of an animated moment; the camera goes back to normal on the next line without one. */
  shot?: Shot
  /** For a kiss: the touch that makes it this couple's own. */
  flourish?: Flourish
  /** Stops the scene to let the hero pick what to say back; each answer plays its own lines. */
  ask?: Moment
  /** Only plays if the answers picked so far add up to at least this much warmth, as on a date. */
  warmthAtLeast?: number
  /** Only plays while the answers picked so far add up to less than this much warmth. */
  warmthBelow?: number
}

/** A moment partway through a scene where the hero picks what to say, as in a visual novel. */
export interface Moment {
  id: string
  answers: MomentAnswer[]
}

export interface MomentAnswer {
  id: string
  label: string
  /** How much this answer warms things up (or cools them, if negative). */
  warmth: number
  /** The other person's reaction, played straight after. */
  replies: StoryLine[]
}

/**
 * Plays a scene's moments with the answers picked so far: each answered moment is followed by its replies, lines that
 * need warmth play only if the answers so far add up to it, and the scene stops at the first moment still waiting.
 */
export function playMoments(
  lines: readonly StoryLine[],
  picks: Readonly<Record<string, string>>,
): { lines: StoryLine[]; waitingAt: number | null; warmth: number } {
  const played: StoryLine[] = []
  let warmth = 0
  for (const line of lines) {
    if ((line.warmthAtLeast !== undefined && warmth < line.warmthAtLeast) || (line.warmthBelow !== undefined && warmth >= line.warmthBelow)) {
      continue
    }
    played.push(line)
    if (line.ask) {
      const answer = line.ask.answers.find(({ id }) => id === picks[line.ask?.id ?? ''])
      if (!answer) {
        return { lines: played, waitingAt: played.length - 1, warmth }
      }
      warmth += answer.warmth
      played.push(...answer.replies)
    }
  }
  return { lines: played, waitingAt: null, warmth }
}

/** How each character stands when they aren't doing anything in particular. */
export const RESTING_POSES: Record<Actor, Pose> = {
  hero: 'hand-on-hilt',
  holt: 'arms-crossed',
  brannoc: 'stand',
  wick: 'stand',
  mordrake: 'stand',
  morwen: 'stand',
  gorrak: 'arms-crossed',
  aldric: 'stand',
  mags: 'arms-crossed',
  ysolde: 'stand',
  ione: 'hand-on-heart',
  tamsin: 'stand',
  wren: 'stand',
}

/** Each character's face when nothing in particular is happening: Holt's grumpy scowl, Gorrak's hard stare. */
export const RESTING_MOODS: Record<Actor, Expression> = {
  hero: 'neutral',
  holt: 'stern',
  brannoc: 'neutral',
  wick: 'neutral',
  mordrake: 'stern',
  morwen: 'neutral',
  gorrak: 'stern',
  aldric: 'sad',
  mags: 'stern',
  ysolde: 'neutral',
  ione: 'neutral',
  tamsin: 'neutral',
  wren: 'sad',
}

/** The hidden scores that choices move. Together with the final ultimatum, they decide the ending. */
export type StoryScore = 'mercy' | 'trust'

export interface StoryOption {
  id: string
  label: string
  effects: Partial<Record<StoryScore, number>>
  /** Someone who will stand with the hero later because of this choice. */
  ally?: string
  /** Only offered if a character stands where this says, e.g. a moment that needs Morwen at the hero's side. */
  when?: When
  /** Asks the player to confirm first, because the choice changes the game itself and can't be undone. */
  warning?: string
  /** How this choice changes the characters: where they stand, how they feel about the hero. */
  develops?: Development[]
  /** How the Journal remembers this choice, e.g. "You took Brannoc and his men into your army." */
  outcome: string
  /** What is said right after choosing, before the chapter's closing lines. */
  replies: StoryLine[]
}

/** Who the hero was before the story: each origin has its own childhood, and its own college. */
export type OriginId = 'noble' | 'thief' | 'prodigy' | 'blessed'

export interface Origin {
  id: OriginId
  name: string
  blurb: string
  college: string
}

export const ORIGINS: readonly Origin[] = [
  { id: 'noble', name: 'Child of a broken noble house', blurb: 'House Varn has lost everything but its name. You mean to win back its honour.', college: 'Academia Imperatorius' },
  { id: 'thief', name: 'Orphan street thief', blurb: 'You grew up in the night market, living on quick hands and quicker wits.', college: 'Academia Imperatorius' },
  { id: 'prodigy', name: 'Poor magic prodigy', blurb: 'Your family has nothing, except you, and the magic that spills out of you.', college: 'Lunastra Scholarium' },
  { id: 'blessed', name: 'Blessed by an ancient god', blurb: 'A god that fell long ago whispered your name before you were born.', college: 'Lunastra Scholarium' },
]

export function originById(id: string | null | undefined): Origin | undefined {
  return ORIGINS.find((origin) => origin.id === id)
}

/** An origin as it reads in a sentence: "an orphan street thief", "a poor magic prodigy". */
export function originPhrase(origin: Origin): string {
  const name = origin.name.toLowerCase()
  return `${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name}`
}

export interface Chapter {
  id: string
  /** 0 for the Prologue, the hero's childhood and college years. */
  act: number
  number: number
  title: string
  /** The rival whose defeat opens this chapter. */
  unlockedBy?: string
  /** Interludes open from the hero's habits instead: a streak of this many days, at its best. */
  streakNeeded?: number
  /** A short quiet chapter between the main ones, at camp with the companions. */
  interlude?: true
  /** Empty while the chapter is still being written. */
  opening: StoryLine[]
  choice?: { prompt: string; options: StoryOption[] }
  closing: StoryLine[]
  /** How reading this chapter changes the characters, whatever the choice: who the hero meets, what they learn. */
  develops?: Development[]
  /** What happened, as the Journal tells it, before the hero's choice. */
  summary?: string
  /** What the hero learned about the Moth in this chapter. */
  mothClues?: string[]
  /** For a Prologue chapter: the origin whose story it belongs to. */
  origin?: OriginId
  /** How old the hero is drawn, for the Prologue; grown up if not given. */
  heroAge?: 'child' | 'teen'
}

/** What the hero has read and decided so far. */
export interface StoryState {
  /** The option picked in each chapter, by chapter id. Choices are final. */
  choices: Record<string, string>
  /** Chapters read to the end. */
  read: string[]
  /** Who the hero was before the story; chosen once, at the start of the Prologue. */
  origin: OriginId | null
}

export function newStoryState(): StoryState {
  return { choices: {}, read: [], origin: null }
}

/** Chooses the hero's origin. Like every story choice, it's final. */
export function chooseOrigin(story: StoryState, origin: OriginId): StoryState {
  return story.origin || !originById(origin) ? story : { ...story, origin }
}

/** The chapters this hero's story has: their own origin's Prologue, and then the rest of the story. */
export function chaptersFor(story: StoryState): Chapter[] {
  return CHAPTERS.filter((chapter) => !chapter.origin || chapter.origin === story.origin)
}

/**
 * Morwen's answer when the hero tells her they love her on the last night, whatever else they said first: played as
 * an animated close-up that ends in a kiss.
 */
const MORWEN_LOVES_YOU_TOO: StoryLine[] = [
  { speaker: 'morwen', text: 'You absolute fool. You were supposed to wait until after, so I’d have a reason to live through it. …I love you too. Obviously.', pose: 'hand-on-heart', mood: 'crying', shot: 'close-up' },
  {
    speaker: 'narrator',
    text: 'Her moths come back out of the dark, one by one, and circle the two of you. She pulls you close and kisses you, and for one long moment the camp, the citadel and the morning are very far away.',
    moods: { hero: 'blush', morwen: 'blush' },
    poses: { hero: 'stand', morwen: 'stand' },
    shot: 'kiss',
    flourish: 'moths',
  },
]

/** Brannoc's answer when the hero tells him they love him on the last night: a close-up, a kiss, and his coin. */
const BRANNOC_LOVES_YOU_TOO: StoryLine[] = [
  { speaker: 'brannoc', text: '…Twenty years I’ve bet on everything, Captain. Never once bet on that. I love you too. God help me.', pose: 'hand-on-heart', mood: 'crying', shot: 'close-up' },
  {
    speaker: 'narrator',
    text: 'He flips his old coin without looking. It hangs in the air between you, spinning and glinting in the firelight, and he kisses you before it comes down. It lands on its edge.',
    moods: { hero: 'blush', brannoc: 'blush' },
    poses: { hero: 'stand', brannoc: 'stand' },
    shot: 'kiss',
    flourish: 'coin',
  },
]

/** Tamsin's answer when the hero tells her they love her on the last night: a close-up, a kiss, and falling stars. */
const TAMSIN_LOVES_YOU_TOO: StoryLine[] = [
  { speaker: 'tamsin', text: 'You should have said it at the fair. …I love you too. Now you have to duck tomorrow. That’s a medical order.', pose: 'hand-on-heart', mood: 'crying', shot: 'close-up' },
  {
    speaker: 'narrator',
    text: 'Above you, the stars she named for everyone she lost are very bright tonight. One falls, then another, as she kisses you, and for once she isn’t counting them.',
    moods: { hero: 'blush', tamsin: 'blush' },
    poses: { hero: 'stand', tamsin: 'stand' },
    shot: 'kiss',
    flourish: 'stars',
  },
]

/** What the one you took to the Harvest Fair says, and does, if you put out Wick's light yourself. */
const FAREWELLS: Record<'morwen' | 'brannoc' | 'tamsin', StoryLine[]> = {
  morwen: [
    { speaker: 'morwen', text: 'I watched my fen burn for a year, and I never once wanted to be the fire. …I can’t look at you. I’m sorry, conqueror.', cast: ['hero', 'morwen'], poses: { morwen: 'stand' }, pose: 'despair', mood: 'crying' },
    { speaker: 'narrator', text: 'She picks up her empty jar and walks down the stair without looking back. You never see her again.' },
  ],
  brannoc: [
    { speaker: 'brannoc', text: 'I’ve seen that look before, Captain. On the old king, the day he took the Moth’s money. I didn’t follow him either.', cast: ['hero', 'brannoc'], poses: { brannoc: 'stand' }, pose: 'recoil', mood: 'sad' },
    { speaker: 'narrator', text: 'He takes his coin from the counter, flips it once, and doesn’t look at how it lands. Then he walks down the stair, and out of your army, for good.' },
  ],
  tamsin: [
    { speaker: 'tamsin', text: 'I’ve spent my whole life trying to keep people alive. I can’t stand next to someone who looks like that. Not even you.', cast: ['hero', 'tamsin'], poses: { tamsin: 'stand' }, pose: 'recoil', mood: 'crying' },
    { speaker: 'narrator', text: 'She picks up her satchel and walks down the stair. By morning the army has a new healer, and the stars have no names.' },
  ],
}

export const CHAPTERS: readonly Chapter[] = [

  // ── The Prologue: each origin's own childhood, before the war ──────────────
  {
    id: 'house-varn',
    act: 0,
    number: 1,
    title: 'The Last of House Varn',
    origin: 'noble',
    heroAge: 'child',
    opening: [
      {
        speaker: 'narrator',
        text: 'Snow drifts through the broken windows of House Varn’s great hall. The banners are gone, sold. So are the silver, the horses, and most of the servants.',
        scene: 'keep-hall',
        cast: [],
      },
      { speaker: 'aldric', text: 'They’ve taken the east fields too, {hero}. The last of them.', cast: ['hero', 'aldric'], mood: 'sad' },
      { speaker: 'hero', text: 'Who took them, Father?', pose: 'think' },
      { speaker: 'aldric', text: 'A moneylender. Soft-spoken. Fine gloves. He was very kind about it, right up until the end.', pose: 'shrug', mood: 'sad' },
      { speaker: 'narrator', text: 'He holds up the deed. Its seal is pressed into grey wax: something small, with wings.' },
      { speaker: 'aldric', text: 'Twenty years ago your grandfather stood beside the old king. Now we cannot pay the baker.', pose: 'despair', mood: 'sad' },
      { speaker: 'hero', text: 'Then I’ll win it all back.', pose: 'fist', mood: 'angry' },
      { speaker: 'aldric', text: 'With what, little one? A wooden sword, and a name nobody remembers?', pose: 'shrug', mood: 'sad' },
      { speaker: 'narrator', text: 'But that night you find him alone in the cold hall, oiling the old family sword: the one thing he has not sold.' },
      {
        speaker: 'aldric',
        text: 'The Academia Imperatorius takes the children of noble houses, even broken ones. If I sell this, they will take you.',
        pose: 'hand-on-heart',
        mood: 'neutral',
      },
    ],
    choice: {
      prompt: 'What do you tell your father?',
      options: [
        {
          id: 'honour',
          label: '“I’ll win back our honour, and our name.”',
          effects: {},
          outcome: 'You promised your father you would win back House Varn’s honour.',
          develops: [{ who: 'aldric', bond: 1 }],
          replies: [
            { speaker: 'hero', text: 'I’ll win back our honour, Father. And our name. I swear it.', cast: ['hero', 'aldric'], pose: 'kneel', mood: 'stern' },
            { speaker: 'aldric', text: 'Then go and win it. Only don’t become the thing that took it from us.', pose: 'hand-on-heart', mood: 'crying' },
          ],
        },
        {
          id: 'people',
          label: '“Keep the sword. Feed the servants instead.”',
          effects: { mercy: 1 },
          outcome: 'You asked your father to feed the servants instead of selling his sword for you.',
          develops: [{ who: 'aldric', bond: 2 }],
          replies: [
            { speaker: 'hero', text: 'Keep the sword, Father. Feed the servants instead. They stayed when everyone else left.', cast: ['hero', 'aldric'], pose: 'talk', mood: 'sad' },
            { speaker: 'aldric', text: 'You sound just like your mother. …No. You’ll go. The servants would want it too.', pose: 'think', mood: 'happy' },
          ],
        },
        {
          id: 'gloves',
          label: '“I’ll find the man in the fine gloves.”',
          effects: { trust: -1 },
          outcome: 'You swore to find the moneylender in the fine gloves who ruined House Varn.',
          replies: [
            { speaker: 'hero', text: 'I’ll find the man in the fine gloves. And I’ll make him give it all back.', cast: ['hero', 'aldric'], pose: 'fist', mood: 'stern' },
            { speaker: 'aldric', text: 'Careful, {hero}. Men like that don’t just buy debts. They buy the people who owe them.', pose: 'point', mood: 'stern' },
          ],
        },
      ],
    },
    closing: [
      {
        speaker: 'narrator',
        text: 'In spring, a carriage bearing the eagle of the Academia Imperatorius rolls through the muddy courtyard. You climb in with one small bag and your father’s sword.',
        scene: 'keep-courtyard',
        cast: ['aldric'],
      },
      { speaker: 'narrator', text: 'He waves until the carriage is out of sight. You never see him lower his hand.' },
    ],
    summary:
      'You were born into House Varn, a noble family ruined by debts to a soft-spoken moneylender in fine gloves. Your father sold the family sword to send you to the Academia Imperatorius.',
    develops: [{ who: 'aldric', standing: 'ally', learn: 'aldric-debts' }],
  },
  {
    id: 'quick-hands',
    act: 0,
    number: 1,
    title: 'Quick Hands',
    origin: 'thief',
    heroAge: 'child',
    opening: [
      {
        speaker: 'narrator',
        text: 'The night market never sleeps, and neither do you. Lanterns sway over the stalls, and every pocket in the square is a door waiting to be opened.',
        scene: 'market',
        cast: [],
      },
      { speaker: 'mags', text: 'Three purses by moonrise, sparrow, or no supper. And stay off the lantern man’s stall. He watches everyone.', cast: ['hero', 'mags'], pose: 'point', mood: 'stern' },
      { speaker: 'wick', text: 'Hungry again, little sparrow? Here, a toffee. Hands in your own pockets, mind, and we’ll always be friends.', pose: 'offer', mood: 'happy' },
      { speaker: 'hero', text: 'Thanks, Mister Wick.', mood: 'happy' },
      { speaker: 'narrator', text: 'You take the toffee, and you still try his till when he turns away. It is locked. It is always locked.', cast: ['hero'] },
      {
        speaker: 'narrator',
        text: 'Then a broad soldier with a pipe and one blind eye stops to buy tobacco, his purse hanging loose from his belt. You are quick. He is quicker. A hand like an iron cuff closes around your wrist.',
        cast: ['hero', 'holt'],
      },
      { speaker: 'holt', text: 'Seven coins in that purse, and you went for the eighth, which is a button. Bad counting, sprat.', pose: 'point', mood: 'smirk' },
      { speaker: 'holt', text: 'Who taught you to lift like that?', pose: 'arms-crossed', mood: 'stern' },
    ],
    choice: {
      prompt: 'The soldier won’t let go. What do you do?',
      options: [
        {
          id: 'run',
          label: 'Twist free and run',
          effects: {},
          outcome: 'You twisted free of the soldier and ran, and he laughed and invited you to the Academia anyway.',
          replies: [
            { speaker: 'narrator', text: 'You twist, duck, and run. Three streets later, his voice still carries after you.', cast: ['hero', 'holt'] },
            { speaker: 'holt', text: 'Fast! Good! Come to the Academia gate tomorrow, sprat, and we’ll see what else you can do!', pose: 'cheer', mood: 'laughing' },
          ],
        },
        {
          id: 'lie',
          label: 'Lie: “I was giving it back, sir.”',
          effects: { trust: -1 },
          outcome: 'You lied to the soldier who caught you, and he admired it.',
          replies: [
            { speaker: 'hero', text: 'I was giving it back, sir. It fell off.', cast: ['hero', 'holt'], pose: 'shrug', mood: 'smirk' },
            { speaker: 'holt', text: 'Giving it back. With your teeth showing. …You lie better than half my cadets.', pose: 'shrug', mood: 'laughing' },
          ],
        },
        {
          id: 'truth',
          label: 'Tell the truth: “I’m hungry.”',
          effects: { mercy: 1 },
          outcome: 'You told the soldier who caught you the truth: you were hungry.',
          develops: [{ who: 'holt', bond: 1 }],
          replies: [
            { speaker: 'hero', text: 'I’m hungry, sir. That’s all.', cast: ['hero', 'holt'], pose: 'stand', mood: 'crying' },
            { speaker: 'holt', text: '…Hungry. Aye. I know hungry. Honest, too, and that’s rarer than quick.', pose: 'think', mood: 'sad' },
          ],
        },
      ],
    },
    closing: [
      {
        speaker: 'holt',
        text: 'The Academia Imperatorius takes one student a year on an instructor’s word. In twenty years, I’ve never used mine. Come along, sprat. Let’s see if they can teach you to count.',
        cast: ['hero', 'holt'],
        pose: 'talk',
        mood: 'neutral',
      },
      { speaker: 'narrator', text: 'Old Mags watches you go from the shadows. She does not try to stop you.' },
      { speaker: 'wick', text: 'Off to the Academia, little sparrow? Well, well. Don’t worry. I’ll be right here when you get back.' },
    ],
    summary:
      'You grew up picking pockets in the night market for Old Mags. When you tried to rob a broad soldier with a blind eye, he caught you, and sponsored you into the Academia Imperatorius instead of turning you in.',
    develops: [
      { who: 'mags', standing: 'ally', learn: 'mags-orphans' },
      { who: 'holt', learn: 'holt-sponsor' },
    ],
  },
  {
    id: 'too-much-light',
    act: 0,
    number: 1,
    title: 'Too Much Light',
    origin: 'prodigy',
    heroAge: 'child',
    opening: [
      {
        speaker: 'narrator',
        text: 'Above the town there is a hill where nobody goes after dark. You go every night, because it is the only place you can practise without breaking anything.',
        scene: 'moth-hill',
        cast: [],
      },
      { speaker: 'ysolde', text: 'There you are. Your supper’s cold, and so are my feet.', cast: ['hero', 'ysolde'], mood: 'happy' },
      { speaker: 'hero', text: 'Watch this, Gran.', pose: 'point', mood: 'happy' },
      { speaker: 'narrator', text: 'You cup your hands, and light pours out of them: silver, then gold, then far too bright. The whole hill lights up like noon.' },
      { speaker: 'ysolde', text: 'Easy, little star. Easy now.', pose: 'recoil', mood: 'scared' },
      { speaker: 'narrator', text: 'Down in the town, dogs bark and shutters bang open. Every face turns toward the hill.' },
      { speaker: 'narrator', text: 'And in one window far below, a lantern is lifted, held very still for a long moment, and then put out.' },
      { speaker: 'ysolde', text: 'Your mother had a spark. Yours is a bonfire.', pose: 'think', mood: 'neutral' },
      {
        speaker: 'ysolde',
        text: 'There is a school, far from here, where the masters study the moon and the stars, and children like you. The Lunastra Scholarium. It costs more than this whole town.',
        pose: 'talk',
        mood: 'sad',
      },
    ],
    choice: {
      prompt: 'What do you do with your gift?',
      options: [
        {
          id: 'hide',
          label: 'Hide it, so nobody stares at you like that again',
          effects: {},
          outcome: 'You tried to hide your magic, so nobody would stare at you again.',
          replies: [
            { speaker: 'hero', text: 'I’ll hide it, Gran. I don’t want everyone looking at me.', cast: ['hero', 'ysolde'], pose: 'stand', mood: 'blush' },
            { speaker: 'ysolde', text: 'Hide a light, little star, and it only burns brighter when it gets out.', pose: 'hand-on-heart', mood: 'sad' },
          ],
        },
        {
          id: 'help',
          label: 'Use it to light every cold window in town',
          effects: { mercy: 1 },
          outcome: 'You used your magic to light every cold window in town.',
          develops: [{ who: 'ysolde', bond: 1 }],
          replies: [
            { speaker: 'narrator', text: 'Every cold window in town glows warm that night. In the morning, the neighbours leave bread on Gran’s step.', cast: ['hero', 'ysolde'] },
            { speaker: 'ysolde', text: 'That’s what a light is for, little star. Remember that, wherever you go.', pose: 'talk', mood: 'happy' },
          ],
        },
        {
          id: 'brighter',
          label: 'Push it further, to see how bright you can burn',
          effects: { trust: -1 },
          outcome: 'You pushed your magic as far as it would go, to see how bright you could burn.',
          replies: [
            { speaker: 'narrator', text: 'The light grows until the stars go pale and your hands begin to shake. Far below, a window slams shut.', cast: ['hero', 'ysolde'] },
            { speaker: 'ysolde', text: 'Enough! Every eye in the kingdom doesn’t need to see you, child. Not yet.', pose: 'point', mood: 'angry' },
          ],
        },
      ],
    },
    closing: [
      {
        speaker: 'narrator',
        text: 'A week later a letter comes, sealed in blue wax with a silver moon. The Lunastra Scholarium has heard of a light on a hill, and offers a charity place.',
        cast: ['hero', 'ysolde'],
      },
      { speaker: 'ysolde', text: 'I’ll wash twice the linen. Go, little star. Don’t look back at me. Look up.', pose: 'hand-on-heart', mood: 'crying' },
    ],
    summary:
      'You grew up poor with your grandmother, Gran Ysolde, and practised magic on a hill above town. One night your light lit up the whole hill, and the Lunastra Scholarium offered you a charity place.',
    develops: [{ who: 'ysolde', standing: 'ally', learn: 'ysolde-gift' }],
  },
  {
    id: 'bone-road-born',
    act: 0,
    number: 1,
    title: 'Born on the Bone Road',
    origin: 'blessed',
    heroAge: 'child',
    opening: [
      {
        speaker: 'narrator',
        text: 'You were born in a caravan on the bone road, under the skull of a fallen god. The midwife swore the ember in its empty eye flared when you cried.',
        scene: 'bone-desert',
        cast: [],
      },
      { speaker: 'narrator', text: 'Ten years later, you come back.' },
      { speaker: 'ione', text: 'Do you hear it, child? Most people only hear the wind.', cast: ['hero', 'ione'], pose: 'think', mood: 'neutral' },
      { speaker: 'hero', text: 'It’s saying my name.', pose: 'think', mood: 'scared' },
      { speaker: 'ione', text: 'Yes. It has been saying your name since before you were born.', pose: 'hand-on-heart', mood: 'neutral' },
      { speaker: 'narrator', text: 'When you look up at the skull, your eyes catch the light the way its ember does: a slow, steady glow.' },
      {
        speaker: 'ione',
        text: 'I am Sister Ione, of the Old Gods. They did not all die here, whatever the songs say. One of them only fell asleep, and it chose you.',
        pose: 'talk',
        mood: 'neutral',
      },
      { speaker: 'hero', text: 'Chose me for what?', pose: 'shrug' },
      { speaker: 'ione', text: 'That, it has not said. It speaks in feelings, not words. And today it feels afraid. Afraid of a light, in a town far from here.', pose: 'think', mood: 'sad' },
    ],
    choice: {
      prompt: 'The voice whispers again. What do you do?',
      options: [
        {
          id: 'answer',
          label: 'Answer it: “I’m listening.”',
          effects: { trust: 1 },
          outcome: 'You answered the sleeping god’s voice: you were listening.',
          develops: [{ who: 'ione', bond: 1 }],
          replies: [
            { speaker: 'hero', text: 'I’m listening.', cast: ['hero', 'ione'], pose: 'kneel', mood: 'neutral' },
            { speaker: 'narrator', text: 'The whisper grows warm, like a hand on your shoulder. For a moment you see a city full of lanterns, and a single moth circling them.' },
          ],
        },
        {
          id: 'refuse',
          label: 'Refuse it: “Leave me alone.”',
          effects: {},
          outcome: 'You told the sleeping god’s voice to leave you alone.',
          replies: [
            { speaker: 'hero', text: 'Leave me alone. I didn’t ask for this.', cast: ['hero', 'ione'], pose: 'recoil', mood: 'angry' },
            { speaker: 'ione', text: 'It will wait, child. Gods are very patient, and very persistent.', pose: 'shrug', mood: 'sad' },
          ],
        },
        {
          id: 'name',
          label: 'Ask the god its name',
          effects: { mercy: 1 },
          outcome: 'You asked the sleeping god its name, and it told you: Ossar.',
          replies: [
            { speaker: 'hero', text: 'What’s your name?', cast: ['hero', 'ione'], pose: 'think', mood: 'surprised' },
            { speaker: 'narrator', text: 'The wind dies away completely. Then, very faintly, one word you will not understand for many years: Ossar.' },
            { speaker: 'ione', text: 'In forty years of prayer it has never told anyone that. Not even me.', pose: 'hand-on-heart', mood: 'surprised' },
          ],
        },
      ],
    },
    closing: [
      {
        speaker: 'ione',
        text: 'The masters of the Lunastra Scholarium study things like you, child. Strange lights. Old voices. I will write to them tonight.',
        cast: ['hero', 'ione'],
        pose: 'talk',
        mood: 'neutral',
      },
      { speaker: 'narrator', text: 'As you leave, the ember in the skull’s eye glows a little brighter, the way a fire does when someone it loves walks away.' },
    ],
    summary:
      'You were born on the bone road beneath a fallen god’s skull, and a sleeping god has whispered your name ever since. Sister Ione of the Old Gods wrote to the Lunastra Scholarium about you.',
    develops: [{ who: 'ione', standing: 'ally', learn: 'ione-voice' }],
  },
  {
    id: 'lantern-man',
    act: 1,
    number: 1,
    title: 'The Moth',
    unlockedBy: 'old-fort',
    opening: [
      {
        speaker: 'narrator',
        text: 'Smoke still hangs over the Old Watch Fort. Your soldiers pick through what the deserters left behind.',
        scene: 'fort-yard',
        cast: [],
      },
      {
        speaker: 'holt',
        text: 'Forty-two deserters, Captain, and not one of them could hold a wall. Now come down to the cellar. You’ll want to see this.',
        cast: ['hero', 'holt'],
        pose: 'point',
      },
      { speaker: 'hero', text: 'Any of ours hurt?', pose: 'think' },
      {
        speaker: 'holt',
        text: 'Seven scratched, two bruised, and one fell off the wall and landed on a deserter. I’m counting that one as a tactic.',
        pose: 'shrug',
        mood: 'happy',
      },
      {
        speaker: 'narrator',
        text: 'Crates. Dozens of them. Inside, new swords, still oiled, and every hilt is stamped with a tiny moth.',
        scene: 'fort-cellar',
      },
      {
        speaker: 'narrator',
        text: 'You lift a blade into the torchlight. It is light, keen, and perfectly balanced: better than anything your own smith has ever made.',
      },
      { speaker: 'hero', text: 'Who makes steel like this?', pose: 'think', mood: 'surprised' },
      { speaker: 'holt', text: 'Nobody I know, Captain. And I know every smith from here to the sea.', pose: 'shrug' },
      { speaker: 'hero', text: 'Deserters don’t buy new steel. Where did all this come from?', pose: 'think' },
      { speaker: 'holt', text: 'Sixty-three crates. I counted twice. Half these blades are better than ours, and ours were the old king’s best.', pose: 'shrug' },
      {
        speaker: 'narrator',
        text: 'Your soldiers drag in the deserters’ captain: a gaunt man with one ear, turning a battered coin over in his bound fingers.',
        cast: ['hero', 'brannoc', 'holt'],
        poses: { brannoc: 'bound' },
        moods: { brannoc: 'sad' },
      },
      { speaker: 'brannoc', text: 'Brannoc. I marched under the old king’s banner, back when there was a king. This coin’s the last wage he ever paid me.' },
      { speaker: 'brannoc', text: 'The swords were a gift. Came at night, by cart. The man never showed his face. Called himself the Moth.' },
      { speaker: 'brannoc', text: 'Said he wanted the roads kept dangerous. Laughed when he said it. A dry little laugh, like paper burning.', mood: 'neutral' },
      { speaker: 'holt', text: 'A merchant who gives his wares away. Forty years a soldier, and I’ve never met one of those.', pose: 'talk' },
      { speaker: 'brannoc', text: 'He’ll want paying eventually. That kind always does. Trust me, I know a debt when I see one.' },
      {
        speaker: 'narrator',
        text: 'Brannoc glances at his men, bound in the courtyard. Twenty of them, tired and hungry.',
        scene: 'fort-yard',
      },
      { speaker: 'brannoc', text: 'So, {hero}. What happens to us? I’d flip you for it, but I doubt you’d take the bet.', mood: 'smirk' },
    ],
    choice: {
      prompt: 'What do you do with the deserters?',
      options: [
        {
          id: 'enlist',
          label: 'Take them into your army',
          effects: { mercy: 1 },
          ally: 'brannoc',
          outcome: 'You took Brannoc and his men into your army.',
          develops: [
            { who: 'brannoc', standing: 'ally', bond: 2, learn: 'brannoc-debt' },
            { who: 'holt', bond: -1 },
          ],
          replies: [
            { speaker: 'hero', text: 'You’ll march under my banner now. Desert me, and the roads will be the least of your worries.', pose: 'point', mood: 'stern' },
            { speaker: 'brannoc', text: 'Fair terms. Fairer than we’d have given you. Consider me in your debt.', pose: 'salute', poses: { brannoc: 'stand' }, moods: { brannoc: 'happy' } },
            { speaker: 'holt', text: 'Wonderful. Twenty-one more mouths to feed. I’ll be keeping my good eye on that one, Captain.', pose: 'arms-crossed' },
          ],
        },
        {
          id: 'release',
          label: 'Send them into the wilds, unarmed',
          effects: {},
          outcome: 'You sent Brannoc and his men into the wilds, unarmed.',
          develops: [{ who: 'brannoc', standing: 'free', bond: 1, learn: 'brannoc-debt' }],
          replies: [
            { speaker: 'hero', text: 'Leave the swords. Leave the fort. If I see you on my roads again, I won’t be this kind.', pose: 'point', mood: 'stern' },
            { speaker: 'brannoc', text: 'Unarmed, on roads like these. You’re colder than you look. Still, a debt’s a debt. I won’t forget it.', pose: 'shrug', poses: { brannoc: 'stand' }, mood: 'sad' },
          ],
        },
        {
          id: 'hang',
          label: 'Hand them over to be hanged',
          effects: { mercy: -1 },
          outcome: 'You handed Brannoc and his men over to be hanged.',
          develops: [
            { who: 'brannoc', standing: 'dead' },
            { who: 'holt', bond: 1 },
          ],
          replies: [
            { speaker: 'hero', text: 'You robbed travellers and called it a living. The law can decide what that’s worth.', pose: 'arms-crossed', mood: 'stern' },
            { speaker: 'brannoc', text: 'The gallows, then. Remember me when the Moth comes to collect from you.', pose: 'fist', mood: 'angry' },
            { speaker: 'holt', text: 'A hard call, Captain. Hard, but the law’s the law. The old king would’ve done the same.', pose: 'talk', mood: 'sad' },
          ],
        },
      ],
    },
    closing: [
      { speaker: 'narrator', text: 'Before you leave, you pocket one of the stamped hilts. The little moth catches the light.' },
      {
        speaker: 'narrator',
        text: 'Holt lingers by the burned gate, turning a small carved bird over in his fingers, counting something under his breath. When he sees you looking, he tucks it away.',
        scene: 'burned-gate',
        cast: ['holt'],
        poses: { holt: 'think' },
        moods: { holt: 'sad' },
      },
      { speaker: 'narrator', text: 'On the road home you pass the market, busy as ever. Wick waves you over from his stall.', scene: 'market', cast: [] },
      { speaker: 'wick', text: 'Back from the old fort already, my friend? Victorious, I hope! Victors deserve the finest things, and it so happens I have a few.' },
    ],
    summary:
      'You took the Old Watch Fort. In its cellar, Holt found crates of brand-new swords, every hilt stamped with a tiny moth. The deserters’ captain, Brannoc, said they were a gift from a stranger who called himself the Moth.',
    mothClues: [
      'Gave crates of new swords to a band of deserters, and asked nothing in return.',
      'Came at night, by cart, and never showed his face.',
      'Wanted the roads kept dangerous. Laughed when he said it, a dry little laugh, like paper burning.',
    ],
    develops: [
      { who: 'holt', standing: 'ally', stage: 1, learn: 'holt-counts' },
      { who: 'holt', learn: 'holt-old-guard' },
      { who: 'holt', learn: 'holt-carving' },
      { who: 'brannoc', standing: 'prisoner', stage: 1, learn: 'brannoc-coin' },
      { who: 'brannoc', learn: 'brannoc-moth' },
      { who: 'wick', standing: 'ally', stage: 1, learn: 'wick-market' },
    ],
  },
  {
    id: 'around-the-fire',
    act: 1,
    number: 1,
    title: 'Around the Fire',
    interlude: true,
    streakNeeded: 3,
    opening: [
      {
        speaker: 'narrator',
        text: 'Three days of good marching since the Old Watch Fort. Tonight your army camps in a quiet valley, and for once nobody is fighting anybody.',
        scene: 'camp-night',
        cast: [],
      },
      {
        speaker: 'narrator',
        text: 'Holt sits by the fire with his boots off and his pipe lit, counting the stars as if they owed him money.',
        cast: ['hero', 'holt'],
        poses: { holt: 'think' },
      },
      {
        speaker: 'holt',
        text: 'Four hundred and six, Captain. Give or take. The old king used to say a soldier who can count the stars can count anything.',
        mood: 'neutral',
        pose: 'point',
        poses: { holt: 'arms-crossed' },
      },
      { speaker: 'hero', text: 'Did you serve him long?', pose: 'think' },
      {
        speaker: 'holt',
        text: 'Forty years. I carried his banner at Harrow Ford, and his shield at the very end. Neither did him much good.',
        mood: 'sad',
        pose: 'shrug',
      },
      {
        speaker: 'brannoc',
        text: 'Harrow Ford. I was there too, Sergeant. Other side of the river.',
        mood: 'happy',
        when: { who: 'brannoc', standing: ['ally'] },
        cast: ['hero', 'brannoc', 'holt'],
        pose: 'shrug',
      },
      {
        speaker: 'holt',
        text: '…Were you, now. Then you owe me a pair of boots, deserter. I lost mine in that river.',
        mood: 'happy',
        when: { who: 'brannoc', standing: ['ally'] },
        pose: 'talk',
      },
      {
        speaker: 'narrator',
        text: 'The fire pops. Holt turns his little carved bird over in his fingers, the way other men worry a coin.',
        cast: ['hero', 'holt'],
      },
      { speaker: 'hero', text: 'You’re always holding that bird.', pose: 'think' },
      { speaker: 'holt', text: 'Am I? Habit, Captain. Same as the counting.', pose: 'shrug', mood: 'surprised' },
    ],
    choice: {
      prompt: 'What do you say to Holt?',
      options: [
        {
          id: 'stories',
          label: 'Share a drink, and let him tell old war stories',
          effects: {},
          outcome: 'You shared a drink with Holt and let him tell his old war stories.',
          develops: [{ who: 'holt', bond: 1 }],
          replies: [
            { speaker: 'hero', text: 'Tell me about Harrow Ford, then. The real version.', pose: 'talk', mood: 'happy' },
            { speaker: 'holt', text: 'Ha. The real version has more mud and fewer heroes. Pour, Captain, and I’ll tell it.', pose: 'talk', mood: 'laughing' },
            {
              speaker: 'narrator',
              text: 'As he talks you can almost see it: rain, knee-deep mud, the river running red under a broken bridge, and the old king’s banner still flying in the current.',
              scene: 'harrow-ford',
              cast: [],
            },
            { speaker: 'narrator', text: 'He talks until the fire burns low. Not once does he mention the bird again.', scene: 'camp-night', cast: ['hero', 'holt'] },
          ],
        },
        {
          id: 'bird',
          label: 'Ask him about the carved bird',
          effects: {},
          outcome: 'You asked Holt about his carved bird. He said his son made it, long ago.',
          develops: [{ who: 'holt', learn: 'holt-bird-son' }],
          replies: [
            { speaker: 'hero', text: 'Who carved it?', pose: 'think' },
            {
              speaker: 'holt',
              text: 'My son. A long time ago. He was better with a knife than a sword. It didn’t save him.',
              mood: 'sad',
              pose: 'stand',
            },
            { speaker: 'holt', text: 'Goodnight, Captain.', pose: 'stand', mood: 'sad' },
            {
              speaker: 'narrator',
              text: 'He walks off into the dark. Later, from the far side of camp, you hear him counting under his breath.',
              cast: ['hero'],
            },
          ],
        },
        {
          id: 'early',
          label: 'Turn in early',
          effects: {},
          outcome: 'You turned in early, and left Holt alone by the fire.',
          replies: [
            { speaker: 'hero', text: 'Get some sleep, Sergeant. Long road tomorrow.', pose: 'stand' },
            { speaker: 'holt', text: 'Aye. Long road.', pose: 'stand' },
            {
              speaker: 'narrator',
              text: 'From your tent you look back once. He’s still by the fire with a folded letter, reading it twice before he feeds it to the flames.',
              cast: ['holt'],
              poses: { holt: 'think' },
            },
          ],
        },
      ],
    },
    closing: [{ speaker: 'narrator', text: 'Morning comes grey and cold, and the army marches on toward the Grey Keep.', cast: [] }],
    summary:
      'Three days after the Old Watch Fort, your army camped in a quiet valley. Holt counted the stars, spoke of forty years under the old king and of Harrow Ford, and turned his carved bird over in his fingers.',
    develops: [{ who: 'holt', learn: 'holt-harrow' }],
  },
  {
    id: 'grey-keep',
    act: 1,
    number: 2,
    title: 'The Grey Keep',
    unlockedBy: 'mordrake',
    opening: [
      {
        speaker: 'narrator',
        text: 'The Grey Keep has fallen. Snow drifts through the broken windows of Baron Mordrake’s great hall, and his banners hang in tatters.',
        scene: 'keep-hall',
        cast: [],
      },
      {
        speaker: 'holt',
        text: 'Thirty-one banners, Captain. Every one of them stitched new this spring. That’s a lord who was expecting a war.',
        cast: ['hero', 'holt'],
        pose: 'point',
      },
      {
        speaker: 'narrator',
        text: 'Mordrake waits at the head of his long table, still in his black plate, as if this were a council and not a surrender.',
        cast: ['hero', 'mordrake', 'holt'],
      },
      {
        speaker: 'mordrake',
        text: 'Ah. The conqueror. Do sit, if you like. I’m told it’s customary to be gracious in defeat, though I confess I’ve had very little practice.',
        mood: 'happy',
        pose: 'talk',
      },
      { speaker: 'hero', text: 'You armed for war all spring. Against whom?', pose: 'think' },
      { speaker: 'mordrake', text: 'Against the Ash Witch, of course. Letter after letter, all winter: she was gathering an army in the fen.', pose: 'point' },
      { speaker: 'mordrake', text: 'Unsigned, every one. I took it for a friend’s discretion.', pose: 'shrug', mood: 'sad' },
      {
        speaker: 'narrator',
        text: 'He slides a stack of letters down the table. Every seal is the same: a tiny moth, pressed in grey wax.',
      },
      { speaker: 'narrator', text: 'You break one of the seals and read the letter aloud.' },
      {
        speaker: 'hero',
        text: '“My lord. The Witch gathers in the fen. Strike before she strikes you. A friend.”',
        pose: 'think',
      },
      {
        speaker: 'mordrake',
        text: 'Every one the same. Patient. Polite. Never once asking for anything, until the steel arrived, and the bill with it.',
        mood: 'sad',
        pose: 'shrug',
      },
      { speaker: 'holt', text: 'Same hand on every one, Captain. Neat. Practised. Somebody writes a great many letters.', pose: 'think' },
      {
        speaker: 'mordrake',
        text: 'I served the old king, you know, before the end. When he fell, I swore I would never again be caught unready. You see how well that went.',
        mood: 'sad',
        pose: 'hand-on-heart',
      },
      {
        speaker: 'mordrake',
        text: 'So I bought steel. A great deal of it, from the very man who wrote these, I now suspect. I am an old fool, conqueror, but I am not a liar.',
        mood: 'sad',
        pose: 'hand-on-heart',
      },
      {
        speaker: 'brannoc',
        text: 'Funny. The Moth told my lads the Witch was coming for them too. Busy fellow.',
        mood: 'happy',
        when: { who: 'brannoc', standing: ['ally'] },
        cast: ['hero', 'brannoc', 'mordrake', 'holt'],
        pose: 'shrug',
      },
      {
        speaker: 'narrator',
        text: 'Holt isn’t listening. He is turning his little carved bird over in his fingers, lips moving.',
        cast: ['hero', 'mordrake', 'holt'],
        poses: { holt: 'think' },
      },
      { speaker: 'holt', text: 'Two hundred and twelve.', mood: 'neutral' },
      { speaker: 'hero', text: 'Two hundred and twelve what?', pose: 'think', mood: 'surprised' },
      {
        speaker: 'holt',
        text: 'Hm? Nothing, Captain. Old habit. Counting the stones in the wall.',
        mood: 'surprised',
        pose: 'shrug',
        poses: { holt: 'arms-crossed' },
      },
      { speaker: 'mordrake', text: 'So. What becomes of the Grey Keep, and of its foolish old baron?', pose: 'kneel', mood: 'sad' },
    ],
    choice: {
      prompt: 'What do you do with Baron Mordrake?',
      options: [
        {
          id: 'vassal',
          label: 'Spare him, as your vassal',
          effects: { mercy: 1 },
          ally: 'mordrake',
          outcome: 'You spared Baron Mordrake and let him keep the Grey Keep as your vassal.',
          develops: [
            { who: 'mordrake', standing: 'ally', bond: 2 },
            { who: 'holt', bond: 1 },
          ],
          replies: [
            {
              speaker: 'hero',
              text: 'Keep your hall, Baron. But your steel answers to me now, and so do your letters. If another moth arrives, I want it.',
              mood: 'stern',
              pose: 'point',
            },
            {
              speaker: 'mordrake',
              text: 'Generous. Unwisely generous, perhaps. But I do not forget generosity. I shall watch for moths.',
              mood: 'happy',
              pose: 'hand-on-heart',
            },
            { speaker: 'holt', text: 'A lord who owes you his life is worth ten who don’t, Captain. Usually.', pose: 'talk', mood: 'neutral' },
          ],
        },
        {
          id: 'exile',
          label: 'Take his keep, and send him into exile',
          effects: {},
          outcome: 'You took the Grey Keep and sent Baron Mordrake into exile.',
          develops: [{ who: 'mordrake', standing: 'free', bond: -1 }],
          replies: [
            { speaker: 'hero', text: 'The Grey Keep is mine. Take a horse and go, and don’t come back.', pose: 'point', mood: 'angry' },
            {
              speaker: 'mordrake',
              text: 'Exile. At my age. Well, the roads are full of old men with grievances. I shall be in good company.',
              mood: 'sad',
              pose: 'shrug',
            },
            { speaker: 'holt', text: 'Cold, Captain. But clean.', pose: 'arms-crossed' },
          ],
        },
        {
          id: 'execute',
          label: 'Execute him for the war he started',
          effects: { mercy: -1 },
          outcome: 'You had Baron Mordrake executed in his own hall.',
          develops: [
            { who: 'mordrake', standing: 'dead', learn: 'mordrake-warning' },
            { who: 'holt', bond: -1 },
          ],
          replies: [
            { speaker: 'hero', text: 'You bought the steel and you raised the army. That makes the war yours.', pose: 'arms-crossed', mood: 'stern' },
            {
              speaker: 'mordrake',
              text: 'Then let it be quick. And, conqueror: read your own letters closely. Whoever wrote mine knows your name too.',
              pose: 'fist',
            },
            {
              speaker: 'holt',
              text: 'Done is done, Captain. I’ve watched kings hang men for less. I’ve never liked it.',
              mood: 'sad',
              pose: 'talk',
            },
          ],
        },
      ],
    },
    closing: [
      {
        speaker: 'narrator',
        text: 'As you leave the hall, Holt slips one of the moth-sealed letters into his coat when he thinks no one is watching.',
        scene: 'keep-courtyard',
        cast: ['holt'],
        poses: { holt: 'stand' },
      },
      { speaker: 'narrator', text: 'Back at the market, Wick has saved you a seat beside his brazier.', scene: 'market', cast: [] },
      {
        speaker: 'wick',
        text: 'My friend! The conqueror of the Grey Keep, at my humble stall. I’ve put something special aside for you. Victors’ prices, of course.',
      },
    ],
    summary:
      'You took the Grey Keep. Baron Mordrake said he armed only because unsigned letters, sealed with wax moths, warned him all winter that the Ash Witch was coming for him. He bought his steel from the man who wrote them.',
    mothClues: [
      'Sent Baron Mordrake unsigned letters all winter, warning him the Ash Witch was arming against him.',
      'Seals his letters with a little moth, pressed in grey wax.',
      'Frightened Mordrake into war, then sold him the steel to fight it.',
    ],
    develops: [
      { who: 'mordrake', standing: 'prisoner', stage: 1, learn: 'mordrake-proud' },
      { who: 'mordrake', learn: 'mordrake-letters' },
      { who: 'holt', stage: 2, learn: 'holt-days' },
    ],
  },
  {
    id: 'cinder-fen',
    act: 1,
    number: 3,
    title: 'Cinder Fen',
    unlockedBy: 'witch',
    opening: [
      {
        speaker: 'narrator',
        text: 'The Cinder Fen still smoulders. Black reeds stand in black water, and ash falls like snow that never melts.',
        scene: 'cinder-fen',
        cast: [],
      },
      {
        speaker: 'narrator',
        text: 'You walk the last mile on foot. Your boots sink in ash, and here and there you pass the black shells of houses.',
        scene: 'burned-village',
        cast: ['hero', 'holt'],
      },
      { speaker: 'holt', text: 'Forty-four huts on the old maps, Captain. I count one. The rest are ash.', pose: 'point', mood: 'sad' },
      { speaker: 'narrator', text: 'Outside one of the shells lies a child’s doll, burned down to the wire.' },
      { speaker: 'hero', text: 'This wasn’t an army’s work.', pose: 'kneel', mood: 'sad' },
      {
        speaker: 'narrator',
        text: 'The Ash Witch waits on the steps of that last hut, a glass jar of moths in her hand. She does not bow.',
        scene: 'cinder-fen',
        cast: ['hero', 'morwen', 'holt'],
      },
      {
        speaker: 'morwen',
        text: 'So you’re the one who knocked down my last wall. Congratulations, conqueror. It was the only one still standing.',
        mood: 'stern',
        pose: 'talk',
      },
      { speaker: 'hero', text: 'Baron Mordrake swore you were raising an army against him.', pose: 'think' },
      { speaker: 'morwen', text: 'An army. Look around you. Does this look like a woman with an army?', pose: 'shrug', mood: 'angry' },
      {
        speaker: 'morwen',
        text: 'Two winters ago a trader sold me oil that never burns down. “Everlasting,” he called it. Light your fen through the longest night.',
      },
      { speaker: 'narrator', text: 'She looks out across the black water, and for a moment her voice goes quiet.' },
      {
        speaker: 'morwen',
        text: 'It burned, all right. It burned everything. My garden, my neighbours, my mother’s house. It would not go out.',
        mood: 'sad',
        pose: 'fist',
      },
      {
        speaker: 'morwen',
        text: 'I went to town for help. New lamps, new oil, new everything. Nobody had ever seen my trader. Nobody ever does.',
        mood: 'sad',
        pose: 'shrug',
      },
      {
        speaker: 'morwen',
        text: 'I’ve hunted him ever since. Moths fly toward his kind of fire, so I keep moths. Every night I let one go and follow it.',
        mood: 'stern',
      },
      { speaker: 'hero', text: 'And where do they fly?', pose: 'think' },
      { speaker: 'narrator', text: 'She uncorks the jar. A moth climbs out, circles her hand once, and flies off over the black water.' },
      { speaker: 'morwen', text: 'Toward town. Always toward town. And then I lose them among the lights.', pose: 'point' },
      {
        speaker: 'brannoc',
        text: 'So the “witch” got robbed by the same man as the rest of us. Makes a change from witches doing the robbing.',
        mood: 'happy',
        when: { who: 'brannoc', standing: ['ally'] },
        cast: ['hero', 'brannoc', 'morwen', 'holt'],
        pose: 'shrug',
      },
      {
        speaker: 'narrator',
        text: 'Morwen’s gaze moves past you and settles on Holt. It stays there a moment too long.',
        cast: ['hero', 'morwen', 'holt'],
      },
      { speaker: 'morwen', text: 'Some free advice, since you’ve taken everything else. One of yours lies to you. Every single day.', pose: 'talk', mood: 'happy' },
      {
        speaker: 'holt',
        text: 'Mind your tongue, witch. Captain, she’d say anything to save her neck.',
        pose: 'fist',
      },
      { speaker: 'morwen', text: 'Would I? Well. You’ll find out, one way or the other.', pose: 'shrug', mood: 'smirk' },
      { speaker: 'morwen', text: 'So, conqueror. Burn the last of me, or don’t. Decide.', pose: 'stand', mood: 'stern' },
    ],
    choice: {
      prompt: 'What do you do with the Ash Witch?',
      options: [
        {
          id: 'trust',
          label: 'Trust her, and ask her to hunt the Moth with you',
          effects: { trust: 1, mercy: 1 },
          ally: 'morwen',
          outcome: 'You trusted the Ash Witch, Morwen, and asked her to help you hunt the Moth.',
          develops: [
            { who: 'morwen', standing: 'ally', bond: 2, romance: 1 },
            { who: 'holt', bond: -1 },
          ],
          replies: [
            {
              speaker: 'hero',
              text: 'Help me find him. Your moths and my army. Whatever he did to your fen, he’s doing to every kingdom in reach.',
              pose: 'hand-on-heart',
            },
            { speaker: 'morwen', text: '…You’re a strange sort of conqueror. Fine. I keep my moths, and you keep your sergeant away from my hut.', pose: 'talk', mood: 'blush' },
            {
              speaker: 'morwen',
              text: 'Oh, and {hero}? You might want to wash. You’ve got half my fen on your face.',
              mood: 'happy',
              pose: 'point',
            },
            { speaker: 'holt', text: 'Your call, Captain. I’ll be counting the silverware.', pose: 'arms-crossed' },
          ],
        },
        {
          id: 'peace',
          label: 'Leave her to rebuild in peace',
          effects: { mercy: 1 },
          outcome: 'You left the Ash Witch to rebuild the Cinder Fen in peace.',
          develops: [{ who: 'morwen', standing: 'free', bond: 1 }],
          replies: [
            { speaker: 'hero', text: 'Rebuild. Nobody troubles the fen again while I hold these lands.', pose: 'talk', mood: 'happy' },
            { speaker: 'morwen', text: 'Kind. Unexpected. If my moths find him first, I’ll send one your way.', pose: 'shrug', mood: 'blush' },
            { speaker: 'holt', text: 'Sensible, Captain. Witches and soldiers don’t mix.', pose: 'talk', mood: 'neutral' },
          ],
        },
        {
          id: 'drive-out',
          label: 'Drive her out as a witch',
          effects: { mercy: -1, trust: -1 },
          outcome: 'You drove the Ash Witch out of the Cinder Fen.',
          develops: [
            { who: 'morwen', standing: 'free', bond: -2 },
            { who: 'holt', bond: 1 },
          ],
          replies: [
            { speaker: 'hero', text: 'Take your jars and go. The fen is mine now.', pose: 'point', mood: 'stern' },
            { speaker: 'morwen', text: 'Of course it is. Everything is somebody’s. Enjoy the ashes.', pose: 'fist', mood: 'angry' },
            { speaker: 'holt', text: 'Good riddance, Captain. Lies, she says. Lies about our own.', pose: 'arms-crossed' },
          ],
        },
      ],
    },
    closing: [
      {
        speaker: 'narrator',
        text: 'As you ride away, a moth slips free of its jar and flutters off over the black water, toward the distant lights of town.',
        cast: [],
      },
      { speaker: 'narrator', text: 'In town the market is warm and bright after the fen. Wick waves a gloved hand.', scene: 'market' },
      {
        speaker: 'wick',
        text: 'Smoke in your hair, my friend! The fen, was it? Dreadful business, that fire. I always say: never trust a light you didn’t buy from someone you know.',
      },
    ],
    summary:
      'You took the Cinder Fen and met the Ash Witch, Morwen. She was never raising an army: her fen burned on “everlasting” oil a trader sold her, and she has hunted him ever since, following moths toward his fire. She warned you that one of your own lies to you every day.',
    mothClues: [
      'Sold the Ash Witch an “everlasting” oil that burned her fen to ash and would not go out.',
      'Moths fly toward his fire. The Witch’s moths always fly toward town.',
    ],
    develops: [
      { who: 'morwen', standing: 'prisoner', stage: 1, learn: 'morwen-oil' },
      { who: 'morwen', learn: 'morwen-moths' },
      { who: 'morwen', learn: 'morwen-town' },
      { who: 'morwen', learn: 'morwen-warning' },
    ],
  },
  {
    id: 'night-watch',
    act: 1,
    number: 3,
    title: 'The Night Watch',
    interlude: true,
    streakNeeded: 7,
    opening: [
      {
        speaker: 'narrator',
        text: 'A week of good days, and the army is in fine spirits. You can’t sleep, so you walk the camp under a sky full of stars.',
        scene: 'camp-night',
        cast: ['hero'],
      },
      { speaker: 'narrator', text: 'At the edge of the firelight, a broad figure with a pipe is slipping away into the dark.' },
      { speaker: 'hero', text: 'Holt? Where are you off to at this hour?', pose: 'think', mood: 'surprised' },
      {
        speaker: 'holt',
        text: 'Checking the sentries, Captain. Thirty-two of them, and someone has to.',
        mood: 'neutral',
        cast: ['hero', 'holt'],
        pose: 'talk',
      },
      { speaker: 'narrator', text: 'He goes. You notice he is walking away from the sentry lines, not toward them.', cast: ['hero'] },
      {
        speaker: 'brannoc',
        text: 'Your sergeant goes for a lot of walks, Captain. Just saying. A man who collects debts learns to notice things.',
        mood: 'stern',
        when: { who: 'brannoc', standing: ['ally'] },
        cast: ['hero', 'brannoc'],
        pose: 'shrug',
      },
      {
        speaker: 'morwen',
        text: 'Can’t sleep either, conqueror? Come here. I want to show you something.',
        mood: 'happy',
        when: { who: 'morwen', standing: ['ally'] },
        cast: ['hero', 'morwen'],
        pose: 'talk',
      },
      {
        speaker: 'narrator',
        text: 'She uncorks a jar. A single moth climbs to the rim, hesitates, and flutters off toward the faint glow of town on the horizon.',
        scene: 'moth-hill',
        when: { who: 'morwen', standing: ['ally'] },
      },
      {
        speaker: 'morwen',
        text: 'Every night, the same way. Whoever he is, he lives among people. Somewhere warm and bright.',
        when: { who: 'morwen', standing: ['ally'] },
        pose: 'point',
      },
      {
        speaker: 'morwen',
        text: '…You’re still here. Most people get bored of moths.',
        mood: 'surprised',
        when: { who: 'morwen', standing: ['ally'] },
        pose: 'shrug',
      },
      { speaker: 'narrator', text: 'Far off, past the sentries, a single light bobs in the dark for a moment, then goes out.' },
    ],
    choice: {
      prompt: 'What do you do?',
      options: [
        {
          id: 'follow',
          label: 'Follow Holt into the dark',
          effects: {},
          outcome: 'You followed Holt into the dark, but lost him among the trees.',
          develops: [{ who: 'holt', bond: -1 }],
          replies: [
            {
              speaker: 'narrator',
              text: 'You follow at a distance, but he knows the dark better than you do. Somewhere among the trees, you lose him.',
              cast: ['hero'],
            },
            { speaker: 'narrator', text: 'When you get back, he is already by the fire, as if he had never left.', scene: 'camp-night' },
            { speaker: 'holt', text: 'Sentries all present, Captain. Thirty-two.', cast: ['hero', 'holt'], pose: 'talk', mood: 'neutral' },
          ],
        },
        {
          id: 'trust-holt',
          label: 'Let him go. He has earned your trust',
          effects: { trust: 1 },
          outcome: 'You let Holt go about his business. He had earned your trust, you thought.',
          develops: [{ who: 'holt', bond: 1 }],
          replies: [
            { speaker: 'hero', text: 'He’s earned that much.', cast: ['hero'], pose: 'stand' },
            { speaker: 'narrator', text: 'Much later you hear him come back to camp. By the sound of it, he doesn’t sleep either.' },
          ],
        },
        {
          id: 'stay',
          label: 'Stay by the fire with Morwen',
          when: { who: 'morwen', standing: ['ally'] },
          effects: {},
          outcome: 'You stayed up by the fire with Morwen, watching her moths fly toward town.',
          develops: [{ who: 'morwen', bond: 1, romance: 2 }],
          replies: [
            { speaker: 'hero', text: 'Show me another one.', cast: ['hero', 'morwen'], pose: 'talk', mood: 'happy' },
            { speaker: 'morwen', text: '…Fine. But if you tell anyone I enjoyed this, I’ll deny it.', pose: 'shrug', mood: 'blush' },
            {
              speaker: 'narrator',
              text: 'You watch moths together until the sky turns grey. Somewhere in the night Holt comes back to camp. Neither of you notices.',
            },
          ],
        },
      ],
    },
    closing: [{ speaker: 'narrator', text: 'At dawn, the army breaks camp and rides for the Red Steppe.', scene: 'camp-night', cast: [] }],
    summary:
      'After a week of good days you couldn’t sleep, and saw Holt slip away from camp “to check the sentries”, walking away from the sentry lines, not toward them.',
    develops: [{ who: 'holt', learn: 'holt-walks' }],
  },
  {
    id: 'red-steppe',
    act: 1,
    number: 4,
    title: 'The Red Steppe',
    unlockedBy: 'gorrak',
    opening: [
      {
        speaker: 'narrator',
        text: 'The Red Steppe runs to every horizon, grass the colour of rust under a bleeding sky. Gorrak’s war camp is broken, his banners trampled.',
        scene: 'steppe-camp',
        cast: [],
      },
      {
        speaker: 'narrator',
        text: 'Your riders pick their way through the camp: cold cookfires, abandoned saddles, a hundred tethered horses stamping in the wind.',
        cast: ['hero', 'holt'],
      },
      { speaker: 'hero', text: 'Where are all his riders?', pose: 'think', mood: 'surprised' },
      {
        speaker: 'holt',
        text: 'Ran when their pay stopped coming, most of them. Gold buys a horde fast, Captain, and loses it faster.',
        pose: 'shrug',
      },
      {
        speaker: 'holt',
        text: 'Nine hundred riders, and not one granary between them. They meant to eat their way across the kingdom.',
        pose: 'point',
      },
      {
        speaker: 'narrator',
        text: 'Gorrak sits on an overturned war drum: huge, bloodied, and laughing.',
        cast: ['hero', 'gorrak', 'holt'],
      },
      {
        speaker: 'gorrak',
        text: 'Ha! Gorrak is beaten! Nobody has beaten Gorrak since Gorrak was a boy. Gorrak is almost glad to meet you.',
        mood: 'happy',
        pose: 'shrug',
      },
      { speaker: 'hero', text: 'Your riders were well paid, for a horde with no granaries.', pose: 'think' },
      { speaker: 'gorrak', text: 'Paid in gold! Good gold. Fresh from the mint, still bright.', pose: 'cheer', mood: 'laughing' },
      {
        speaker: 'narrator',
        text: 'He flicks you a coin. It is heavy and bright, as if struck yesterday. Pressed into its face is a tiny moth.',
      },
      {
        speaker: 'holt',
        text: 'That’s not right, Captain. No kingdom has minted gold in twenty years. Not since the old king fell.',
        mood: 'surprised',
        pose: 'think',
      },
      {
        speaker: 'gorrak',
        text: 'A soft-voiced trader brought chests of it. He said: ride west, take what you like, there is plenty more where this came from.',
        mood: 'neutral',
        pose: 'talk',
      },
      {
        speaker: 'brannoc',
        text: 'Same as my lot. Swords for the deserters, gold for the horse lords. He’s buying everyone.',
        mood: 'stern',
        when: { who: 'brannoc', standing: ['ally'] },
        cast: ['hero', 'brannoc', 'gorrak', 'holt'],
        pose: 'shrug',
      },
      {
        speaker: 'morwen',
        text: 'And oil for me. One man, every side. He isn’t starting wars. He’s farming them.',
        mood: 'stern',
        when: { who: 'morwen', standing: ['ally'] },
        cast: ['hero', 'morwen', 'gorrak', 'holt'],
        pose: 'point',
      },
      {
        speaker: 'hero',
        text: 'Swords for the deserters. Letters and steel for Mordrake. Oil for the fen. Gold for you. The Moth has armed every side.',
        mood: 'stern',
        cast: ['hero', 'gorrak', 'holt'],
        pose: 'fist',
      },
      { speaker: 'gorrak', text: 'Then Gorrak was a fool’s dog, and the fool was not Gorrak.', pose: 'arms-crossed' },
      { speaker: 'gorrak', text: 'So. What will you do with Gorrak, little conqueror?', pose: 'stand', mood: 'smirk' },
    ],
    choice: {
      prompt: 'What do you do with Gorrak and his horde?',
      options: [
        {
          id: 'duel',
          label: 'Face him in an honour duel',
          effects: { mercy: 1 },
          ally: 'gorrak',
          outcome: 'You beat Gorrak in an honour duel, and his riders swore to ride for you.',
          develops: [
            { who: 'gorrak', standing: 'ally', bond: 2 },
            { who: 'holt', bond: 1 },
          ],
          replies: [
            { speaker: 'hero', text: 'Get up, then. Your strongest against mine, and I’m the strongest I’ve got.', pose: 'fist', mood: 'stern' },
            { speaker: 'gorrak', text: 'Ha! Gorrak likes you. Gorrak will go easy on you. Gorrak lies, of course.', pose: 'talk', mood: 'laughing' },
            {
              speaker: 'narrator',
              text: 'A ring of riders gathers, drumming their saddles. Gorrak swings first, and the great axe hums past your ear.',
              scene: 'war-circle',
            },
            { speaker: 'holt', text: 'Low, Captain! He leans when he swings!', pose: 'point', mood: 'surprised' },
            { speaker: 'narrator', text: 'It is short, loud, and brutal. When it’s over, Gorrak lies on his back in the grass, laughing at the sky.' },
            { speaker: 'gorrak', text: 'Ha! Gorrak’s horde rides for you now. Point Gorrak at this Moth.', pose: 'kneel', mood: 'laughing' },
            { speaker: 'holt', text: 'Nine hundred riders and their appetites. I’ll need a bigger ledger, Captain.', pose: 'talk', mood: 'happy' },
          ],
        },
        {
          id: 'hire',
          label: 'Pay his horde to ride for you',
          effects: { trust: -1 },
          outcome: 'You paid Gorrak’s horde to ride for you, just as the Moth once did.',
          develops: [
            { who: 'gorrak', standing: 'ally', learn: 'gorrak-wisdom' },
            { who: 'holt', bond: -1 },
          ],
          replies: [
            { speaker: 'hero', text: 'Same gold, better master. Ride for me.', pose: 'point' },
            {
              speaker: 'gorrak',
              text: 'Gold is gold. But a man who fights for coin fights for nothing. Gorrak learned that today.',
              mood: 'sad',
              pose: 'shrug',
            },
            { speaker: 'holt', text: 'Gold buys riders, Captain. It doesn’t buy loyalty. Ask the Moth.', pose: 'arms-crossed' },
          ],
        },
        {
          id: 'disband',
          label: 'Break the horde and send it home',
          effects: { mercy: 1 },
          outcome: 'You broke Gorrak’s horde and sent his riders home across the steppe.',
          develops: [{ who: 'gorrak', standing: 'free', bond: -1 }],
          replies: [
            { speaker: 'hero', text: 'No more riding west. Take your riders home, every one of them.', pose: 'point', mood: 'stern' },
            {
              speaker: 'gorrak',
              text: 'Home. Gorrak has not been home in eleven winters. …Perhaps it is time.',
              mood: 'sad',
              pose: 'arms-crossed',
            },
            { speaker: 'holt', text: 'Fewer mouths. I approve, Captain.', pose: 'talk', mood: 'happy' },
          ],
        },
      ],
    },
    closing: [
      {
        speaker: 'narrator',
        text: 'That night your army camps on the steppe. For the first time since the Old Watch Fort, there are no more lords left to fight.',
        scene: 'camp-night',
        cast: ['hero'],
      },
      {
        speaker: 'morwen',
        text: 'Four lords. One moth. We’re close now, {hero}. I can feel it, like heat before a fire.',
        mood: 'stern',
        when: { who: 'morwen', standing: ['ally'] },
        cast: ['hero', 'morwen'],
        pose: 'talk',
      },
      {
        speaker: 'gorrak',
        text: 'Gorrak has never slept so well after losing. Wake Gorrak when there is someone to hit.',
        mood: 'happy',
        when: { who: 'gorrak', standing: ['ally'] },
        cast: ['hero', 'gorrak'],
        pose: 'arms-crossed',
      },
      {
        speaker: 'narrator',
        text: 'Holt sits apart from everyone, by a small fire of his own, his carved bird in his hands, lips moving.',
        cast: ['holt'],
        poses: { holt: 'think' },
      },
      { speaker: 'holt', text: 'Two hundred and forty.', mood: 'neutral' },
      { speaker: 'narrator', text: 'You return to the market a conqueror four times over, and the whole square turns to look.', scene: 'market', cast: [] },
      {
        speaker: 'wick',
        text: 'Four victories! The fort, the keep, the fen, the steppe. My very best customer! I’ve kept the finest things back, just for you.',
      },
      {
        speaker: 'narrator',
        text: 'Four lords fell, and every one of them was armed by the same hand. Somewhere out there, the Moth is still paying.',
      },
    ],
    summary:
      'You broke Gorrak’s horde on the Red Steppe. His riders were paid in fresh gold stamped with a moth, though no kingdom has minted gold in twenty years. Swords, letters, oil, and gold: the Moth has armed every side.',
    mothClues: [
      'Paid Gorrak’s horde in fresh gold stamped with a moth, though no kingdom has minted gold since the old king fell, twenty years ago.',
      'Arms every side at once: swords for the deserters, letters and steel for Mordrake, oil for the Witch, gold for Gorrak.',
      'Speaks softly, according to Gorrak, and always promises there is plenty more.',
    ],
    develops: [
      { who: 'gorrak', standing: 'prisoner', stage: 1, learn: 'gorrak-boasts' },
      { who: 'gorrak', learn: 'gorrak-gold' },
      { who: 'holt', stage: 3, learn: 'holt-twenty' },
    ],
  },
  {
    id: 'salt-road',
    act: 2,
    number: 5,
    title: 'The Salt Road',
    unlockedBy: 'salt-road',
    opening: [
      {
        speaker: 'narrator',
        text: 'The Salt Road runs white and straight across the salt lake, into the setting sun. The old toll fort is yours now, and the Company’s banner lies in the dust.',
        scene: 'salt-road',
        cast: [],
      },
      {
        speaker: 'holt',
        text: 'Ninety-four prisoners, Captain. I counted twice. And not one of them looks surprised to see us.',
        cast: ['hero', 'holt'],
        pose: 'point',
      },
      {
        speaker: 'narrator',
        text: 'Your healer, Tamsin, is already at work on the wounded, sleeves rolled up, a needle between her teeth.',
        cast: ['hero', 'tamsin'],
      },
      { speaker: 'tamsin', text: 'Hold still. Honestly. You charge a fort and then flinch at a needle?', pose: 'point', mood: 'smirk' },
      { speaker: 'hero', text: 'It’s a very big needle.', pose: 'shrug', mood: 'blush' },
      { speaker: 'tamsin', text: 'It’s a very big cut. Next time, duck.', pose: 'arms-crossed', mood: 'happy' },
      { speaker: 'hero', text: 'Every ambush on this road landed on the right day. How did they keep finding our patrols?', cast: ['hero', 'holt'], pose: 'think' },
      { speaker: 'narrator', text: 'In the Company’s strongbox: pay chests stamped with a moth, and one folded page.' },
      { speaker: 'hero', text: '“Thirty-two sentries. Changed at moonrise. North side weakest.”', pose: 'think', mood: 'surprised' },
      { speaker: 'holt', text: 'Same hand as the Baron’s letters, Captain. Neat. Practised. Somebody writes a great many letters.', pose: 'think' },
      { speaker: 'hero', text: 'Thirty-two. That’s our number.', mood: 'stern' },
      { speaker: 'holt', text: 'Aye. I ought to know. I’m the one who counts them.', pose: 'shrug', mood: 'neutral' },
      { speaker: 'narrator', text: 'He looks at the page a moment longer than he needs to, then hands it back.' },
      { speaker: 'hero', text: 'This pay still smells of the furnace.', pose: 'think' },
      { speaker: 'holt', text: 'Then the furnace is close, Captain. A mint needs fire, water, and men who don’t talk. Find those, and you’ve found the Moth’s purse.', pose: 'point', mood: 'neutral' },
      {
        speaker: 'morwen',
        text: 'I did tell you, conqueror. One of yours lies to you. Every single day.',
        when: { who: 'morwen', standing: ['ally'] },
        cast: ['hero', 'holt', 'morwen'],
        pose: 'talk',
        mood: 'stern',
      },
      {
        speaker: 'holt',
        text: 'And I told you to mind your tongue, witch.',
        when: { who: 'morwen', standing: ['ally'] },
        pose: 'arms-crossed',
      },

      {
        speaker: 'narrator',
        text: 'Brannoc has been quiet all day. He sits on a pay chest, turning his old coin over and over, a fresh moth-stamped one in his other hand.',
        when: { who: 'brannoc', standing: ['ally'] },
        cast: ['hero', 'brannoc', 'holt'],
      },
      { speaker: 'brannoc', text: 'Captain. You’ve heard me talk about this coin. Last wage the old king ever paid me.', when: { who: 'brannoc', standing: ['ally'] }, mood: 'sad' },
      { speaker: 'brannoc', text: 'Twenty years I’ve flipped it. Never once held it next to the Moth’s gold in good light.', when: { who: 'brannoc', standing: ['ally'] } },
      { speaker: 'narrator', text: 'Worn nearly smooth, right under the old king’s ear: a tiny moth.', when: { who: 'brannoc', standing: ['ally'] } },
      { speaker: 'holt', text: 'That’s not right. That coin came from the king’s own mint. I stood guard on it.', when: { who: 'brannoc', standing: ['ally'] }, pose: 'point', mood: 'surprised' },
      { speaker: 'hero', text: 'Then the Moth was paying the old king too.', when: { who: 'brannoc', standing: ['ally'] }, pose: 'think' },
      { speaker: 'brannoc', text: 'I told you that kind wants paying eventually. Never thought to ask who he’d been paying first.', when: { who: 'brannoc', standing: ['ally'] }, pose: 'shrug', mood: 'sad' },
      { speaker: 'narrator', text: 'Holt says nothing. His hand has gone to the little bird at his belt.', when: { who: 'brannoc', standing: ['ally'] } },

      {
        speaker: 'narrator',
        text: 'The prisoners shuffle aside. Their captain is a gaunt man with one ear, turning a battered coin in his bound fingers.',
        when: { who: 'brannoc', standing: ['free'] },
        cast: ['hero', 'brannoc', 'holt'],
        poses: { brannoc: 'bound' },
      },
      { speaker: 'brannoc', text: '“Unarmed, on roads like these.” You remember saying that, {hero}? I do. Turns out a road gives you a sword, if you stand on it long enough.', when: { who: 'brannoc', standing: ['free'] }, mood: 'happy' },
      { speaker: 'hero', text: 'You said you wouldn’t forget your debt.', when: { who: 'brannoc', standing: ['free'] }, pose: 'point', mood: 'stern' },
      { speaker: 'brannoc', text: 'And I haven’t. The Moth’s people asked me where to hit you. I told them your north side was weakest. It’s your strongest. I checked.', when: { who: 'brannoc', standing: ['free'] }, mood: 'happy' },
      { speaker: 'brannoc', text: 'That’s the debt, paid in full. Somebody else gave them the rest of that page.', when: { who: 'brannoc', standing: ['free'] }, mood: 'neutral' },
      { speaker: 'holt', text: 'A bandit’s word, Captain. I’ve counted what those are worth.', when: { who: 'brannoc', standing: ['free'] }, pose: 'arms-crossed' },
      { speaker: 'brannoc', text: 'So, {hero}. Second time you’ve had me in ropes. I’d flip you for it, but this time I think you might take the bet.', when: { who: 'brannoc', standing: ['free'] }, mood: 'happy' },

      {
        speaker: 'narrator',
        text: 'Twenty prisoners stand apart from the rest, in the old king’s faded colours. Each has a length of rope knotted around his sword arm.',
        when: { who: 'brannoc', standing: ['dead'] },
      },
      { speaker: 'narrator', text: '“He said to remember him when the Moth came to collect,” their sergeant says. “Has he come for you yet?”', when: { who: 'brannoc', standing: ['dead'] } },
      { speaker: 'hero', text: 'Brannoc’s men. Where did you get all this steel?', when: { who: 'brannoc', standing: ['dead'] }, pose: 'think', mood: 'stern' },
      { speaker: 'narrator', text: '“Same place as before. A soft-voiced trader. He bought the Captain’s coin from your hangman, too. Paid in fresh gold.”', when: { who: 'brannoc', standing: ['dead'] } },
      { speaker: 'holt', text: 'A hard call, I said, Captain. It’s still hard. A coin’s a strange thing to buy off a dead man.', when: { who: 'brannoc', standing: ['dead'] }, pose: 'think', mood: 'sad' },
    ],
    choice: {
      prompt: 'What do you do?',
      options: [
        {
          id: 'tell-army',
          label: 'Tell the army what the coin means',
          effects: { trust: 1 },
          when: { who: 'brannoc', standing: ['ally'] },
          outcome: 'You told the army the old king’s gold bore the Moth’s mark.',
          develops: [
            { who: 'brannoc', bond: 1, learn: 'brannoc-mark' },
            { who: 'holt', bond: -1 },
          ],
          replies: [
            { speaker: 'hero', text: 'They fought for that king’s memory. They should know who was paying him.', cast: ['hero', 'brannoc', 'holt'], pose: 'talk' },
            { speaker: 'brannoc', text: 'Won’t make you popular. Never stopped you yet.', pose: 'shrug', mood: 'smirk' },
            { speaker: 'holt', text: 'Forty years, Captain. Forty years, and you’ll say that to their faces. …As you say.', pose: 'arms-crossed', mood: 'sad' },
          ],
        },
        {
          id: 'keep-quiet',
          label: 'Keep it between the three of you',
          effects: {},
          when: { who: 'brannoc', standing: ['ally'] },
          outcome: 'You kept the mark on the old king’s coin a secret.',
          develops: [
            { who: 'brannoc', learn: 'brannoc-mark' },
            { who: 'holt', bond: 1 },
          ],
          replies: [
            { speaker: 'hero', text: 'Not a word. An army can only lose one king at a time.', cast: ['hero', 'brannoc', 'holt'], pose: 'stand' },
            { speaker: 'holt', text: 'Thank you, Captain. Truly.', pose: 'salute', mood: 'sad' },
            { speaker: 'brannoc', text: 'Three people can keep a secret. I knew a man who said that. He’s dead, but he did say it.', pose: 'shrug', mood: 'smirk' },
          ],
        },
        {
          id: 'enlist-late',
          label: 'Offer him a place in your army',
          effects: { mercy: 1 },
          ally: 'brannoc',
          when: { who: 'brannoc', standing: ['free'] },
          outcome: 'You took Brannoc into your army, the second time you held his life.',
          develops: [
            { who: 'brannoc', standing: 'ally', bond: 2, learn: 'brannoc-debt-paid' },
            { who: 'holt', bond: -1 },
          ],
          replies: [
            { speaker: 'hero', text: 'The debt’s paid. So here’s a new one. March with me.', cast: ['hero', 'brannoc', 'holt'], pose: 'talk' },
            { speaker: 'brannoc', text: 'Well. That’s the first time anyone’s offered me a second chance twice.', pose: 'offer', poses: { brannoc: 'stand' }, moods: { brannoc: 'happy' } },
            { speaker: 'holt', text: 'Ninety-five mouths, then. Wonderful. I’ll keep my good eye on him, Captain. Same one as last time.', pose: 'arms-crossed' },
          ],
        },
        {
          id: 'let-go',
          label: 'Let him walk. The debt is paid',
          effects: {},
          when: { who: 'brannoc', standing: ['free'] },
          outcome: 'You let Brannoc walk free again, his debt paid.',
          develops: [{ who: 'brannoc', bond: 1, learn: 'brannoc-debt-paid' }],
          replies: [
            { speaker: 'hero', text: 'Paid in full, you said. Then we’re even. Get off my road.', cast: ['hero', 'brannoc', 'holt'], pose: 'point' },
            { speaker: 'brannoc', text: 'Even. There’s a word I’ve never had much use for. Mind that page, {hero}. It wasn’t me.', pose: 'shrug', poses: { brannoc: 'stand' }, mood: 'neutral' },
          ],
        },
        {
          id: 'law',
          label: 'Hand him over to the law at last',
          effects: { mercy: -1 },
          when: { who: 'brannoc', standing: ['free'] },
          outcome: 'You handed Brannoc over to the law.',
          develops: [
            { who: 'brannoc', standing: 'dead', learn: 'brannoc-debt-paid' },
            { who: 'holt', bond: 1 },
          ],
          replies: [
            { speaker: 'hero', text: 'I warned you I wouldn’t be this kind twice.', cast: ['hero', 'brannoc', 'holt'], pose: 'arms-crossed', mood: 'stern' },
            { speaker: 'brannoc', text: 'So you did. Keep the coin, {hero}. Heads you were right. Tails you’ll find out.', pose: 'fist', mood: 'smirk' },
          ],
        },
        {
          id: 'free-twenty',
          label: 'Free the twenty. Enough rope',
          effects: { mercy: 1 },
          when: { who: 'brannoc', standing: ['dead'] },
          outcome: 'You freed the twenty men who once followed Brannoc.',
          develops: [{ who: 'brannoc', learn: 'brannoc-coin-sold' }],
          replies: [
            { speaker: 'hero', text: 'Cut those ropes. Go home, all of you. There’s been enough hanging.', cast: ['hero', 'holt'], pose: 'talk', mood: 'sad' },
            { speaker: 'holt', text: 'They won’t thank you, Captain. But I’ll write it down.', pose: 'shrug', mood: 'neutral' },
          ],
        },
        {
          id: 'chain-twenty',
          label: 'Keep them in chains',
          effects: { mercy: -1 },
          when: { who: 'brannoc', standing: ['dead'] },
          outcome: 'You kept Brannoc’s twenty men in chains.',
          develops: [
            { who: 'brannoc', learn: 'brannoc-coin-sold' },
            { who: 'holt', bond: 1 },
          ],
          replies: [
            { speaker: 'hero', text: 'They chose this road twice. Chain them.', cast: ['hero', 'holt'], pose: 'arms-crossed', mood: 'stern' },
            { speaker: 'holt', text: 'Twenty more to feed. The law’s the law, Captain.', pose: 'talk' },
          ],
        },
      ],
    },
    closing: [
      {
        speaker: 'narrator',
        text: 'On the road back, a boy of about nine runs beside your column selling twists of salt. Holt stops walking, and stares after him until he’s out of sight.',
        cast: ['hero', 'holt'],
      },
      { speaker: 'hero', text: 'Someone you know?', pose: 'think' },
      { speaker: 'holt', text: 'No, Captain. Nobody. Nine, I’d say. About nine.', pose: 'stand', mood: 'scared' },
      { speaker: 'narrator', text: 'That night you double the guard on the north side, and change the watch at dusk instead of moonrise. Nobody but your officers is told.', cast: [] },
      {
        speaker: 'narrator',
        text: 'You find Holt at your own gate after dark, an oil can in his hand, working each hinge in turn.',
        cast: ['hero', 'holt'],
        poses: { holt: 'think' },
      },
      { speaker: 'holt', text: 'A squealing gate wakes the whole camp, Captain. A good one opens quiet.', pose: 'shrug', mood: 'neutral' },
      { speaker: 'narrator', text: 'He goes back to his hinges, lips moving.', cast: ['holt'] },
      { speaker: 'holt', text: 'Two hundred and fifty-nine.', mood: 'neutral' },
      {
        speaker: 'narrator',
        text: 'Morwen’s moths won’t settle tonight. Every one of them presses against the same side of the jar.',
        when: { who: 'morwen', standing: ['ally'] },
        cast: ['hero', 'morwen'],
      },
      {
        speaker: 'morwen',
        text: 'They’ve never been this eager. Whatever they’re flying toward, it’s close, and I don’t think it’s afraid of us.',
        when: { who: 'morwen', standing: ['ally'] },
        pose: 'think',
        mood: 'stern',
      },
      {
        speaker: 'narrator',
        text: 'A rider comes in from the Grey Keep with a note in the Baron’s stiff hand. “A moth has come. I shall bring it to you myself.”',
        when: { who: 'mordrake', standing: ['ally'] },
        cast: [],
      },
      {
        speaker: 'narrator',
        text: 'Your scouts mention an old man on a good horse, asking the way to your camp. Very polite, they say. He had a crown’s worth of grievances and no crown.',
        when: { who: 'mordrake', standing: ['free'] },
        cast: [],
      },
      {
        speaker: 'narrator',
        text: 'You read the page once more, closely, as the Baron told you to before he died. At the very bottom, small and neat: “{hero}.”',
        when: { who: 'mordrake', standing: ['dead'] },
        cast: [],
      },
      { speaker: 'narrator', text: 'Salt wagons roll into the market again, and the square smells of the road.', scene: 'market', cast: [] },
      { speaker: 'wick', text: 'The Salt Road open again, my friend! You can’t imagine the relief. I’d almost forgotten what it is to be paid on time.' },
    ],
    summary:
      'You took the toll fort on the Salt Road. In the Company’s strongbox: moth-stamped pay, and a page in the Baron’s letter-writer’s hand listing your own sentries, thirty-two of them. Someone is counting for the Moth.',
    mothClues: [
      'Paid the Salt Road Company to hunt your patrols, and knew exactly where they would be.',
      'Has a list of your own sentries, written in the same neat hand as Mordrake’s letters.',
      'Someone close enough to count your sentries is telling the Moth the number.',
    ],
    develops: [
      { who: 'holt', stage: 4 },
      { who: 'tamsin', standing: 'ally', learn: 'tamsin-healer' },
    ],
  },
  {
    id: 'black-mint',
    act: 2,
    number: 6,
    title: 'The Secret Mint',
    unlockedBy: 'black-mint',
    opening: [
      {
        speaker: 'narrator',
        text: 'The Black Mint sits inside the mountain itself, ringed by a river of fire. Its gate is open now, and the heat comes out to meet you.',
        scene: 'volcano-fortress',
        cast: [],
      },
      {
        speaker: 'narrator',
        text: 'Inside: furnaces fed by the mountain, a hot spring piped in to cool the molds, and forty minters in chains, who have not said a word since you arrived.',
      },
      { speaker: 'holt', text: 'Fire. Water. And men who don’t talk. I said that as a joke, Captain.', cast: ['hero', 'holt'], pose: 'point', mood: 'sad' },
      { speaker: 'hero', text: 'Why won’t they speak?', pose: 'think' },
      { speaker: 'narrator', text: 'The oldest minter holds up his hands. Every finger is burned smooth. He shakes his head, and looks at the floor.' },
      { speaker: 'holt', text: 'Afraid, Captain. Not of us.', pose: 'shrug', mood: 'stern' },
      { speaker: 'tamsin', text: 'Burned smooth. Every finger. My mother would have wept.', cast: ['hero', 'tamsin', 'holt'], pose: 'despair', mood: 'sad' },
      { speaker: 'tamsin', text: 'She never once lost her temper, or a patient. I lose my temper all the time. So somebody hand me the salve, before I start.', pose: 'offer', mood: 'angry' },
      { speaker: 'narrator', cast: ['hero', 'holt'], text: 'On a long stone shelf lie the coin dies. Most are carved with a moth. Some, older and worn, carry the face of the old king.' },
      { speaker: 'hero', text: 'The king’s own coins. Struck here, in the Moth’s mint.', pose: 'recoil', mood: 'surprised' },
      { speaker: 'holt', text: 'Twenty years ago, and more. He paid the king, Captain, and then he let him fall.', pose: 'think', mood: 'sad' },

      {
        speaker: 'brannoc',
        text: 'Here. Put my coin to that die.',
        when: { who: 'brannoc', standing: ['ally'] },
        cast: ['hero', 'brannoc', 'holt'],
        pose: 'point',
      },
      { speaker: 'narrator', text: 'It fits exactly, down to the tiny moth under the king’s ear.', when: { who: 'brannoc', standing: ['ally'] } },
      { speaker: 'brannoc', text: 'Twenty years I carried the Moth’s wage and called it the king’s. Funny old world.', when: { who: 'brannoc', standing: ['ally'] }, pose: 'shrug', mood: 'sad' },

      {
        speaker: 'narrator',
        text: 'In the counting room you find the Moth’s ledger, kept in the same neat hand as every letter you have seen. Wages, ore, oil, gold, and near the bottom, a line that makes no sense.',
        cast: ['hero', 'holt'],
      },
      { speaker: 'hero', text: '“The Counter. Paid as agreed. Ward kept well.” Who is the Counter?', pose: 'think' },
      { speaker: 'holt', text: 'Some clerk’s shorthand, Captain. Ledgers are full of it. Here, I’ll keep it with the others.', pose: 'talk', mood: 'neutral' },
      { speaker: 'narrator', text: 'He folds the page into his coat before you can look again.' },

      {
        speaker: 'narrator',
        text: 'Hooves on the stone causeway. Baron Mordrake rides in under your banner, furs scorched by the heat, a letter in his gloved hand.',
        when: { who: 'mordrake', standing: ['ally'] },
        cast: ['hero', 'mordrake', 'holt'],
      },
      { speaker: 'mordrake', text: 'I said I would bring the next one myself. It came last night. The seal, as ever, is a moth.', when: { who: 'mordrake', standing: ['ally'] }, pose: 'hand-on-heart', mood: 'stern' },
      {
        speaker: 'narrator',
        text: 'An old man on a good horse waits at the end of the causeway. Baron Mordrake, thinner, dustier, and no less proud.',
        when: { who: 'mordrake', standing: ['free'] },
        cast: ['hero', 'mordrake', 'holt'],
      },
      { speaker: 'mordrake', text: 'Exile is a long road, conqueror, and I have had time to read my post. This found me at an inn. I thought it ought to find you.', when: { who: 'mordrake', standing: ['free'] }, pose: 'talk', mood: 'stern' },
      {
        speaker: 'narrator',
        text: 'Under the ledger lies one last letter, never sent. It is addressed to Baron Mordrake, a man the Moth did not yet know was dead.',
        when: { who: 'mordrake', standing: ['dead'] },
      },
      { speaker: 'hero', text: '“Do not trouble yourself over the Captain, my lord. Their gate is already mine.”', pose: 'think', mood: 'scared' },
      { speaker: 'mordrake', text: 'Your gate, conqueror. Not mine. Whoever writes these is already inside your walls.', when: { who: 'mordrake', standing: ['ally', 'free'] }, pose: 'point', mood: 'stern' },
      { speaker: 'holt', text: 'Our gate is sound, Captain. I see to it myself, every night.', pose: 'arms-crossed', mood: 'neutral' },

      {
        speaker: 'narrator',
        text: 'Morwen opens a jar by the furnace. Her moths circle the fire once, twice, and then, all together, fly out of the mountain toward the distant lights of town.',
        when: { who: 'morwen', standing: ['ally'] },
        cast: ['hero', 'morwen', 'holt'],
      },
      { speaker: 'morwen', text: 'Not here. This is only his purse. He doesn’t live where the money is made. He lives where it’s spent.', when: { who: 'morwen', standing: ['ally'] }, pose: 'think', mood: 'stern' },

      { speaker: 'narrator', text: 'The forty minters watch you, waiting to learn what kind of conqueror you are.', cast: ['hero', 'holt'] },
    ],
    choice: {
      prompt: 'What do you do with the Moth’s mint?',
      options: [
        {
          id: 'free-minters',
          label: 'Free the minters, and pour the dies into the fire',
          effects: { mercy: 1 },
          outcome: 'You freed the minters and melted the Moth’s dies in the mountain’s fire.',
          develops: [{ who: 'holt', bond: -1 }],
          replies: [
            { speaker: 'hero', text: 'Strike off their chains. And every one of those dies goes into the fire.', cast: ['hero', 'holt'], pose: 'point', mood: 'stern' },
            { speaker: 'narrator', text: 'The oldest minter catches your sleeve as he leaves. When he speaks, his voice is rusty from disuse.' },
            { speaker: 'narrator', text: '“He comes himself, sometimes. Always at night. Always carrying a light.”' },
            { speaker: 'holt', text: 'Every one of them will talk now, Captain. To anyone who asks.', pose: 'shrug', mood: 'sad' },
          ],
        },
        {
          id: 'seize-mint',
          label: 'Keep the mint and its minters working, for your war chest',
          effects: { mercy: -1 },
          outcome: 'You kept the Moth’s mint running, and its minters in chains, to pay for your own war.',
          develops: [{ who: 'holt', bond: 1 }],
          replies: [
            { speaker: 'hero', text: 'He armed every side with this gold. Now it arms mine.', cast: ['hero', 'holt'], pose: 'fist', mood: 'stern' },
            { speaker: 'holt', text: 'Gold fights gold, Captain. The old king would have done the same.', pose: 'talk', mood: 'neutral' },
            {
              speaker: 'morwen',
              text: 'That’s how it starts, conqueror. Everyone thinks they can hold his purse without it holding them.',
              when: { who: 'morwen', standing: ['ally'] },
              cast: ['hero', 'holt', 'morwen'],
              pose: 'arms-crossed',
              mood: 'sad',
            },
          ],
        },
        {
          id: 'chain-minters',
          label: 'Hand the minters to the law, and keep the dies as proof',
          effects: { trust: 1 },
          outcome: 'You handed the minters to the law and kept the Moth’s dies as proof.',
          develops: [{ who: 'holt', bond: 1 }],
          replies: [
            { speaker: 'hero', text: 'They made the coin that bought every war we’ve fought. The law can weigh that. The dies come with us.', cast: ['hero', 'holt'], pose: 'arms-crossed' },
            { speaker: 'holt', text: 'Proof is good, Captain. Proof is something you can count.', pose: 'talk', mood: 'neutral' },
          ],
        },
      ],
    },
    closing: [
      {
        speaker: 'narrator',
        text: 'That night the mountain rumbles in its sleep. Holt sits at the edge of the fire river, the folded ledger page in one hand, his little bird in the other.',
        scene: 'volcano-fortress',
        cast: ['holt'],
        poses: { holt: 'think' },
        moods: { holt: 'sad' },
      },
      { speaker: 'holt', text: 'Two hundred and seventy-one.' },
      { speaker: 'narrator', text: 'Back in town, the market is quieter than you remember.', scene: 'market', cast: [] },
      { speaker: 'wick', text: 'My friend! Have you heard? Gold is suddenly scarce, they say, and prices are climbing all over town. Strange times. Still, for you, the old prices.' },
    ],
    summary:
      'You took the Black Mint, the Moth’s forge inside a volcano. The old king’s own coins were struck there, twenty years ago and more. The Moth’s ledger mentions someone called “the Counter,” and a letter warns that your own gate is “already mine.”',
    mothClues: [
      'Ran a hidden mint inside a volcano, and struck the old king’s coins there too.',
      'Paid the old king, then let him fall.',
      'Wrote that your own gate is “already mine.”',
    ],
    develops: [
      { who: 'holt', stage: 5, learn: 'holt-shorthand' },
      { who: 'brannoc', learn: 'brannoc-coin-struck' },
      { who: 'mordrake', learn: 'mordrake-gate-letter' },
      { who: 'tamsin', learn: 'tamsin-mother' },
    ],
  },
  {
    id: 'moths-at-dusk',
    act: 2,
    number: 4,
    title: 'Moths at Dusk',
    interlude: true,
    streakNeeded: 14,
    opening: [
      {
        speaker: 'narrator',
        text: 'Two days from the mountain, the road runs along an old elven wood: silver trees, a white bridge, and lanterns that nobody remembers lighting. Your army makes camp beneath them.',
        scene: 'elven-forest',
        cast: [],
      },
      {
        speaker: 'brannoc',
        text: 'Elves built that bridge three hundred years ago, Captain, then charged a toll on it for a hundred and fifty. My kind of people.',
        when: { who: 'brannoc', standing: ['ally'] },
        cast: ['hero', 'brannoc'],
        pose: 'point',
        mood: 'happy',
      },
      {
        speaker: 'gorrak',
        text: 'Gorrak does not trust trees that glow. Gorrak will sleep with his axe.',
        when: { who: 'gorrak', standing: ['ally'] },
        cast: ['hero', 'gorrak'],
        pose: 'arms-crossed',
        mood: 'stern',
      },

      {
        speaker: 'narrator',
        text: 'At dusk Morwen sits on the white bridge with a jar in her lap. One by one she lets her moths go, and one by one they drift between the silver trees, every one of them toward town.',
        when: { who: 'morwen', standing: ['ally'] },
        cast: ['hero', 'morwen'],
      },
      { speaker: 'morwen', text: 'Even here. A whole forest of light to choose from, and they still want his.', when: { who: 'morwen', standing: ['ally'] }, pose: 'think', mood: 'sad' },
      { speaker: 'hero', text: 'Then they’ll lead us to him.', when: { who: 'morwen', standing: ['ally'] }, pose: 'talk' },
      { speaker: 'morwen', text: 'They always have, conqueror. I just never liked where.', when: { who: 'morwen', standing: ['ally'] }, pose: 'shrug', mood: 'neutral' },
      {
        speaker: 'narrator',
        text: 'She takes your hand to keep you from slipping off the bridge, and then forgets to let go.',
        when: { who: 'morwen', romanceAtLeast: 2 },
      },
      { speaker: 'morwen', text: 'Don’t make it strange. I’m cold, that’s all.', when: { who: 'morwen', romanceAtLeast: 2 }, pose: 'hand-on-heart', mood: 'blush' },

      {
        speaker: 'narrator',
        text: 'Later, by the fire, Holt reads a letter. He reads it twice. Then he feeds it to the flames, the way he did on the night after the Old Watch Fort.',
        cast: ['hero', 'holt'],
        poses: { holt: 'think' },
      },
      { speaker: 'hero', text: 'Bad news?', pose: 'think' },
      { speaker: 'holt', text: 'No news, Captain. That’s the trouble with it.', mood: 'sad' },
      { speaker: 'holt', text: 'Can I ask you something? Strictly hypothetical.', pose: 'think', mood: 'neutral' },
      { speaker: 'hero', text: 'Go on.', pose: 'stand' },
      {
        speaker: 'holt',
        text: 'Say someone you loved was taken. Someone small. And the only way to get them back was to do a thing you’d hang another man for.',
        pose: 'think',
        mood: 'sad',
      },
      { speaker: 'narrator', text: 'He turns the little carved bird over in his fingers, and does not look at you.' },
      { speaker: 'holt', text: 'What would you do, Captain?', mood: 'sad' },
    ],
    choice: {
      prompt: 'What do you tell Holt?',
      options: [
        {
          id: 'anything',
          label: '“Anything. Whatever it cost.”',
          effects: { mercy: 1 },
          outcome: 'You told Holt you would do anything to get back someone you loved.',
          develops: [{ who: 'holt', bond: 1 }, { who: 'holt', learn: 'holt-answer-anything' }],
          replies: [
            { speaker: 'hero', text: 'Anything. Whatever it cost. I wouldn’t even stop to count.', cast: ['hero', 'holt'], pose: 'fist', mood: 'stern' },
            { speaker: 'holt', text: '…Aye. Aye, that’s what I thought you’d say.', pose: 'despair', mood: 'sad' },
          ],
        },
        {
          id: 'the-law',
          label: '“Whatever the law allows. No more.”',
          effects: { mercy: -1 },
          outcome: 'You told Holt you would do only what the law allows, even for someone you loved.',
          develops: [{ who: 'holt', bond: -1 }, { who: 'holt', learn: 'holt-answer-law' }],
          replies: [
            { speaker: 'hero', text: 'Whatever the law allows. No more. If we break it for the people we love, it’s not a law.', cast: ['hero', 'holt'], pose: 'arms-crossed', mood: 'stern' },
            { speaker: 'holt', text: 'The law. Of course, Captain. The old king would have said the same.', pose: 'stand', mood: 'sad' },
          ],
        },
        {
          id: 'friends',
          label: '“I’d tell my friends, and we’d get them back together.”',
          effects: { trust: 1 },
          outcome: 'You told Holt you would ask your friends for help, and get them back together.',
          develops: [{ who: 'holt', bond: 1 }, { who: 'holt', learn: 'holt-answer-friends' }],
          replies: [
            { speaker: 'hero', text: 'I’d tell my friends. All of them. And we’d go and get them back, together.', cast: ['hero', 'holt'], pose: 'hand-on-heart', mood: 'happy' },
            { speaker: 'narrator', text: 'Holt is quiet for a long time. The fire pops.' },
            { speaker: 'holt', text: 'Your friends. …Goodnight, Captain.', pose: 'stand', mood: 'crying' },
          ],
        },
      ],
    },
    closing: [
      {
        speaker: 'narrator',
        text: 'When you wake, the lanterns in the trees have gone out. Holt has already counted the sentries and the stores, and his fire is cold.',
        cast: ['holt'],
        poses: { holt: 'think' },
      },
      { speaker: 'holt', text: 'Two hundred and eighty-six.', mood: 'neutral' },
    ],
    summary:
      'You camped beside an old elven wood. Holt burned another letter unread, then asked you, strictly hypothetically, what you would do to get back someone you loved who had been taken.',
    develops: [{ who: 'holt', stage: 6, learn: 'holt-question' }],
  },
  {
    id: 'the-long-count',
    act: 2,
    number: 7,
    title: 'The Long Count',
    unlockedBy: 'ashen-caravan',
    opening: [
      {
        speaker: 'narrator',
        text: 'The bone road crosses a desert where, they say, the old gods fell. Their ribs still arch over the sand like the roof of a ruined hall. The Ashen Caravan made its fort inside a god’s skull. Now it is yours.',
        scene: 'bone-desert',
        cast: [],
      },
      { speaker: 'holt', text: 'Forty-one wagons, Captain. I counted twice. Every one of them bound the same way.', cast: ['hero', 'holt'], pose: 'point', mood: 'stern' },
      { speaker: 'hero', text: 'Toward town.', pose: 'think', mood: 'neutral' },
      { speaker: 'holt', text: 'Toward town.', pose: 'stand', mood: 'sad' },
      {
        speaker: 'narrator',
        text: 'The wagons are loaded with the Moth’s trade: casks of everlasting oil, chests of fresh gold from the mint, and, strangely, a whole crate of lamp wicks.',
      },

      {
        speaker: 'morwen',
        text: 'Everlasting oil. This is what burned my fen.',
        when: { who: 'morwen', standing: ['ally'] },
        cast: ['hero', 'morwen', 'holt'],
        pose: 'point',
        mood: 'stern',
      },
      { speaker: 'narrator', text: 'She opens a cask. In her jar, every moth beats against the glass at once.', when: { who: 'morwen', standing: ['ally'] } },
      {
        speaker: 'morwen',
        text: 'He doesn’t sell this to get rich, conqueror. He sells it so that people need his light.',
        when: { who: 'morwen', standing: ['ally'] },
        pose: 'think',
        mood: 'sad',
      },
      {
        speaker: 'brannoc',
        text: 'Lamp wicks. A whole crate. Somebody’s planning a great many late nights.',
        when: { who: 'brannoc', standing: ['ally'] },
        cast: ['hero', 'brannoc', 'holt'],
        pose: 'shrug',
        mood: 'happy',
      },
      {
        speaker: 'gorrak',
        text: 'Gorrak’s grandfather said the gods died here fighting over who would own the sky. Gorrak thinks they just ran out of food.',
        when: { who: 'gorrak', standing: ['ally'] },
        cast: ['hero', 'gorrak', 'holt'],
        pose: 'arms-crossed',
        mood: 'happy',
      },

      { speaker: 'narrator', text: 'Tamsin lies on her back in the sand beside you, pointing at the sky.', cast: ['hero', 'tamsin'] },
      { speaker: 'tamsin', text: 'That one’s Edda. Fell at the Grey Keep. That one’s Pell, from the Salt Road. I name them after the ones I couldn’t save.', pose: 'point', mood: 'sad' },
      { speaker: 'tamsin', text: 'Somebody should still say their names. …Don’t you dare end up as one of them.', pose: 'hand-on-heart', mood: 'blush' },
      {
        speaker: 'narrator',
        text: 'That night, under the ribs of a dead god, Holt sits apart and counts. Not under his breath, this time.',
        cast: ['hero', 'holt'],
        poses: { holt: 'think' },
      },
      { speaker: 'holt', text: 'Two hundred and ninety-eight. Two hundred and ninety-nine.', mood: 'sad' },
      { speaker: 'hero', text: 'Three hundred what, Sergeant?', pose: 'think' },
      { speaker: 'holt', text: '…Days, Captain.', mood: 'crying' },
      { speaker: 'narrator', text: 'His hand closes around the little carved bird.' },
      { speaker: 'holt', text: 'Days since anyone laughed at one of my jokes. Old men count strange things.', pose: 'shrug', mood: 'smirk' },
      { speaker: 'holt', text: 'When we’re home, let me take the north gate myself, Captain. I sleep badly anyway.', pose: 'talk', mood: 'neutral' },
    ],
    choice: {
      prompt: 'What do you do with the caravan?',
      options: [
        {
          id: 'burn',
          label: 'Burn the cargo, every last cask',
          effects: {},
          outcome: 'You burned the Moth’s caravan, oil and all.',
          replies: [
            { speaker: 'hero', text: 'Burn it. All of it. Let him find out what it’s like to need a light.', cast: ['hero', 'holt'], pose: 'point', mood: 'angry' },
            { speaker: 'narrator', text: 'The everlasting oil burns for three days. You watch it from the next dune over, and it never once goes out.' },
            {
              speaker: 'morwen',
              text: 'Three days. My fen burned for a month. Thank you, conqueror.',
              when: { who: 'morwen', standing: ['ally'] },
              cast: ['hero', 'holt', 'morwen'],
              pose: 'hand-on-heart',
              mood: 'sad',
            },
          ],
        },
        {
          id: 'follow',
          label: 'Let one wagon go, and have it followed to town',
          effects: { trust: 1 },
          outcome: 'You let one wagon go, and had it followed to town.',
          develops: [{ who: 'holt', bond: 1 }],
          replies: [
            { speaker: 'hero', text: 'Let the last wagon go. Quietly. I want to know exactly where it stops.', cast: ['hero', 'holt'], pose: 'think', mood: 'stern' },
            { speaker: 'holt', text: 'Followed, Captain? …Leave it to me. I’ll pick the riders myself.', pose: 'hand-on-heart', mood: 'neutral' },
          ],
        },
        {
          id: 'seize',
          label: 'Seize it all for your army',
          effects: { mercy: -1 },
          outcome: 'You seized the Moth’s caravan for your own army.',
          develops: [{ who: 'holt', bond: 1 }],
          replies: [
            { speaker: 'hero', text: 'Oil, gold, wagons, wicks. All of it comes with us.', cast: ['hero', 'holt'], pose: 'fist', mood: 'stern' },
            { speaker: 'holt', text: 'Forty-one wagons more to count. Wonderful.', pose: 'arms-crossed', mood: 'neutral' },
          ],
        },
      ],
    },
    closing: [
      { speaker: 'narrator', text: 'The market is dim when you get back. Half the lanterns around the square have gone dark.', scene: 'market', cast: [] },
      { speaker: 'wick', text: 'My friend! Have you heard? The caravans are late, every one of them. Dreadful roads. I’m nearly out of oil, can you imagine? A lantern seller with no oil!' },
    ],
    summary:
      'You took the Ashen Caravan’s fort inside a god’s skull. Its forty-one wagons were all bound for town, loaded with everlasting oil, fresh gold, and a crate of lamp wicks. That night Holt counted out loud to three hundred, then said it was days.',
    mothClues: [
      'Sends caravans of oil and gold across the bone road, every one bound for town.',
      'Sells everlasting oil so that people need his light, Morwen says.',
    ],
    develops: [
      { who: 'holt', stage: 7, learn: 'holt-three-hundred' },
      { who: 'holt', learn: 'holt-north-gate' },
      { who: 'tamsin', learn: 'tamsin-stars' },
    ],
  },
  {
    id: 'harvest-fair',
    act: 2,
    number: 7,
    title: 'The Harvest Fair',
    interlude: true,
    streakNeeded: 18,
    opening: [
      {
        speaker: 'narrator',
        text: 'On the road home, the army camps outside a market town on the night of its Harvest Fair. Bunting over every street, a bonfire in the square, music that doesn’t stop. For one night, nobody says the word Moth.',
        scene: 'harvest-fair',
        cast: [],
      },
      { speaker: 'holt', text: 'Go on, Captain. Somebody has to enjoy themselves. I’ll stay with the camp and count the stalls from here.', cast: ['hero', 'holt'], pose: 'shrug', mood: 'smirk' },
      { speaker: 'hero', text: 'You could come.', pose: 'talk', mood: 'happy' },
      { speaker: 'holt', text: 'Fairs are for young fools, Captain. I was one once. Go and find someone to be foolish with.', pose: 'arms-crossed', mood: 'sad' },
      { speaker: 'narrator', text: 'He walks back toward the camp gate without looking round.', cast: ['hero'] },
    ],
    choice: {
      prompt: 'Who do you ask to the fair?',
      options: [
        {
          id: 'morwen',
          label: 'Ask Morwen',
          when: { who: 'morwen', standing: ['ally'] },
          effects: {},
          outcome: 'You took Morwen to the Harvest Fair.',
          develops: [{ who: 'morwen', romance: 2, bond: 1, learn: 'morwen-fair' }],
          replies: [
            {
              speaker: 'narrator',
              text: 'Morwen has swapped her soot-grey robe for a dress the colour of embers. She has even washed her face. She catches you looking.',
              scene: 'harvest-fair',
              cast: ['hero', 'morwen'],
            },
            { speaker: 'morwen', text: 'Don’t stare, conqueror. It’s rude.', pose: 'arms-crossed', mood: 'blush' },
            {
              speaker: 'morwen',
              text: 'So. Where does a conqueror take a witch at a fair?',
              pose: 'talk',
              mood: 'smirk',
              ask: {
                id: 'morwen-where',
                answers: [
                  {
                    id: 'fortune',
                    label: '“The fortune-teller’s tent. Let’s see if she’s any good.”',
                    warmth: 2,
                    replies: [
                      { speaker: 'morwen', text: 'A rival! Oh, I like you. Lead on.', pose: 'cheer', mood: 'laughing' },
                      { speaker: 'narrator', text: 'The fortune-teller takes one look at Morwen’s hands and gives back your coin. Morwen laughs all the way to the next stall.' },
                    ],
                  },
                  {
                    id: 'food',
                    label: '“The food stalls. I’m starving.”',
                    warmth: 1,
                    replies: [{ speaker: 'morwen', text: 'Romantic. …Fine. So am I. Buy me something sweet.', pose: 'shrug', mood: 'smirk' }],
                  },
                  {
                    id: 'follow',
                    label: '“Wherever you like. I’ll follow you.”',
                    warmth: 0,
                    replies: [
                      { speaker: 'morwen', text: 'Don’t do that. I’ve spent years making every decision on my own. Pick something.', pose: 'arms-crossed', mood: 'stern' },
                    ],
                  },
                ],
              },
            },
            { speaker: 'narrator', text: 'At the ring-toss she wins a little glass charm shaped like a moth, and turns it over in her fingers.' },
            {
              speaker: 'morwen',
              text: 'Do you think I’m foolish? Following moths halfway across the kingdom?',
              pose: 'think',
              mood: 'sad',
              ask: {
                id: 'morwen-moths',
                answers: [
                  {
                    id: 'brave',
                    label: '“No. You’re the bravest person I know.”',
                    warmth: 2,
                    replies: [{ speaker: 'morwen', text: '…Nobody has said that to me since the fen burned. Say it again. No, don’t. I’ll cry.', pose: 'hand-on-heart', mood: 'blush' }],
                  },
                  {
                    id: 'little',
                    label: '“A little. But it’s working.”',
                    warmth: 1,
                    replies: [{ speaker: 'morwen', text: 'Honest. I’ll allow it.', pose: 'shrug', mood: 'smirk' }],
                  },
                  {
                    id: 'not-tonight',
                    label: '“Let’s not talk about the Moth tonight.”',
                    warmth: 0,
                    replies: [{ speaker: 'morwen', text: '…You’re right. One night. I don’t remember how to do that.', pose: 'stand', mood: 'sad' }],
                  },
                ],
              },
            },
            { speaker: 'narrator', text: 'The fiddlers strike up something fast. Couples spin round the bonfire.' },
            {
              speaker: 'morwen',
              text: 'Do you dance, conqueror?',
              pose: 'offer',
              mood: 'happy',
              ask: {
                id: 'morwen-dance',
                answers: [
                  {
                    id: 'teach',
                    label: '“Badly. Teach me.”',
                    warmth: 2,
                    replies: [
                      { speaker: 'narrator', text: 'She is a terrible teacher and a wonderful dancer. You step on her feet twice. She laughs both times.' },
                      { speaker: 'morwen', text: 'Left. Your other left. Oh, you’re hopeless.', pose: 'cheer', mood: 'laughing' },
                    ],
                  },
                  {
                    id: 'watch',
                    label: '“I’d rather watch you.”',
                    warmth: 1,
                    replies: [{ speaker: 'morwen', text: 'Coward. …Watch closely, then.', pose: 'shrug', mood: 'blush' }],
                  },
                  {
                    id: 'soldiers',
                    label: '“Not in front of my soldiers.”',
                    warmth: -1,
                    replies: [{ speaker: 'morwen', text: 'Of course. The conqueror has an image to keep.', pose: 'arms-crossed', mood: 'stern' }],
                  },
                ],
              },
            },
            {
              speaker: 'narrator',
              text: 'Fireworks open over the square. Morwen takes your hand, and doesn’t let go of it when they stop.',
              warmthAtLeast: 5,
            },
            { speaker: 'morwen', text: 'Don’t make it strange.', warmthAtLeast: 5, pose: 'hand-on-heart', mood: 'blush' },
            { speaker: 'narrator', text: 'Then she kisses you, quickly, as if she might change her mind, and doesn’t.', warmthAtLeast: 5, poses: { morwen: 'hand-on-heart' }, moods: { morwen: 'blush' } },
            {
              speaker: 'morwen',
              text: 'Thank you, conqueror. I’d forgotten what a fair feels like. Walk me back?',
              warmthAtLeast: 3,
              warmthBelow: 5,
              pose: 'hand-on-heart',
              mood: 'happy',
            },
            {
              speaker: 'morwen',
              text: 'Well. That was… a fair. I should check on my moths. Goodnight, conqueror.',
              warmthBelow: 3,
              pose: 'stand',
              mood: 'sad',
            },
          ],
        },
        {
          id: 'brannoc',
          label: 'Ask Brannoc',
          when: { who: 'brannoc', standing: ['ally'] },
          effects: {},
          outcome: 'You took Brannoc to the Harvest Fair.',
          develops: [{ who: 'brannoc', romance: 2, bond: 1, learn: 'brannoc-fair' }],
          replies: [
            {
              speaker: 'narrator',
              text: 'Brannoc has found a clean shirt somewhere. He won’t say where. He has combed his hair over the missing ear, and then, with a shrug, combed it back.',
              scene: 'harvest-fair',
              cast: ['hero', 'brannoc'],
            },
            {
              speaker: 'brannoc',
              text: 'Heads, we start at the ale tent. Tails, we start at the ale tent. Call it.',
              pose: 'talk',
              mood: 'smirk',
              ask: {
                id: 'brannoc-coin',
                answers: [
                  {
                    id: 'tails',
                    label: '“Tails. Flip it.”',
                    warmth: 2,
                    replies: [{ speaker: 'brannoc', text: 'A gambler. I knew there was a reason I liked you.', pose: 'cheer', mood: 'laughing' }],
                  },
                  {
                    id: 'archery',
                    label: '“Let’s try the archery butts instead.”',
                    warmth: 1,
                    replies: [{ speaker: 'brannoc', text: 'Showing off for me, Captain? …Go on, then. I’ll watch.', pose: 'shrug', mood: 'smirk' }],
                  },
                  {
                    id: 'put-away',
                    label: '“Put the coin away, just for one night.”',
                    warmth: 0,
                    replies: [{ speaker: 'brannoc', text: 'Twenty years I’ve never put it away. …Fine. For you.', pose: 'stand', mood: 'sad' }],
                  },
                ],
              },
            },
            { speaker: 'narrator', text: 'He wins a blue ribbon at the knife-throwing, and ties it round your wrist without asking.' },
            {
              speaker: 'brannoc',
              text: 'Why did you keep me around, Captain? After everything. Honest answer.',
              pose: 'think',
              mood: 'neutral',
              ask: {
                id: 'brannoc-why',
                answers: [
                  {
                    id: 'like',
                    label: '“Because I like you, you idiot.”',
                    warmth: 2,
                    replies: [{ speaker: 'brannoc', text: '…Well. Nobody’s said that to me in twenty years. Give me a minute.', pose: 'hand-on-heart', mood: 'blush' }],
                  },
                  {
                    id: 'debts',
                    label: '“Because you keep your debts. I trust that.”',
                    warmth: 1,
                    replies: [{ speaker: 'brannoc', text: 'That I do. It’s the one thing I’ve always done right.', pose: 'hand-on-heart', mood: 'happy' }],
                  },
                  {
                    id: 'useful',
                    label: '“Because you’re useful.”',
                    warmth: 0,
                    replies: [{ speaker: 'brannoc', text: 'Useful. I’ve been called worse. Usually by you.', pose: 'shrug', mood: 'smirk' }],
                  },
                ],
              },
            },
            { speaker: 'narrator', text: 'By the bonfire he goes quiet, which for Brannoc is like anyone else shouting.' },
            {
              speaker: 'brannoc',
              text: 'I nearly flipped for whether to ask you tonight, you know. Didn’t have the nerve to look how it landed.',
              pose: 'stand',
              mood: 'blush',
              ask: {
                id: 'brannoc-nerve',
                answers: [
                  {
                    id: 'landed',
                    label: '“How did it land?”',
                    warmth: 2,
                    replies: [{ speaker: 'brannoc', text: 'Never looked. Didn’t need to.', pose: 'hand-on-heart', mood: 'blush' }],
                  },
                  {
                    id: 'no-coin',
                    label: '“You don’t need a coin to ask me things.”',
                    warmth: 1,
                    replies: [{ speaker: 'brannoc', text: 'Hard habit to break. I’ll try.', pose: 'shrug', mood: 'happy' }],
                  },
                  {
                    id: 'no',
                    label: '“Good thing you didn’t. I’d have said no.”',
                    warmth: -1,
                    replies: [{ speaker: 'brannoc', text: 'Ha. Course you would. …Course you would.', pose: 'shrug', mood: 'sad' }],
                  },
                ],
              },
            },
            { speaker: 'narrator', text: 'Under the fireworks he presses his old coin into your palm and folds your fingers over it.', warmthAtLeast: 5 },
            { speaker: 'brannoc', text: 'Keep it. Heads, you were right about me. Tails… I suppose I’ll find out.', warmthAtLeast: 5, pose: 'offer', mood: 'blush' },
            { speaker: 'narrator', text: 'And for once in his life, Brannoc doesn’t hesitate. He kisses you.', warmthAtLeast: 5, poses: { brannoc: 'hand-on-heart' }, moods: { brannoc: 'happy' } },
            {
              speaker: 'brannoc',
              text: 'Good night, that. Best I’ve had since the old king. Don’t tell anyone I said so, Captain.',
              warmthAtLeast: 3,
              warmthBelow: 5,
              pose: 'salute',
              mood: 'happy',
            },
            {
              speaker: 'brannoc',
              text: 'Well. Ale tent’s still open. You know where to find me, Captain.',
              warmthBelow: 3,
              pose: 'shrug',
              mood: 'sad',
            },
          ],
        },
        {
          id: 'tamsin',
          label: 'Ask Tamsin',
          effects: {},
          outcome: 'You took Tamsin to the Harvest Fair.',
          develops: [{ who: 'tamsin', romance: 2, bond: 1, learn: 'tamsin-fair' }],
          replies: [
            {
              speaker: 'narrator',
              text: 'Tamsin has taken off her apron, which you have never once seen her do. Without it she doesn’t seem to know what to do with her hands.',
              scene: 'harvest-fair',
              cast: ['hero', 'tamsin'],
            },
            {
              speaker: 'tamsin',
              text: 'Right. I don’t do this. Ever. Do I look stupid?',
              pose: 'shrug',
              mood: 'blush',
              ask: {
                id: 'tamsin-look',
                answers: [
                  {
                    id: 'beautiful',
                    label: '“You look beautiful.”',
                    warmth: 2,
                    replies: [{ speaker: 'tamsin', text: 'Don’t. …Actually, say it again. I wasn’t ready.', pose: 'hand-on-heart', mood: 'blush' }],
                  },
                  {
                    id: 'apron',
                    label: '“You look like someone who should take her apron off more often.”',
                    warmth: 1,
                    replies: [{ speaker: 'tamsin', text: 'Ha! Tell that to the forty soldiers who need stitches every week.', pose: 'cheer', mood: 'laughing' }],
                  },
                  {
                    id: 'salve',
                    label: '“You’ve got salve on your sleeve.”',
                    warmth: 0,
                    replies: [{ speaker: 'tamsin', text: 'Of course I do. Of course I do.', pose: 'despair', mood: 'angry' }],
                  },
                ],
              },
            },
            { speaker: 'narrator', text: 'You share a candied apple on the steps of the well. She points up at the sky.' },
            {
              speaker: 'tamsin',
              text: 'That one’s new. I named it last week, after a boy from the Long Count. Does that sound morbid? Doing that at a fair?',
              pose: 'point',
              mood: 'sad',
              ask: {
                id: 'tamsin-stars',
                answers: [
                  {
                    id: 'kindest',
                    label: '“It sounds like the kindest thing anyone does in this army.”',
                    warmth: 2,
                    replies: [{ speaker: 'tamsin', text: '…I didn’t think anyone noticed. Thank you.', pose: 'hand-on-heart', mood: 'crying' }],
                  },
                  {
                    id: 'get-it',
                    label: '“A little. But I understand it.”',
                    warmth: 1,
                    replies: [{ speaker: 'tamsin', text: 'That’s all I wanted. Someone to understand it.', pose: 'stand', mood: 'happy' }],
                  },
                  {
                    id: 'forget',
                    label: '“Try not to think about them tonight.”',
                    warmth: 0,
                    replies: [{ speaker: 'tamsin', text: 'That’s the one thing I can’t do. Sorry.', pose: 'stand', mood: 'sad' }],
                  },
                ],
              },
            },
            { speaker: 'narrator', text: 'The first firework goes up. She jumps, then laughs at herself.' },
            {
              speaker: 'tamsin',
              text: 'If I ever have to stitch you up again, I’ll be very cross. Promise me you’ll be careful.',
              pose: 'point',
              mood: 'stern',
              ask: {
                id: 'tamsin-promise',
                answers: [
                  {
                    id: 'reason',
                    label: '“I promise. I’ve got a reason to come back now.”',
                    warmth: 2,
                    replies: [{ speaker: 'tamsin', text: 'Oh. Oh, that’s not fair. You can’t just say things like that.', pose: 'hand-on-heart', mood: 'blush' }],
                  },
                  {
                    id: 'try',
                    label: '“I’ll try. No promises.”',
                    warmth: 1,
                    replies: [{ speaker: 'tamsin', text: 'Typical. Duck, then. Always duck.', pose: 'arms-crossed', mood: 'smirk' }],
                  },
                  {
                    id: 'for',
                    label: '“That’s what you’re for, isn’t it?”',
                    warmth: -1,
                    replies: [{ speaker: 'tamsin', text: 'That’s what I’m for? Right. Good to know.', pose: 'arms-crossed', mood: 'angry' }],
                  },
                ],
              },
            },
            { speaker: 'narrator', text: 'Under the last of the fireworks, Tamsin kisses your cheek, then looks so surprised at herself that you both start laughing.', warmthAtLeast: 5 },
            { speaker: 'tamsin', text: 'That was… that was a medical decision. Don’t look at me like that.', warmthAtLeast: 5, pose: 'despair', mood: 'blush' },
            {
              speaker: 'tamsin',
              text: 'This was nice. Really nice. Walk me back? I’ll take your arm. For balance.',
              warmthAtLeast: 3,
              warmthBelow: 5,
              pose: 'offer',
              mood: 'happy',
            },
            {
              speaker: 'tamsin',
              text: 'I should get back. Bandages won’t roll themselves. Goodnight.',
              warmthBelow: 3,
              pose: 'stand',
              mood: 'sad',
            },
          ],
        },
      ],
    },
    closing: [
      { speaker: 'narrator', text: 'It is very late when you get back to camp. The north gate is shut, and quiet. Holt waves you through it himself.', scene: 'camp-night', cast: ['hero', 'holt'] },
      { speaker: 'holt', text: 'Good fair, Captain? Get some sleep. I’ll keep the gate. Quiet as anything.', pose: 'salute', mood: 'smirk' },
    ],
    summary: 'On the road home the army camped outside a market town on the night of its Harvest Fair, and for one night nobody talked about the Moth. Holt stayed behind to keep the camp gate.',
  },
  {
    id: 'the-open-gate',
    act: 2,
    number: 8,
    title: 'The Open Gate',
    streakNeeded: 21,
    opening: [
      {
        speaker: 'narrator',
        text: 'Home at last. The army camps outside town, and for the first night in months nobody is counting the hours until a siege. Holt has taken the north gate, as he asked.',
        scene: 'camp-raid',
        cast: [],
      },
      {
        speaker: 'narrator',
        text: 'Some time after moonrise, you wake. Something is wrong, and it takes you a moment to know what. It is the quiet. The north gate has opened, and it has not made a sound.',
      },
      { speaker: 'narrator', text: 'Then the torches come through it. Dozens of them.' },
      {
        speaker: 'narrator',
        text: 'They run straight for the north side, the weakest side, the side the page in the Salt Road strongbox named. And they run into twice the guard they expected, because you doubled it there months ago, and told nobody but your officers.',
      },
      { speaker: 'narrator', text: 'It is short and ugly. When it is over, the raiders are gone into the dark, and the north gate stands open, its hinges oiled and silent.' },

      {
        speaker: 'brannoc',
        text: 'Captain! Over here. You’d better see this yourself. I wish to the old king you didn’t have to.',
        when: { who: 'brannoc', standing: ['ally'] },
        cast: ['hero', 'brannoc'],
        pose: 'point',
        mood: 'sad',
      },

      {
        speaker: 'narrator',
        text: 'Holt is sitting by the open gate, on an upturned bucket, as if he has been waiting for you. The little carved bird is in his hands.',
        cast: ['hero', 'holt'],
        poses: { holt: 'despair' },
        moods: { holt: 'sad' },
      },
      { speaker: 'hero', text: 'Holt. Who opened the gate?', pose: 'recoil', mood: 'scared' },
      { speaker: 'holt', text: 'You know who, Captain. You’ve known for a minute now. I watched it come into your face.', pose: 'stand', mood: 'sad' },
      { speaker: 'holt', text: 'A good gate opens quiet. I told you that once. I oiled it myself.', pose: 'shrug', mood: 'crying' },

      { speaker: 'hero', text: 'Why?', pose: 'fist', mood: 'angry' },
      { speaker: 'narrator', text: 'He holds up the bird.', poses: { holt: 'offer' } },
      {
        speaker: 'holt',
        text: 'My son carved this, before the old king’s last battle. He didn’t come home from it. All he left me was a boy. Wren. He’s nine.',
        pose: 'offer',
        mood: 'crying',
      },
      {
        speaker: 'holt',
        text: 'Three hundred and nine days ago, the Moth’s people took him. A “ward,” they called him. Kept well, as long as I kept counting.',
        pose: 'hand-on-heart',
        mood: 'crying',
      },
      { speaker: 'hero', text: '“The Counter. Paid as agreed. Ward kept well.” The ledger in the mint. That was you.', pose: 'think', mood: 'surprised' },
      {
        speaker: 'holt',
        text: 'Some clerk’s shorthand, I told you. And I put the page in my coat before you could read it twice.',
        pose: 'shrug',
        mood: 'sad',
      },
      {
        speaker: 'holt',
        text: 'Thirty-two sentries, changed at moonrise, north side weakest. I counted that for you, and then I counted it for him. Every number. Every stone. Every night I went walking to “check the sentries.”',
        pose: 'despair',
        mood: 'crying',
      },
      {
        speaker: 'holt',
        text: 'The letters I burned? I didn’t need to read them, Captain. They only ever said one thing. The boy is well. Keep counting.',
        pose: 'stand',
        mood: 'sad',
      },
      {
        speaker: 'holt',
        text: 'That lad on the Salt Road, the one I couldn’t stop looking at? About nine, I said. Nobody, I said. He had the same hair.',
        pose: 'stand',
        mood: 'crying',
      },

      {
        speaker: 'holt',
        text: 'I asked you once what you’d do to get back someone who was taken. You said anything, whatever it cost. So did I, Captain. So did I.',
        when: { who: 'holt', knows: 'holt-answer-anything' },
        pose: 'hand-on-heart',
        mood: 'crying',
      },
      {
        speaker: 'holt',
        text: 'I asked you once what you’d do to get back someone who was taken. You said only what the law allows. That’s when I knew I could never tell you.',
        when: { who: 'holt', knows: 'holt-answer-law' },
        pose: 'shrug',
        mood: 'sad',
      },
      {
        speaker: 'holt',
        text: 'I asked you once what you’d do to get back someone who was taken. You said you’d tell your friends, and get them back together. God help me, I nearly did. I walked to your tent that night, and stood outside it, and walked away.',
        when: { who: 'holt', knows: 'holt-answer-friends' },
        pose: 'despair',
        mood: 'crying',
      },

      {
        speaker: 'holt',
        text: 'I caught a little sprat with her hand in my purse, once, and gave her a chance instead of a rope. I told myself the Moth would never ask me for you. I was wrong about that too.',
        when: { who: 'holt', knows: 'holt-sponsor' },
        pose: 'think',
        mood: 'crying',
      },

      {
        speaker: 'morwen',
        text: 'I told you, conqueror. One of yours lies to you every single day. I just didn’t know it would be the one who counts them.',
        when: { who: 'morwen', standing: ['ally'] },
        cast: ['hero', 'holt', 'morwen'],
        pose: 'arms-crossed',
        mood: 'sad',
      },
      {
        speaker: 'narrator',
        text: 'You think of the Baron’s last letter: “Do not trouble yourself over the Captain, my lord. Their gate is already mine.” It was. For months, it was.',
        when: { who: 'mordrake', knows: 'mordrake-gate-letter' },
      },
      {
        speaker: 'brannoc',
        text: 'Twenty years I’ve known men who sold their friends for gold, Captain. Never met one who did it for a nine-year-old. Doesn’t make it right. Makes it harder to hate him.',
        when: { who: 'brannoc', standing: ['ally'], bondAtLeast: 1 },
        cast: ['hero', 'holt', 'brannoc'],
        pose: 'shrug',
        mood: 'sad',
      },
      {
        speaker: 'brannoc',
        text: 'Funny. You kept your good eye on me the whole way, old man. Should’ve kept it on yourself.',
        when: { who: 'brannoc', standing: ['ally'], bondBelow: 1 },
        cast: ['hero', 'holt', 'brannoc'],
        pose: 'arms-crossed',
        mood: 'angry',
      },

      { speaker: 'hero', text: 'Where is Wren now?', cast: ['hero', 'holt'], pose: 'think', mood: 'stern' },
      {
        speaker: 'holt',
        text: 'Somewhere under the town, I think. The letters always smelled of damp stone, and smoke. That’s all I know. On my son’s grave, Captain, that’s all I know.',
        pose: 'kneel',
        mood: 'crying',
      },
      { speaker: 'narrator', text: 'He kneels in the mud by the gate he opened, and holds out his sword to you, hilt first.', poses: { holt: 'kneel' }, moods: { holt: 'sad' } },
      { speaker: 'holt', text: 'Three hundred and nine days. I’ve stopped counting, Captain. Do what you like with me.', mood: 'sad' },
    ],
    choice: {
      prompt: 'What do you do with Holt?',
      options: [
        {
          id: 'forgive',
          label: 'Forgive him. You’ll get Wren back together',
          effects: { mercy: 1, trust: 1 },
          outcome: 'You forgave Holt, and swore to get his grandson back together.',
          develops: [{ who: 'holt', standing: 'ally', bond: 2, stage: 8, learn: 'holt-forgiven' }],
          replies: [
            { speaker: 'hero', text: 'Get up, Sergeant. You don’t kneel to me. We’re going to get Wren back. Together. The way I said.', cast: ['hero', 'holt'], pose: 'offer', mood: 'sad' },
            { speaker: 'holt', text: '…After all of it? After the gate?', pose: 'kneel', mood: 'surprised' },
            { speaker: 'hero', text: 'After all of it.', pose: 'hand-on-heart', mood: 'stern' },
            { speaker: 'narrator', text: 'He takes your hand, and gets up slowly, like a much older man. Then, for the first time since you’ve known him, he laughs. It doesn’t last.' },
            { speaker: 'holt', text: 'One day, Captain. That’s how long it took. One day since anyone laughed at one of my jokes.', pose: 'salute', mood: 'crying' },
            {
              speaker: 'morwen',
              text: 'You’re a strange sort of conqueror. I keep saying it. I keep being right.',
              when: { who: 'morwen', standing: ['ally'] },
              cast: ['hero', 'holt', 'morwen'],
              pose: 'shrug',
              mood: 'smirk',
            },
          ],
        },
        {
          id: 'double',
          label: 'Keep him close, and feed the Moth false numbers',
          effects: { trust: 1, mercy: -1 },
          outcome: 'You kept Holt’s secret from the Moth, and made him send false numbers back.',
          develops: [{ who: 'holt', standing: 'ally', stage: 8, learn: 'holt-double' }],
          replies: [
            { speaker: 'hero', text: 'You’ll keep counting for him. Only now, I’ll tell you what to count.', cast: ['hero', 'holt'], pose: 'arms-crossed', mood: 'stern' },
            { speaker: 'holt', text: 'He’ll know, Captain. Sooner or later, he always knows. And then it’s Wren who pays.', pose: 'kneel', mood: 'scared' },
            { speaker: 'hero', text: 'Then we make sure we find Wren before he does.', pose: 'point', mood: 'stern' },
            { speaker: 'holt', text: 'Aye. …Aye. Thirty-two sentries, then. Changed at moonrise. North side weakest. It’ll be the last true thing I ever tell him.', pose: 'stand', mood: 'sad' },
          ],
        },
        {
          id: 'send-away',
          label: 'Strip his rank and send him away',
          effects: {},
          outcome: 'You stripped Holt of his rank and sent him away from your army.',
          develops: [{ who: 'holt', standing: 'free', bond: -1, stage: 8, learn: 'holt-exiled' }],
          replies: [
            { speaker: 'hero', text: 'Keep your sword. You’re no sergeant of mine. Go, before morning, and don’t come back.', cast: ['hero', 'holt'], pose: 'point', mood: 'angry' },
            { speaker: 'holt', text: 'Fair. Fairer than I’d have been.', pose: 'stand', mood: 'sad' },
            { speaker: 'narrator', text: 'He walks out through the gate he opened. At the edge of the firelight he stops, and looks back, as if he is counting something. Then he is gone.' },
          ],
        },
        {
          id: 'chains',
          label: 'Put him in chains',
          effects: { mercy: -1 },
          outcome: 'You put Holt in chains for opening your gate to the Moth.',
          develops: [{ who: 'holt', standing: 'prisoner', bond: -2, stage: 8, learn: 'holt-chained' }],
          replies: [
            { speaker: 'hero', text: 'Chain him. Soldiers died at that gate tonight. The law can weigh the rest.', cast: ['hero', 'holt'], pose: 'arms-crossed', mood: 'angry' },
            { speaker: 'holt', text: 'The law. Aye. The old king would have done the same.', pose: 'bound', mood: 'sad' },
            { speaker: 'narrator', text: 'They lead him away. He doesn’t fight. He only asks, once, that somebody keep the bird safe.' },
          ],
        },
      ],
    },
    closing: [
      { speaker: 'narrator', text: 'In the morning, the market opens as if nothing happened. In a way, nothing did. The town never even heard the gate.', scene: 'market', cast: [] },
      { speaker: 'wick', text: 'My friend! You look as if you haven’t slept. Sit down a moment. Here, a toffee, on the house. Things always look better after a toffee.' },
    ],
    summary:
      'Home at last, the north gate opened silently in the night, and the Moth’s raiders came straight for your weakest side, only to meet the guard you had doubled months before. By the open gate sat Holt. The Moth’s people had taken his grandson Wren, three hundred and nine days ago, and every number Holt ever counted for you, he had counted for the Moth.',
    mothClues: [
      'Has had a spy at your side since the very first chapter: Holt, “the Counter.”',
      'Keeps Holt’s grandson Wren somewhere under the town, where his letters smell of damp stone and smoke.',
    ],
    develops: [
      { who: 'holt', stage: 8, learn: 'holt-wren' },
      { who: 'holt', learn: 'holt-counter' },
    ],
  },
  {
    id: 'under-the-town',
    act: 3,
    number: 9,
    title: 'Under the Town',
    unlockedBy: 'lamplighters',
    opening: [
      {
        speaker: 'narrator',
        text: 'The Lamplighters held an old gatehouse at the edge of town. Under it, a stair goes down into tunnels older than the town itself, and every few steps a lamp burns in the wall. None of them has ever needed filling.',
        scene: 'dungeon',
        cast: [],
      },
      { speaker: 'tamsin', text: 'I’m coming. If there’s a boy down there who’s been in the dark for three hundred days, he’ll need me more than you will.', cast: ['hero', 'tamsin'], pose: 'arms-crossed', mood: 'stern' },

      {
        speaker: 'holt',
        text: 'I know the way, Captain. Every turn of it. He made me count them in my letters, so I’d know how far away the boy was.',
        when: { who: 'holt', knows: 'holt-forgiven' },
        cast: ['hero', 'holt'],
        pose: 'point',
        mood: 'stern',
      },
      { speaker: 'narrator', text: 'He leads you down without a lamp, counting under his breath, and doesn’t get one turn wrong.', when: { who: 'holt', knows: 'holt-forgiven' } },

      {
        speaker: 'holt',
        text: 'Stay three steps behind me and keep your hood up. They still think I’m his. Tonight I need them to.',
        when: { who: 'holt', knows: 'holt-double' },
        cast: ['hero', 'holt'],
        pose: 'stand',
        mood: 'scared',
      },
      { speaker: 'narrator', text: 'At the first door, a Lamplighter raises his lamp to Holt’s face, nods, and lets you both pass. “The Counter,” he says. “Come to see the ward.”', when: { who: 'holt', knows: 'holt-double' } },

      { speaker: 'narrator', text: 'Halfway down, a shape steps out of the dark ahead of you, broad and grey, with a pipe that isn’t lit.', when: { who: 'holt', knows: 'holt-exiled' }, cast: ['hero', 'holt'] },
      {
        speaker: 'holt',
        text: 'I said I’d stay gone, Captain. I lied. I’m good at it, you’ll remember. The boy’s down here, and I’m not leaving him another night.',
        when: { who: 'holt', knows: 'holt-exiled' },
        pose: 'hand-on-heart',
        mood: 'sad',
      },

      {
        speaker: 'narrator',
        text: 'Holt is still in chains back at camp. You go down without him, with nothing but his letters, a list of turns in his neat, careful hand.',
        when: { who: 'holt', knows: 'holt-chained' },
        cast: ['hero', 'tamsin'],
      },

      {
        speaker: 'narrator',
        text: 'Deep in the tunnels you find the Lamplighters’ stores: barrel after barrel of everlasting oil, and crate after crate of lamp wicks, more than a town could burn in a hundred years.',
        cast: ['hero', 'tamsin'],
      },
      { speaker: 'tamsin', text: 'Who needs this many lamps? You could light the whole kingdom with this.', pose: 'think', mood: 'surprised' },

      { speaker: 'narrator', text: 'At the bottom of the last stair, a cell. A thin boy of about nine sits in the lamplight, whittling a little piece of wood. When the door opens he doesn’t look up.', cast: ['hero', 'wren'] },
      { speaker: 'wren', text: 'You’re early. It’s not toffee day.', pose: 'stand', mood: 'sad' },
      { speaker: 'hero', text: 'We’re not who you think. We’ve come to take you home, Wren.', pose: 'kneel', mood: 'sad' },
      { speaker: 'narrator', text: 'He looks up then. In his hand is a little wooden bird, half finished. It is the same bird Holt has carried on his belt every day you have known him.' },
      { speaker: 'wren', text: 'It’s for my grandpa. He had one, from my da. I wanted him to have two.', pose: 'offer', mood: 'crying' },

      {
        speaker: 'narrator',
        text: 'Holt makes a sound you have never heard a man make. Then he is on his knees on the stone, and the boy is in his arms, and neither of them says anything at all.',
        when: { who: 'holt', standing: ['ally', 'free'] },
        cast: ['hero', 'holt', 'wren'],
        poses: { holt: 'kneel', wren: 'despair' },
        moods: { holt: 'crying', wren: 'crying' },
      },
      { speaker: 'holt', text: 'Three hundred and twenty days. I’m done counting, lad. I’m done.', when: { who: 'holt', standing: ['ally', 'free'] }, pose: 'kneel', mood: 'crying' },
      { speaker: 'wren', text: 'Where’s Grandpa? They said if I was good, he’d come.', when: { who: 'holt', knows: 'holt-chained' }, cast: ['hero', 'wren'], pose: 'think', mood: 'scared' },
      { speaker: 'hero', text: 'He’s… waiting for you. I’ll take you to him.', when: { who: 'holt', knows: 'holt-chained' }, pose: 'hand-on-heart', mood: 'sad' },

      { speaker: 'tamsin', text: 'He’s thin, but he’s been fed. Someone wanted him kept well.', cast: ['hero', 'tamsin', 'wren'], pose: 'think', mood: 'sad' },
      { speaker: 'hero', text: 'Wren. The man who came here. What was he like?', pose: 'think', mood: 'neutral' },
      { speaker: 'wren', text: 'Nice. He talked to me like I was grown. He always wore gloves, even inside. And he always brought toffee.', pose: 'shrug', mood: 'neutral' },
      { speaker: 'wren', text: 'He said one day I’d help him light all the lamps in the world. I didn’t want to.', pose: 'stand', mood: 'scared' },

      {
        speaker: 'narrator',
        text: 'Past the cell, one more stair climbs up into the dark and ends at a trapdoor, bolted from above. Through the boards you can hear the town waking: carts, voices, and very close, the creak of shutters going up on a market stall.',
        cast: ['hero', 'tamsin'],
      },
    ],
    choice: {
      prompt: 'The last stair leads up into the town. What do you do?',
      options: [
        {
          id: 'watch',
          label: 'Leave a watch on the stair, and see who comes down',
          effects: { trust: 1 },
          develops: [{ who: 'wren', learn: 'wren-watch' }],
          outcome: 'You left a watch on the stair under the town, to see who came down it.',
          replies: [
            { speaker: 'hero', text: 'Nobody touches the trapdoor. We leave two of ours in the dark, and we see who comes down for the boy.', cast: ['hero', 'tamsin'], pose: 'point', mood: 'stern' },
            { speaker: 'tamsin', text: 'And when they find the cell empty?', pose: 'think', mood: 'scared' },
            { speaker: 'hero', text: 'Then they’ll know we’re coming. Let them.', pose: 'fist', mood: 'angry' },
          ],
        },
        {
          id: 'seal',
          label: 'Seal the tunnels and get Wren out',
          effects: { mercy: 1 },
          develops: [{ who: 'wren', learn: 'wren-seal' }],
          outcome: 'You sealed the tunnels under the town and got Wren out.',
          replies: [
            { speaker: 'hero', text: 'Bring the roof down behind us. Nobody else gets locked away down here.', cast: ['hero', 'tamsin', 'wren'], pose: 'point', mood: 'stern' },
            { speaker: 'wren', text: 'Can we go up now? I want to see the sky.', pose: 'think', mood: 'happy' },
          ],
        },
        {
          id: 'burn',
          label: 'Burn the oil stores',
          effects: { mercy: -1 },
          develops: [{ who: 'wren', learn: 'wren-burn' }],
          outcome: 'You set the everlasting oil under the town alight.',
          replies: [
            { speaker: 'hero', text: 'Burn it. Every barrel. Let him see what it costs him.', cast: ['hero', 'tamsin'], pose: 'point', mood: 'angry' },
            { speaker: 'narrator', text: 'The oil catches, and does not go out. For a week afterwards, the cobbles in the market are warm to stand on, and nobody in town can say why.' },
          ],
        },
      ],
    },
    closing: [
      { speaker: 'narrator', text: 'You come up into the morning market with Wren holding your hand.', scene: 'market', cast: [] },
      { speaker: 'wick', text: 'My friend! And who’s this little one? Hungry, I expect. Here, a toffee, on the house. Every child should have something sweet.' },
      { speaker: 'narrator', text: 'Wren won’t take it. He holds onto your sleeve all the way back to camp, and when you ask him why, he won’t say.' },
    ],
    summary:
      'Under the Lamplighters’ gatehouse, tunnels lit by lamps that never go out led down to a cell, and Wren: nine years old, thin but kept fed, whittling a wooden bird for his grandpa. He said the man who visited wore gloves even indoors and always brought toffee. A last stair climbed to a trapdoor under the market.',
    mothClues: [
      'Kept Wren in a cell in the tunnels under the town, tended by the Lamplighters.',
      'Hoards enough everlasting oil to light a kingdom for a hundred years.',
      'Visits his prisoners himself, gloved even indoors, and brings sweets.',
    ],
    develops: [
      { who: 'wren', standing: 'ally', learn: 'wren-bird' },
      { who: 'wren', learn: 'wren-visitor' },
      { who: 'holt', stage: 9 },
    ],
  },
  {
    id: 'the-moths-name',
    act: 3,
    number: 10,
    title: 'The Moth’s Name',
    unlockedBy: 'counting-house',
    opening: [
      {
        speaker: 'narrator',
        text: 'The Counting House falls in an afternoon. In its vaults: long rows of desks, ink still wet, and sacks of letters sealed with a wax moth, waiting to go out.',
        scene: 'fort-cellar',
        cast: [],
      },
      { speaker: 'narrator', text: 'The clerks are not soldiers. They put down their pens and put up their hands.' },
      { speaker: 'hero', text: 'Who do you write for?', cast: ['hero', 'tamsin'], pose: 'point', mood: 'stern' },
      {
        speaker: 'narrator',
        text: 'The oldest clerk shakes his head. “We never saw him. Every night a draft came down in his own hand, and we copied it out a hundred times, in that same hand, so nobody could tell his letters from ours. He was very particular about that.”',
      },
      {
        speaker: 'narrator',
        text: 'He hands you a draft. Neat. Practised. Every letter you have ever opened, from the Baron’s to the page in the Salt Road strongbox, was a copy of this.',
      },
      { speaker: 'tamsin', text: 'I know this writing. I’ve seen it. Not on a letter. Somewhere… friendly.', pose: 'think', mood: 'surprised' },
      { speaker: 'hero', text: 'On a little card. Propped up on a stall. “For you, my friend: the old price.”', pose: 'recoil', mood: 'scared' },

      {
        speaker: 'narrator',
        text: 'Your watchers on the stair come back at dawn, white-faced. A man came down in the night, they say. Gloves. A lamp. He stood in the empty cell a long time. Then he laughed: a dry little laugh, like paper burning. And he went back up through the trapdoor, into the back of a market stall.',
        when: { who: 'wren', knows: 'wren-watch' },
        scene: 'market',
        cast: [],
      },
      {
        speaker: 'narrator',
        text: 'You walk the market at first light. The cobbles are cold everywhere but one place, where the oil you burned under the town is still burning beneath the stones: right under one stall.',
        when: { who: 'wren', knows: 'wren-burn' },
        scene: 'market',
        cast: [],
      },
      {
        speaker: 'narrator',
        text: 'You walk the market at first light, with Wren holding your hand.',
        when: { who: 'wren', knows: 'wren-seal' },
        scene: 'market',
        cast: [],
      },
      {
        speaker: 'narrator',
        text: 'Morwen opens her jar in the middle of the square. Every moth flies straight to one stall, and beats against one lantern.',
        when: { who: 'morwen', standing: ['ally'] },
        scene: 'market',
        cast: ['hero', 'morwen'],
      },
      { speaker: 'morwen', text: 'They always fly toward town, I said. I never thought to ask which light.', when: { who: 'morwen', standing: ['ally'] }, pose: 'despair', mood: 'crying' },
      { speaker: 'narrator', text: 'Wren stops dead. His hand tightens on yours, and he will not take one step closer to the stall.', scene: 'market', cast: ['hero', 'wren'] },
      { speaker: 'wren', text: 'Gloves. He’s wearing the gloves.', pose: 'recoil', mood: 'scared' },

      { speaker: 'narrator', text: 'And all at once you remember everything.', cast: [] },
      { speaker: 'narrator', text: 'A dry little laugh, like paper burning. A soft-voiced trader who bought a dead man’s coin, and paid in fresh gold. “He comes himself, sometimes. Always at night. Always carrying a light.”' },
      { speaker: 'narrator', text: 'A merchant who said gold was suddenly scarce, the week you took the mint. Who was nearly out of oil, the week the caravans were late. Who offered a frightened boy a toffee.' },
      {
        speaker: 'narrator',
        text: 'And long before any of it: a soft-spoken moneylender in fine gloves, who was very kind about it, right up until the end.',
        when: { who: 'aldric', knows: 'aldric-debts' },
      },
      {
        speaker: 'narrator',
        text: 'And long before any of it: “Hungry again, little sparrow? Hands in your own pockets, mind, and we’ll always be friends.” His till was always locked.',
        when: { who: 'mags', knows: 'mags-orphans' },
      },
      {
        speaker: 'narrator',
        text: 'And long before any of it: the night your light filled the hill, a lantern lifted in a window far below, held very still, and put out. As if someone had found what he was looking for.',
        when: { who: 'ysolde', knows: 'ysolde-gift' },
      },
      {
        speaker: 'narrator',
        text: 'And long before any of it, under a dead god’s skull: “Today it feels afraid,” Sister Ione said. “Afraid of a light, in a town far from here.”',
        when: { who: 'ione', knows: 'ione-voice' },
      },

      { speaker: 'narrator', text: 'The stall is open, as it always is. The lantern is lit. He is waiting for you.', scene: 'market', cast: ['hero'] },
      { speaker: 'wick', text: 'My friend. You look as if you’ve seen a ghost. …No. You look as if you’ve read one.' },
      { speaker: 'wick', text: 'I did wonder which clue it would be. I left you so many. I’m afraid I’m very fond of you, you see. I wanted you to get there.' },
      { speaker: 'hero', text: 'You. You’re the Moth.', pose: 'recoil', mood: 'angry' },
      { speaker: 'wick', text: 'Such a small name for it. I sell light, my friend. That’s all I have ever done. I only make sure the world stays dark enough to need it.' },
      {
        speaker: 'wick',
        text: 'Every war you fought, I armed both sides. Every lord you beat bought from me first. And you: every potion, every lantern, every sword on your belt. You have been my very best customer, since the start.',
      },
    ],
    choice: {
      prompt: 'Wick smiles at you across the counter. What do you do?',
      options: [
        {
          id: 'why',
          label: 'Ask him why',
          effects: { trust: 1 },
          outcome: 'You asked Wick why, and he told you.',
          replies: [
            { speaker: 'hero', text: 'Why? You gave me toffee. You remembered my streaks. Why?', cast: ['hero'], pose: 'despair', mood: 'crying' },
            {
              speaker: 'wick',
              text: 'Because the old king paid me to keep the roads dangerous, and then one day he couldn’t pay any more. So I found a better customer. Everyone. And because I meant the toffee. All of it. That’s the part you won’t believe.',
            },
          ],
        },
        {
          id: 'strike',
          label: 'Draw your sword',
          effects: { mercy: -1 },
          outcome: 'You drew your sword on Wick across his own counter.',
          replies: [
            { speaker: 'hero', text: 'No more talking.', cast: ['hero'], pose: 'fist', mood: 'angry' },
            { speaker: 'wick', text: 'Oh, my friend. Not here. Not in front of the customers.' },
          ],
        },
        {
          id: 'vow',
          label: 'Tell him you’re coming for him',
          effects: { mercy: 1 },
          outcome: 'You told Wick you were coming for him.',
          replies: [
            { speaker: 'hero', text: 'Run, then. Wherever you go, I’m coming for you.', cast: ['hero'], pose: 'point', mood: 'stern' },
            { speaker: 'wick', text: 'I’d be disappointed if you didn’t. Come to the Lantern Citadel. Bring your friends. I’ll leave a light on.' },
          ],
        },
      ],
    },
    closing: [
      { speaker: 'narrator', text: 'He blows out his lantern. When your eyes adjust to the morning, the stall is empty, and the trapdoor behind it is swinging on its hinges.', scene: 'market', cast: [] },
      { speaker: 'narrator', text: 'Pinned to the counter is one last little card, in that neat, practised hand: “Closed for the season. The old price still stands, my friend.”' },
      { speaker: 'narrator', text: 'That night, far to the north, on a crag nobody climbs, a light comes on in a tower that was dark the night before.' },
    ],
    summary:
      'The Counting House’s clerks had copied every one of the Moth’s letters from his own drafts, in a neat, practised hand you had seen every day: on the little price cards at Wick’s stall. Every clue came back at once, and Wick was waiting for you, lantern lit. He had armed every side of every war, and sold you every potion and sword you own.',
    mothClues: [
      'Is Wick, the friendly lantern merchant. Every clue was his: the gloves, the toffee, the laugh like paper burning, the light carried at night.',
      'Armed both sides of every war you fought, and sold you your own gear.',
      'Waits for you in the Lantern Citadel, far to the north, with a light left on.',
    ],
    develops: [
      { who: 'wick', standing: 'free', learn: 'wick-moth' },
      { who: 'wick', learn: 'wick-hand' },
    ],
  },
  {
    id: 'the-last-night',
    act: 3,
    number: 10,
    title: 'The Last Night',
    interlude: true,
    streakNeeded: 24,
    opening: [
      {
        speaker: 'narrator',
        text: 'The army camps at the foot of the crag. Far above, the Lantern Citadel burns against the night like a second moon. Tomorrow you climb. Tonight, nobody in the camp can sleep.',
        scene: 'camp-night',
        cast: [],
      },

      { speaker: 'narrator', text: 'Holt sits by the fire with Wren asleep against his side, the boy’s finished wooden bird in his fist.', when: { who: 'holt', standing: ['ally', 'free'] }, cast: ['hero', 'holt'], poses: { holt: 'think' } },
      { speaker: 'holt', text: 'Forty years I’ve smoked this pipe before every battle, Captain. Tonight I don’t want to. Tonight I want to remember all of it.', when: { who: 'holt', standing: ['ally', 'free'] }, pose: 'talk', mood: 'sad' },
      { speaker: 'narrator', text: 'He knocks the ashes out against his boot and puts the pipe away, cold, for the first time since you’ve known him.', when: { who: 'holt', standing: ['ally', 'free'] } },
      { speaker: 'holt', text: 'One thing more. Whatever happens up there: thank you. I’ve been counting the wrong things my whole life.', when: { who: 'holt', standing: ['ally', 'free'] }, pose: 'salute', mood: 'crying' },

      { speaker: 'narrator', text: 'You go to the cart where Holt sits in his chains. He looks up before you reach him.', when: { who: 'holt', standing: ['prisoner'] }, cast: ['hero', 'holt'], poses: { holt: 'bound' } },
      { speaker: 'holt', text: 'Let me come, Captain. Chained to a cart, at the back, I don’t care. I know how he thinks. I counted for him long enough.', when: { who: 'holt', standing: ['prisoner'] }, pose: 'bound', mood: 'sad' },

      { speaker: 'narrator', text: 'Brannoc is sitting on an upturned shield, flipping his old coin, catching it, and not looking at how it landed.', when: { who: 'brannoc', standing: ['ally'] }, cast: ['hero', 'brannoc'] },
      { speaker: 'brannoc', text: 'Twenty years ago I marched under a king the Moth was paying. Tomorrow I march on the Moth himself. Funny old world, Captain. I like this end of it better.', when: { who: 'brannoc', standing: ['ally'] }, pose: 'shrug', mood: 'smirk' },

      { speaker: 'gorrak', text: 'Gorrak has eaten three suppers! A warrior should never die hungry. Gorrak does not plan to die at all, but just in case.', when: { who: 'gorrak', standing: ['ally'] }, cast: ['hero', 'gorrak'], pose: 'cheer', mood: 'laughing' },

      { speaker: 'narrator', text: 'Morwen is standing at the edge of the camp with her jar open. One by one, the moths climb out, circle her hand, and fly up toward the citadel’s light.', when: { who: 'morwen', standing: ['ally'] }, cast: ['hero', 'morwen'] },
      { speaker: 'morwen', text: 'I don’t need them to show me where he is any more. They can go home. So can I, after tomorrow. If there’s a home to go to.', when: { who: 'morwen', standing: ['ally'] }, pose: 'think', mood: 'sad' },

      { speaker: 'tamsin', text: 'I’ve rolled enough bandages for an army. Which is good, because I have one.', cast: ['hero', 'tamsin'], pose: 'shrug', mood: 'smirk' },
      { speaker: 'tamsin', text: 'If I lose anyone tomorrow, I’ll need a lot more stars. Don’t make me name one after you.', pose: 'hand-on-heart', mood: 'sad' },

      { speaker: 'narrator', text: 'Wren pads up to you in a blanket much too big for him, and holds something out.', when: { who: 'wren', standing: ['ally'] }, cast: ['hero', 'wren'] },
      { speaker: 'wren', text: 'I made another bird. For you. Grandpa says birds come home. So you have to come home.', when: { who: 'wren', standing: ['ally'] }, pose: 'offer', mood: 'happy' },

      { speaker: 'narrator', text: 'And then, when the fire burns low, there is one more person you want to see before the morning.', cast: [] },
      { speaker: 'narrator', text: 'Morwen is still at the edge of the camp, watching the last moth go.', when: { who: 'morwen', knows: 'morwen-fair' }, cast: ['hero', 'morwen'] },
      { speaker: 'morwen', text: 'Couldn’t sleep either, conqueror?', when: { who: 'morwen', knows: 'morwen-fair' }, pose: 'stand', mood: 'blush' },
      { speaker: 'narrator', text: 'Brannoc has stopped flipping his coin. He’s just holding it.', when: { who: 'brannoc', knows: 'brannoc-fair' }, cast: ['hero', 'brannoc'] },
      { speaker: 'brannoc', text: 'Captain. Was hoping you’d come by. Wasn’t going to flip for it.', when: { who: 'brannoc', knows: 'brannoc-fair' }, pose: 'stand', mood: 'blush' },
      { speaker: 'narrator', text: 'Tamsin is sitting on the steps of the supply cart, looking at the stars, the way she did under the god’s ribs.', when: { who: 'tamsin', knows: 'tamsin-fair' }, cast: ['hero', 'tamsin'] },
      { speaker: 'tamsin', text: 'Oh. It’s you. Good. I was hoping it would be you.', when: { who: 'tamsin', knows: 'tamsin-fair' }, pose: 'stand', mood: 'blush' },
    ],
    choice: {
      prompt: 'On the last night before the battle, what do you say?',
      options: [
        {
          id: 'morwen-love',
          label: '“I love you, Morwen.”',
          when: { who: 'morwen', knows: 'morwen-fair' },
          effects: {},
          outcome: 'On the last night, you told Morwen you loved her.',
          develops: [{ who: 'morwen', romance: 3, bond: 1 }],
          replies: [
            { speaker: 'hero', text: 'Whatever happens up there, I love you, Morwen. I wanted you to know before.', cast: ['hero', 'morwen'], pose: 'hand-on-heart', mood: 'blush', shot: 'close-up' },
            ...MORWEN_LOVES_YOU_TOO,
          ],
        },
        {
          id: 'morwen-flowers',
          label: '“When this is over, we’ll plant flowers in your fen.”',
          when: { who: 'morwen', knows: 'morwen-fair' },
          effects: { mercy: 1 },
          outcome: 'On the last night, you promised Morwen flowers in her fen when it was over, and told her you loved her.',
          develops: [{ who: 'morwen', romance: 3, bond: 1 }],
          replies: [
            { speaker: 'hero', text: 'When this is over, we’ll go back to the fen. We’ll plant flowers on the ashes.', cast: ['hero', 'morwen'], pose: 'offer', mood: 'happy' },
            { speaker: 'morwen', text: 'Flowers. In the fen. …Yellow ones. I’ll hold you to that, conqueror.', pose: 'stand', mood: 'blush' },
            { speaker: 'hero', text: 'You’ll have to be there to hold me to it. Because I love you, Morwen.', pose: 'hand-on-heart', mood: 'blush', shot: 'close-up' },
            ...MORWEN_LOVES_YOU_TOO,
          ],
        },
        {
          id: 'morwen-safe',
          label: '“Stay back tomorrow. I need you safe.”',
          when: { who: 'morwen', knows: 'morwen-fair' },
          effects: {},
          outcome: 'On the last night, you asked Morwen to stay behind the lines, and told her you loved her.',
          develops: [{ who: 'morwen', romance: 3, bond: 1 }],
          replies: [
            { speaker: 'hero', text: 'Stay back from the walls tomorrow. Please. I need you safe.', cast: ['hero', 'morwen'], pose: 'talk', mood: 'sad' },
            { speaker: 'morwen', text: 'He burned my home. I’ll be on the walls before you are. But it’s sweet that you asked.', pose: 'arms-crossed', mood: 'smirk' },
            { speaker: 'hero', text: 'It isn’t sweet. I asked because I love you, Morwen.', pose: 'hand-on-heart', mood: 'blush', shot: 'close-up' },
            ...MORWEN_LOVES_YOU_TOO,
          ],
        },
        {
          id: 'brannoc-love',
          label: '“I love you, Brannoc.”',
          when: { who: 'brannoc', knows: 'brannoc-fair' },
          effects: {},
          outcome: 'On the last night, you told Brannoc you loved him.',
          develops: [{ who: 'brannoc', romance: 3, bond: 1 }],
          replies: [
            { speaker: 'hero', text: 'I love you, Brannoc. No coin. No odds. Just that.', cast: ['hero', 'brannoc'], pose: 'hand-on-heart', mood: 'blush', shot: 'close-up' },
            ...BRANNOC_LOVES_YOU_TOO,
          ],
        },
        {
          id: 'brannoc-bet',
          label: '“Bet you we both walk out of there.”',
          when: { who: 'brannoc', knows: 'brannoc-fair' },
          effects: { trust: 1 },
          outcome: 'On the last night, you bet Brannoc you would both walk out of the citadel, and told him you loved him.',
          develops: [{ who: 'brannoc', romance: 3, bond: 1 }],
          replies: [
            { speaker: 'hero', text: 'I’ll bet you. Both of us walk out of that citadel tomorrow.', cast: ['hero', 'brannoc'], pose: 'offer', mood: 'smirk' },
            { speaker: 'brannoc', text: 'What are the stakes? …No, don’t tell me. I’ll pay up either way.', pose: 'shrug', mood: 'laughing' },
            { speaker: 'hero', text: 'The stakes are that I love you, Brannoc. That’s the whole bet.', pose: 'hand-on-heart', mood: 'blush', shot: 'close-up' },
            ...BRANNOC_LOVES_YOU_TOO,
          ],
        },
        {
          id: 'brannoc-coin',
          label: 'Give him back his coin',
          when: { who: 'brannoc', knows: 'brannoc-fair' },
          effects: { mercy: 1 },
          outcome: 'On the last night, you gave Brannoc back his old coin, and told him you loved him.',
          develops: [{ who: 'brannoc', romance: 3, bond: 1 }],
          replies: [
            { speaker: 'hero', text: 'Keep it with you tomorrow. For luck.', cast: ['hero', 'brannoc'], pose: 'offer', mood: 'happy' },
            { speaker: 'brannoc', text: 'Heads, we win. Tails, we win anyway. That’s how I flip it now, Captain.', pose: 'hand-on-heart', mood: 'happy' },
            { speaker: 'hero', text: 'Whichever way it lands, Brannoc, I love you.', pose: 'hand-on-heart', mood: 'blush', shot: 'close-up' },
            ...BRANNOC_LOVES_YOU_TOO,
          ],
        },
        {
          id: 'tamsin-love',
          label: '“I love you, Tamsin.”',
          when: { who: 'tamsin', knows: 'tamsin-fair' },
          effects: {},
          outcome: 'On the last night, you told Tamsin you loved her.',
          develops: [{ who: 'tamsin', romance: 3, bond: 1 }],
          replies: [
            { speaker: 'hero', text: 'I love you, Tamsin. I should have said it at the fair.', cast: ['hero', 'tamsin'], pose: 'hand-on-heart', mood: 'blush', shot: 'close-up' },
            ...TAMSIN_LOVES_YOU_TOO,
          ],
        },
        {
          id: 'tamsin-duck',
          label: '“I promise I’ll duck.”',
          when: { who: 'tamsin', knows: 'tamsin-fair' },
          effects: { trust: 1 },
          outcome: 'On the last night, you promised Tamsin you would duck, and told her you loved her.',
          develops: [{ who: 'tamsin', romance: 3, bond: 1 }],
          replies: [
            { speaker: 'hero', text: 'I’ll duck. Every time. I promise.', cast: ['hero', 'tamsin'], pose: 'salute', mood: 'smirk' },
            { speaker: 'tamsin', text: 'Good. Because I am not naming a star after you. I refuse.', pose: 'arms-crossed', mood: 'laughing' },
            { speaker: 'hero', text: 'Good. I’d rather stay down here with you. I love you, Tamsin.', pose: 'hand-on-heart', mood: 'blush', shot: 'close-up' },
            ...TAMSIN_LOVES_YOU_TOO,
          ],
        },
        {
          id: 'tamsin-stay',
          label: '“Stay at camp tomorrow, where it’s safe.”',
          when: { who: 'tamsin', knows: 'tamsin-fair' },
          effects: {},
          outcome: 'On the last night, you asked Tamsin to stay at camp, and told her you loved her.',
          develops: [{ who: 'tamsin', romance: 3, bond: 1 }],
          replies: [
            { speaker: 'hero', text: 'Stay here tomorrow, with the wounded. Where it’s safe.', cast: ['hero', 'tamsin'], pose: 'talk', mood: 'sad' },
            { speaker: 'tamsin', text: 'The wounded will be up on that crag, so that’s where I’ll be. Nice try.', pose: 'arms-crossed', mood: 'stern' },
            { speaker: 'hero', text: 'It wasn’t a trick. I asked because I love you, Tamsin.', pose: 'hand-on-heart', mood: 'blush', shot: 'close-up' },
            ...TAMSIN_LOVES_YOU_TOO,
          ],
        },
        {
          id: 'alone',
          label: 'Sit by the fire alone, and watch the citadel',
          effects: {},
          outcome: 'On the last night, you sat by the fire alone and watched the citadel.',
          replies: [{ speaker: 'narrator', text: 'You sit by the fire until it burns out, watching the light on the crag. It never flickers once.', cast: ['hero'] }],
        },
      ],
    },
    closing: [
      { speaker: 'narrator', text: 'Before dawn, the whole army is awake, and nobody has to be told why.', scene: 'camp-night', cast: [] },
      { speaker: 'narrator', text: 'In the first grey light, you march north, up the crag, toward the light that never goes out.' },
    ],
    summary: 'On the last night before the Lantern Citadel, nobody in the camp could sleep. Your companions came to you one by one, and at the very end there was one more person you wanted to see.',
  },  {
    id: 'the-lantern-citadel',
    act: 3,
    number: 11,
    title: 'The Lantern Citadel',
    unlockedBy: 'lantern-citadel',
    opening: [
      {
        speaker: 'narrator',
        text: 'The Lantern Citadel stands on the crag as if it grew there: black walls, a thousand lit windows, and at its heart a tower crowned with one great lantern. Rivers of everlasting oil burn down the rock on every side.',
        scene: 'lantern-citadel',
        cast: [],
      },
      { speaker: 'narrator', text: 'Its gate is the only way in. It is shut, and every lamp on the wall is turned toward the path.' },

      { speaker: 'holt', text: 'Leave the gate to me, Captain. Once it’s open, it stays open. I owe you one gate.', when: { who: 'holt', knows: 'holt-forgiven' }, cast: ['hero', 'holt'], pose: 'salute', mood: 'stern' },
      { speaker: 'narrator', text: 'He goes up the path alone in the dark, and the gate swings open without a sound. A good gate opens quiet. All through the fighting, Holt holds it, and it never closes.', when: { who: 'holt', knows: 'holt-forgiven' } },

      {
        speaker: 'narrator',
        text: 'On the walls, every guard in the citadel is massed on the north side. Thirty-two sentries, changed at moonrise, north side weakest: the last thing Holt ever counted for the Moth was a lie. You go in by the south.',
        when: { who: 'holt', knows: 'holt-double' },
        cast: ['hero', 'holt'],
      },
      { speaker: 'holt', text: 'He believed me, Captain. To the very end, he believed his Counter.', when: { who: 'holt', knows: 'holt-double' }, pose: 'shrug', mood: 'smirk' },

      { speaker: 'narrator', text: 'Halfway up the path, a rope drops from the wall in front of you. Holt’s face looks down from the battlements. He climbed it alone, in the night, with a dagger in his teeth.', when: { who: 'holt', knows: 'holt-exiled' }, cast: ['hero', 'holt'] },
      { speaker: 'holt', text: 'Gate’s open, Captain. Don’t say anything. I know.', when: { who: 'holt', knows: 'holt-exiled' }, pose: 'point', mood: 'smirk' },

      { speaker: 'narrator', text: 'You take the gate the hard way: three assaults and a battering ram, up a path lit like a stage. It holds until noon.', when: { who: 'holt', knows: 'holt-chained' }, cast: ['hero', 'tamsin'] },

      { speaker: 'narrator', text: 'Brannoc’s scouts find a drain under the east wall, and come up inside the courtyard before the guards know they’re there.', when: { who: 'brannoc', standing: ['ally'] }, cast: ['hero', 'brannoc'] },
      { speaker: 'brannoc', text: 'Turns out a man who’s robbed a lot of forts knows where they’re weakest. Who knew?', when: { who: 'brannoc', standing: ['ally'] }, pose: 'shrug', mood: 'laughing' },
      { speaker: 'gorrak', text: 'GORRAK! GORRAK IS HERE! TELL YOUR MOTH THAT GORRAK HAS COME FOR HIS GOLD BACK!', when: { who: 'gorrak', standing: ['ally'] }, cast: ['hero', 'gorrak'], pose: 'fist', mood: 'laughing' },
      {
        speaker: 'narrator',
        text: 'Morwen kneels at the head of a river of burning oil, and turns it with her hands. It climbs the wall, and pours through the windows of the man who made it. Fire that never goes out.',
        when: { who: 'morwen', standing: ['ally'] },
        cast: ['hero', 'morwen'],
        poses: { morwen: 'kneel' },
      },
      { speaker: 'morwen', text: 'That’s for the fen.', when: { who: 'morwen', standing: ['ally'] }, pose: 'point', mood: 'angry' },
      { speaker: 'tamsin', text: 'Keep going. I’ll keep them alive behind you. Duck!', cast: ['hero', 'tamsin'], pose: 'point', mood: 'stern' },

      {
        speaker: 'narrator',
        text: 'Inside, the citadel is one great hall going up and up: a spiral stair, and from every height hang lanterns on chains, hundreds of them. In every one, a moth beats against the glass.',
        scene: 'lantern-hall',
        cast: ['hero'],
      },
      { speaker: 'wick', text: 'My friend! You came. And you brought everyone. I did say to, didn’t I?' },
      { speaker: 'narrator', text: 'His voice comes from everywhere at once, and from very high up.' },
      { speaker: 'wick', text: 'Do you like them? Every one of these moths flew to my light of its own free will. Nobody made them. That’s the trick of it.' },
      { speaker: 'narrator', text: 'Then every lantern in the hall goes out at once. In the dark: a cry, running feet on the stair, a door slamming far above. When the lanterns relight, one of you is gone.' },
      { speaker: 'narrator', text: 'Morwen is gone. Her empty jar lies on the bottom step.', when: { who: 'morwen', knows: 'morwen-fair' } },
      { speaker: 'narrator', text: 'Brannoc is gone. His old coin is spinning on the flagstones, still spinning.', when: { who: 'brannoc', knows: 'brannoc-fair' } },
      { speaker: 'narrator', text: 'Tamsin is gone. Her satchel has spilled, and bandages are unrolling down the steps.', when: { who: 'tamsin', knows: 'tamsin-fair' } },
      { speaker: 'wick', text: 'Come up, my friend. All the way to the top. Alone, I think. We have business, you and I, and I would hate for anyone else to get hurt.' },
    ],
    choice: {
      prompt: 'How do you climb to the top of the tower?',
      options: [
        {
          id: 'alone',
          label: 'Go up alone, as he asks',
          effects: { trust: 1 },
          outcome: 'You climbed the Lantern Citadel’s tower alone, as Wick asked.',
          replies: [
            { speaker: 'hero', text: 'Stay here. All of you. He wants me, and he’s going to get me.', cast: ['hero', 'tamsin'], pose: 'arms-crossed', mood: 'stern' },
            { speaker: 'narrator', text: 'Nobody argues. Somehow that is the worst part. You climb, and the lanterns light ahead of you one at a time, as if he is walking you up the stairs himself.', cast: ['hero'] },
          ],
        },
        {
          id: 'together',
          label: 'Bring your whole army up the stair',
          effects: { mercy: -1 },
          outcome: 'You brought your whole army up the Lantern Citadel’s tower.',
          replies: [
            { speaker: 'hero', text: 'We go up together. Every one of us. Every step.', cast: ['hero', 'tamsin'], pose: 'point', mood: 'angry' },
            { speaker: 'wick', text: 'Oh, my friend. You have learned nothing from me at all. I find I’m rather proud of you.' },
          ],
        },
        {
          id: 'climbers',
          label: 'Go up alone, with climbers scaling the outside of the tower',
          effects: { trust: 1, mercy: -1 },
          outcome: 'You climbed the tower alone, while your best climbers scaled its outside in the dark.',
          replies: [
            { speaker: 'hero', text: 'I’ll go up the stair, where he can see me. You go up the outside, where he can’t.', cast: ['hero', 'tamsin'], pose: 'think', mood: 'smirk' },
            { speaker: 'narrator', text: 'Out of the corner of your eye, through a window, you see a rope go taut against the black stone.', cast: ['hero'] },
          ],
        },
      ],
    },
    closing: [
      { speaker: 'narrator', text: 'At the top of the stair there is a single door, with light under it. You knock, because it seems like the kind of house where you knock.', scene: 'lantern-hall', cast: ['hero'] },
      { speaker: 'wick', text: 'Come in, my friend. The door’s open. It always was.' },
    ],
    summary:
      'You stormed the Lantern Citadel, a black fortress on a crag with rivers of burning oil running down the rock. Inside, a hall of a thousand lanterns, a moth in each. Every lantern went out at once, and when they relit, the one you had taken to the Harvest Fair was gone, up the tower. Wick told you to come to the top, alone.',
    mothClues: ['Keeps a moth in every lantern of his citadel. Every one, he says, came to his light of its own free will.'],
  },

  {
    id: 'the-ultimatum',
    act: 3,
    number: 12,
    title: 'The Ultimatum',
    opening: [
      {
        speaker: 'narrator',
        text: 'The room at the top of the tower is small and warm, and it smells of toffee and lamp oil. It looks exactly like the back of his stall.',
        scene: 'lantern-hall',
        cast: ['hero'],
      },
      { speaker: 'narrator', text: 'Behind a little wooden counter stands Wick, gloved hands folded, his hood lit from below by one lantern. In front of him lie four price cards, face down, in that neat, practised hand.', cast: ['hero', 'wick'] },

      { speaker: 'narrator', text: 'Morwen sits by the window, bound to her chair with lantern chain. Below the window, the rivers of everlasting oil have turned. They run straight down the crag, toward your army’s camp.', when: { who: 'morwen', knows: 'morwen-fair' }, cast: ['hero', 'morwen', 'wick'], poses: { morwen: 'bound' } },
      { speaker: 'morwen', text: 'Don’t you dare do what he says, conqueror. Not for me.', when: { who: 'morwen', knows: 'morwen-fair' }, mood: 'angry' },
      { speaker: 'narrator', text: 'Brannoc sits by the window, bound to his chair with lantern chain. Below the window, the rivers of everlasting oil have turned. They run straight down the crag, toward your army’s camp.', when: { who: 'brannoc', knows: 'brannoc-fair' }, cast: ['hero', 'brannoc', 'wick'], poses: { brannoc: 'bound' } },
      { speaker: 'brannoc', text: 'He took my coin, Captain. Of everything. My coin.', when: { who: 'brannoc', knows: 'brannoc-fair' }, mood: 'smirk' },
      { speaker: 'narrator', text: 'Tamsin sits by the window, bound to her chair with lantern chain. Below the window, the rivers of everlasting oil have turned. They run straight down the crag, toward your army’s camp.', when: { who: 'tamsin', knows: 'tamsin-fair' }, cast: ['hero', 'tamsin', 'wick'], poses: { tamsin: 'bound' } },
      { speaker: 'tamsin', text: 'For the record, I ducked. It didn’t help.', when: { who: 'tamsin', knows: 'tamsin-fair' }, mood: 'stern' },

      { speaker: 'wick', text: 'My friend. Toffee? …No. I didn’t think so. You always did read the label first.' },
      { speaker: 'wick', text: 'You found every clue I left you. The gloves, the toffee, the little moths. I’m so proud of you. Now, business. I have always given you a fair price, haven’t I?' },
      { speaker: 'narrator', text: 'He turns the cards over, one at a time.' },
      { speaker: 'wick', text: 'One. Let me go. I walk down my little stair, the oil stops running, and everyone you love goes home tonight. You’ll never see me again. Probably.' },
      { speaker: 'wick', text: 'Two. The old price. It still stands, my friend; I did write it down. Everything you’ve built: every coin, every stone of your kingdom. Pay it, and I put out every fire and leave this land for good.' },
      { speaker: 'wick', text: 'Three. Take my place. Somebody has to keep the light, and I’m tired, and you’re so very good at this. I’d teach you everything.' },
      { speaker: 'wick', text: 'Or four. Put out my light yourself. But nobody comes back down from that the same, my friend. Not even you.' },
      { speaker: 'narrator', text: 'Far below, the first of the burning oil reaches the foot of the crag.' },
    ],
    choice: {
      prompt: 'Wick’s four prices lie on the counter. Which do you pay?',
      options: [
        {
          id: 'let-go',
          label: 'Let him go, and save everyone',
          effects: { mercy: 1 },
          outcome: 'You let Wick go, and the oil stopped running before it reached your camp.',
          develops: [{ who: 'wick', standing: 'free', learn: 'wick-let-go' }],
          replies: [
            { speaker: 'hero', text: 'Go. Take your stair. Just stop the oil.', cast: ['hero', 'wick'], pose: 'point', mood: 'stern' },
            { speaker: 'wick', text: 'A fine bargain. Everybody lives, and nobody wins. Those are my favourite kind.' },
            { speaker: 'narrator', text: 'He lifts his lantern from the counter and blows it out. In the dark, far below, the rivers of fire stop running.' },
            { speaker: 'narrator', text: 'When your eyes adjust, the counter is bare, and the trapdoor behind it is swinging on its hinges. Just like last time.', cast: ['hero'] },
          ],
        },
        {
          id: 'pay',
          label: 'Pay the old price: everything you’ve built',
          effects: { mercy: 1, trust: 1 },
          warning: 'This really takes every coin you have and every building in your kingdom, and it can’t be undone. Your pets, gear, room, level and streak stay.',
          outcome: 'You paid Wick’s old price: every coin you had, and every stone of your kingdom.',
          develops: [{ who: 'wick', standing: 'free', learn: 'wick-paid' }],
          replies: [
            { speaker: 'hero', text: 'Take it. All of it. The coins, the walls, the towers. I can build again.', cast: ['hero', 'wick'], pose: 'offer', mood: 'stern' },
            { speaker: 'wick', text: 'Oh, my friend. You really can, can’t you. That’s the one thing about you I never understood.' },
            { speaker: 'narrator', text: 'He sweeps the four cards into his satchel. Far away, in your kingdom, every building goes dark at once, and your purse is suddenly very light.' },
            { speaker: 'wick', text: 'Paid in full. Every coin finds its way home eventually.' },
            { speaker: 'narrator', text: 'He blows out his lantern. The rivers of fire stop. When the room is lit again, he is gone.', cast: ['hero'] },
          ],
        },
        {
          id: 'take-place',
          label: 'Take his place behind the counter',
          effects: { trust: -1 },
          outcome: 'You took Wick’s place, and his light, and the stall in the market.',
          develops: [{ who: 'wick', standing: 'free', learn: 'wick-teacher' }],
          replies: [
            { speaker: 'hero', text: 'Fine. I’ll keep your light. But I keep it my way.', cast: ['hero', 'wick'], pose: 'arms-crossed', mood: 'stern' },
            { speaker: 'wick', text: 'Your way. Of course. That’s what I said too, a long time ago, to the merchant before me.' },
            { speaker: 'narrator', text: 'He takes off his gloves, finger by finger, and holds them out to you. The hands underneath are perfectly ordinary.' },
            { speaker: 'wick', text: 'Rule one: be kind to every customer. Rule two: never stop being kind. The rest I’ll teach you as we go.' },
            { speaker: 'narrator', text: 'You put on the gloves. When you look up, he is gone, and only his voice is left, in the lantern. Far below, the oil stops running.', cast: ['hero'] },
          ],
        },
        ...(['morwen', 'brannoc', 'tamsin'] as const).map(
          (who): StoryOption => ({
            id: `kill-${who}`,
            label: 'Put out his light, whatever it costs',
            when: { who, knows: `${who}-fair` },
            effects: { mercy: -2 },
            warning: `Your hero is changed for good: your eyes will keep Wick’s light, and ${SPEAKER_NAMES[who]} will leave you. This can’t be undone.`,
            outcome: 'You put out Wick’s light yourself, and something of it stayed in you.',
            develops: [
              { who: 'wick', standing: 'dead', learn: 'wick-dead' },
              { who, standing: 'free', bond: -3, learn: `${who}-left` },
            ],
            replies: [
              { speaker: 'hero', text: 'No more prices.', cast: ['hero', 'wick'], pose: 'fist', mood: 'angry' },
              { speaker: 'wick', text: 'Ah. There it is. I always wondered if you had it in you.' },
              { speaker: 'narrator', cast: ['hero'], text: 'You put out his light. Every lantern in the citadel goes with it, all at once, and a thousand moths rise into the dark with nowhere left to fly.' },
              { speaker: 'narrator', text: 'Something of it doesn’t go out. In the black glass of the window, your own eyes are burning, the same soft gold as his.' },
              ...FAREWELLS[who],
            ],
          }),
        ),
      ],
    },
    closing: [
      { speaker: 'narrator', text: 'By morning the fires on the crag have burned out, and the army comes down the mountain into the first sun.', scene: 'lantern-citadel', cast: [] },
      { speaker: 'narrator', text: 'The soldiers come down quietly. Nobody quite meets your eyes.', when: { who: 'wick', knows: 'wick-dead' } },

      { speaker: 'morwen', text: 'You came up that tower for me, conqueror. Don’t let it go to your head. …Yellow flowers. You promised.', when: { who: 'morwen', knows: 'morwen-fair', standing: ['ally'] }, cast: ['hero', 'morwen'], pose: 'hand-on-heart', mood: 'blush' },
      { speaker: 'brannoc', text: 'Got my coin back off his counter on the way out. Heads, Captain.', when: { who: 'brannoc', knows: 'brannoc-fair', standing: ['ally'] }, cast: ['hero', 'brannoc'], pose: 'shrug', mood: 'laughing' },
      { speaker: 'tamsin', text: 'You’re alive. Good. Hold still, you’ve cut your hand on that chain and you didn’t even notice.', when: { who: 'tamsin', knows: 'tamsin-fair', standing: ['ally'] }, cast: ['hero', 'tamsin'], pose: 'talk', mood: 'blush' },

      { speaker: 'narrator', text: 'At the foot of the crag, Holt is counting the soldiers coming down. He gets the same number twice, and for once in his life he is glad of it.', when: { who: 'holt', standing: ['ally', 'free'] }, cast: ['hero', 'holt'] },
      { speaker: 'holt', text: 'All present, Captain. I counted twice.', when: { who: 'holt', standing: ['ally', 'free'] }, pose: 'salute', mood: 'happy' },
      { speaker: 'narrator', text: 'Holt waits in his chains at the back of the column. He only asks whether it’s over. When you tell him, he closes his eyes, and for once he doesn’t count anything at all.', when: { who: 'holt', standing: ['prisoner'] }, cast: ['hero', 'holt'], poses: { holt: 'bound' } },
      { speaker: 'wren', text: 'You came home! I told you. Birds always come home.', when: { who: 'wren', standing: ['ally'] }, cast: ['hero', 'wren'], pose: 'cheer', mood: 'happy' },

      { speaker: 'narrator', text: 'That night, Tamsin lies on her back by the fire and names a star. For the first time, it is for someone who lived.', when: { who: 'tamsin', standing: ['ally'] }, scene: 'camp-night', cast: ['hero', 'tamsin'] },
      { speaker: 'tamsin', text: 'That one’s for every soldier who walked down that crag this morning.', when: { who: 'tamsin', standing: ['ally'] }, pose: 'point', mood: 'happy' },
      { speaker: 'tamsin', text: 'That little one’s Wren, who came home.', when: [{ who: 'tamsin', standing: ['ally'] }, { who: 'wren', standing: ['ally'] }], pose: 'point', mood: 'happy' },
      { speaker: 'tamsin', text: 'And that one’s Holt, who held the gate.', when: [{ who: 'tamsin', standing: ['ally'] }, { who: 'holt', knows: 'holt-forgiven' }], pose: 'point', mood: 'happy' },
      { speaker: 'tamsin', text: 'And the brightest one’s for you. Don’t let it go to your head.', when: { who: 'tamsin', knows: 'tamsin-fair', standing: ['ally'] }, pose: 'hand-on-heart', mood: 'blush' },

      { speaker: 'narrator', text: 'Months later, in a market town far to the south, a traveller swears she bought a lantern from a man in gloves who gave her a toffee for free. Nobody believes her.', when: { who: 'wick', knows: 'wick-let-go' }, scene: 'market', cast: [] },
      { speaker: 'narrator', text: 'Your kingdom is only a field again. By evening, the first of your soldiers is already carrying stones. You can build again. You always could.', when: { who: 'wick', knows: 'wick-paid' }, scene: 'market', cast: [] },
      { speaker: 'narrator', text: 'In the morning, the stall in the market opens again. The hand on the new price cards is yours, and every night the lantern tells you, softly, what the customers really want.', when: { who: 'wick', knows: 'wick-teacher' }, scene: 'market', cast: [] },
      { speaker: 'narrator', text: 'Back in town, Wick’s old lantern lights itself every evening over his empty stall. It burns a little brighter whenever you walk by.', when: { who: 'wick', knows: 'wick-dead' }, scene: 'market', cast: [] },
      { speaker: 'narrator', text: 'And the market, which has never once closed in a hundred years, opens at dawn, the same as always.' },
    ],
    summary:
      'At the top of the tower, Wick waited behind a little counter, with the one you took to the Harvest Fair chained by the window and rivers of burning oil running down toward your camp. He laid out four prices: let him go, pay the old price of everything you had built, take his place, or put out his light yourself.',
    mothClues: ['Offered you four prices at the top of his tower, each as fair as any he ever set.'],
  },
]

/** The chapter before this one, which has to be read first so the story stays in order. */
function previousChapter(chapter: Chapter): Chapter | undefined {
  // Each origin's Prologue runs in its own line; the rest of the story runs in another, so a hero who started before
  // the Prologue existed never finds their next chapter waiting on it.
  const line = CHAPTERS.filter((other) => (chapter.act === 0 ? other.act === 0 && other.origin === chapter.origin : other.act !== 0))
  return line[line.indexOf(chapter) - 1]
}

/** How a chapter is named: "Chapter 2", "Prologue 1", or "Interlude" for the quiet ones between. */
export function chapterLabel(chapter: Chapter): string {
  if (chapter.interlude) {
    return 'Interlude'
  }
  return chapter.act === 0 ? `Prologue ${chapter.number}` : `Chapter ${chapter.number}`
}

/** Whether the battle or the habit that opens this chapter has happened. */
function earned(chapter: Chapter, war: WarRecord, bestStreak: number): boolean {
  return (!chapter.unlockedBy || war.beaten.includes(chapter.unlockedBy)) && bestStreak >= (chapter.streakNeeded ?? 0)
}

/** What opens a chapter, e.g. "Defeat the Ash Witch", "Reach a 3-day streak", or "Read Chapter 1". */
export function unlockHint(chapter: Chapter, war: WarRecord, story: StoryState, bestStreak = 0): string {
  if (earned(chapter, war, bestStreak)) {
    const before = previousChapter(chapter)
    if (before && !story.read.includes(before.id)) {
      return before.interlude ? `Read “${before.title}”` : `Read ${chapterLabel(before)}`
    }
  }
  if (chapter.streakNeeded && bestStreak < chapter.streakNeeded) {
    return `Reach a ${chapter.streakNeeded}-day streak`
  }
  const name = (rivalById(chapter.unlockedBy ?? '')?.name ?? 'a rival').replace(/^The /, 'the ')
  return `${chapter.unlockedBy === PRACTICE_RIVAL.id ? 'Take' : 'Defeat'} ${name}`
}

export type ChapterStatus = 'locked' | 'unwritten' | 'new' | 'read'

export function chapterStatus(chapter: Chapter, war: WarRecord, story: StoryState, bestStreak = 0): ChapterStatus {
  const before = previousChapter(chapter)
  if (!DEV_MODE && (!earned(chapter, war, bestStreak) || (before && !story.read.includes(before.id)))) {
    return 'locked'
  }
  if (chapter.opening.length === 0) {
    return 'unwritten'
  }
  return story.read.includes(chapter.id) ? 'read' : 'new'
}

/** The lines of a chapter in reading order: everything up to the choice, then (once chosen) the replies and the close. */
export function chapterScript(
  chapter: Chapter,
  choiceId: string | undefined,
  cast: CastState = newCastState(),
): { lines: StoryLine[]; choiceAt: number | null } {
  // Lines meant for other paths through the story drop out. Lines after the choice see what the chapter itself
  // changed, so someone who joins the hero in this chapter can speak at its close.
  const playing = (lines: readonly StoryLine[], state: CastState) => lines.filter((line) => !line.when || meets(line.when, state))
  const option = chapter.choice?.options.find(({ id }) => id === choiceId)
  const after = [...(chapter.develops ?? []), ...(option?.develops ?? [])].reduce(develop, cast)
  const opening = playing(chapter.opening, cast)
  if (!chapter.choice) {
    return { lines: [...opening, ...playing(chapter.closing, after)], choiceAt: null }
  }
  return {
    lines: option ? [...opening, ...playing(option.replies, after), ...playing(chapter.closing, after)] : opening,
    choiceAt: opening.length,
  }
}

/**
 * Where every character stands, from the chapters the hero has read and the choices made in them, in story order.
 * Pass a chapter id to see the cast as it was just before that chapter, which is how the chapter is staged.
 */
export function castState(story: StoryState, beforeChapterId?: string): CastState {
  let cast = newCastState()
  for (const chapter of CHAPTERS) {
    if (chapter.id === beforeChapterId) {
      break
    }
    if (!story.read.includes(chapter.id)) {
      continue
    }
    const option = chapter.choice?.options.find(({ id }) => id === story.choices[chapter.id])
    for (const change of [...(chapter.develops ?? []), ...(option?.develops ?? [])]) {
      cast = develop(cast, change)
    }
  }
  return cast
}

export interface Staging {
  scene: SceneId
  cast: Actor[]
  /** What each character on stage is doing at this line. */
  poses: Record<Actor, Pose>
  /** How each character on stage looks at this line. */
  moods: Record<Actor, Expression>
  /** The camera shot for this line, if it's part of an animated moment. */
  shot?: Shot
  flourish?: Flourish
}

/**
 * Where the story stands at a given line: the latest scene, cast, and held poses and moods, plus the speaker's pose and
 * mood for the line.
 */
export function stagingAt(lines: readonly StoryLine[], index: number): Staging {
  let scene: SceneId = 'fort-yard'
  let cast: Actor[] = []
  let heldPoses: Record<Actor, Pose> = { ...RESTING_POSES }
  let heldMoods: Record<Actor, Expression> = { ...RESTING_MOODS }
  for (const line of lines.slice(0, index + 1)) {
    scene = line.scene ?? scene
    cast = line.cast ?? cast
    heldPoses = { ...heldPoses, ...line.poses }
    heldMoods = { ...heldMoods, ...line.moods }
  }
  const line = lines[index]
  const speaker = line && line.speaker !== 'narrator' ? line.speaker : null
  const poses = speaker && line.pose ? { ...heldPoses, [speaker]: line.pose } : heldPoses
  const moods = speaker && line.mood ? { ...heldMoods, [speaker]: line.mood } : heldMoods
  return { scene, cast, poses, moods, shot: line?.shot, flourish: line?.flourish }
}

/** Records a choice; choices are final, so a second one for the same chapter is ignored. */
export function chooseOption(story: StoryState, chapterId: string, optionId: string): StoryState {
  const chapter = CHAPTERS.find(({ id }) => id === chapterId)
  if (story.choices[chapterId] || !chapter?.choice?.options.some(({ id }) => id === optionId)) {
    return story
  }
  return { ...story, choices: { ...story.choices, [chapterId]: optionId } }
}

export function markRead(story: StoryState, chapterId: string): StoryState {
  return story.read.includes(chapterId) ? story : { ...story, read: [...story.read, chapterId] }
}

/** Adds up what the hero's choices have shown about them so far. */
export function storyScores(story: StoryState): Record<StoryScore, number> & { allies: string[] } {
  const totals = { mercy: 0, trust: 0, allies: [] as string[] }
  for (const chapter of CHAPTERS) {
    const option = chapter.choice?.options.find(({ id }) => id === story.choices[chapter.id])
    if (!option) {
      continue
    }
    totals.mercy += option.effects.mercy ?? 0
    totals.trust += option.effects.trust ?? 0
    if (option.ally) {
      totals.allies.push(option.ally)
    }
  }
  return totals
}

/** Rebuilds story progress from saved data, keeping only chapters and choices that exist. */
export function sanitizeStoryState(value: unknown): StoryState {
  if (typeof value !== 'object' || value === null) {
    return newStoryState()
  }
  const saved = value as Record<string, unknown>
  let story = newStoryState()
  if (typeof saved.choices === 'object' && saved.choices !== null) {
    for (const [chapterId, optionId] of Object.entries(saved.choices)) {
      if (typeof optionId === 'string') {
        story = chooseOption(story, chapterId, optionId)
      }
    }
  }
  if (Array.isArray(saved.read)) {
    for (const chapterId of saved.read) {
      if (CHAPTERS.some(({ id }) => id === chapterId)) {
        story = markRead(story, chapterId)
      }
    }
  }
  if (typeof saved.origin === 'string') {
    story = chooseOrigin(story, saved.origin as OriginId)
  }
  return story
}
