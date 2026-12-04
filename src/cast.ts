import type { Appearance } from './hero'
import type { CharacterFeatures } from './heroPixels'
import type { Actor, Speaker } from './story'

/**
 * The recurring characters, and how they change as the story goes on. Each one's standing with the hero, how they feel
 * about the hero, and what the hero has learned about them all follow from the chapters read and the choices made, so
 * later chapters can change how they look, what they say, and whether they appear at all.
 */

export type Character = Exclude<Actor, 'hero'>

/** Characters drawn as full figures; Wick is only ever seen behind his stall. */
export type DrawnCharacter = Exclude<Character, 'wick'>

/** Where a character stands with the hero. */
export type Standing = 'unmet' | 'ally' | 'prisoner' | 'free' | 'dead'

export interface CharacterState {
  standing: Standing
  /** How the character feels about the hero, from -3 (hates them) to 3 (would die for them). */
  bond: number
  /** How far along their story arc they are; chapters move it on. */
  stage: number
  /** What the hero has learned about them, for the Journal. */
  known: string[]
  /** How far a romance has gone, from 0 (none) up; only Morwen's can start, and only if the hero lets it. */
  romance: number
}

export type CastState = Record<Character, CharacterState>

/** A change to a character, made by reading a chapter or by a choice in it. */
export interface Development {
  who: Character
  standing?: Standing
  /** Added to their bond, which stays between -3 and 3. */
  bond?: number
  stage?: number
  learn?: string
  /** Moves a romance on to at least this point. */
  romance?: number
}

/** A test a line (or later, a whole scene) can require of a character before it plays. */
export interface Condition {
  who: Character
  standing?: readonly Standing[]
  bondAtLeast?: number
  bondBelow?: number
  stageAtLeast?: number
  romanceAtLeast?: number
  /** The hero has learned this about them: one of CHARACTER_FACTS, such as an answer given in an earlier chapter. */
  knows?: string
}

/** One condition, or several that must all hold, e.g. Tamsin still at the hero's side and Wren rescued. */
export type When = Condition | readonly Condition[]

export const CHARACTERS: readonly Character[] = ['holt', 'brannoc', 'wick', 'mordrake', 'morwen', 'gorrak', 'aldric', 'mags', 'ysolde', 'ione', 'tamsin', 'wren']

export function newCastState(): CastState {
  const fresh = (): CharacterState => ({ standing: 'unmet', bond: 0, stage: 0, known: [], romance: 0 })
  return {
    holt: fresh(),
    brannoc: fresh(),
    wick: fresh(),
    mordrake: fresh(),
    morwen: fresh(),
    gorrak: fresh(),
    aldric: fresh(),
    mags: fresh(),
    ysolde: fresh(),
    ione: fresh(),
    tamsin: fresh(),
    wren: fresh(),
  }
}

export function develop(cast: CastState, change: Development): CastState {
  const current = cast[change.who]
  const known = change.learn && !current.known.includes(change.learn) ? [...current.known, change.learn] : current.known
  return {
    ...cast,
    [change.who]: {
      standing: change.standing ?? current.standing,
      bond: Math.max(-3, Math.min(3, current.bond + (change.bond ?? 0))),
      stage: Math.max(current.stage, change.stage ?? 0),
      known,
      romance: Math.max(current.romance, change.romance ?? 0),
    },
  }
}

export function meets(when: When, cast: CastState): boolean {
  if (Array.isArray(when)) {
    return when.every((condition: Condition) => meets(condition, cast))
  }
  const condition = when as Condition
  const { standing, bond, stage } = cast[condition.who]
  return (
    (!condition.standing || condition.standing.includes(standing)) &&
    (condition.bondAtLeast === undefined || bond >= condition.bondAtLeast) &&
    (condition.bondBelow === undefined || bond < condition.bondBelow) &&
    (condition.stageAtLeast === undefined || stage >= condition.stageAtLeast) &&
    (condition.romanceAtLeast === undefined || cast[condition.who].romance >= condition.romanceAtLeast) &&
    (condition.knows === undefined || cast[condition.who].known.includes(condition.knows))
  )
}

/** Things the hero can learn about each character, shown in the Journal once learned. */
export const CHARACTER_FACTS: Record<string, { who: Character; text: string }> = {
  'holt-old-guard': { who: 'holt', text: 'Served forty years under the old king, and has never stopped comparing.' },
  'holt-counts': { who: 'holt', text: 'Counts everything: soldiers, crates, days of food. Twice.' },
  'holt-carving': { who: 'holt', text: 'Carries a little carved wooden bird on his belt. Won’t say why.' },
  'brannoc-coin': { who: 'brannoc', text: 'Carries the last coin the old king ever paid him, and flips it when he’s thinking.' },
  'brannoc-moth': { who: 'brannoc', text: 'Took swords from a faceless stranger who called himself the Moth.' },
  'brannoc-debt': { who: 'brannoc', text: 'Never forgets a debt, owed or owing.' },
  'wick-market': { who: 'wick', text: 'Runs the lantern stall at the market, and remembers every customer.' },
  'holt-days': { who: 'holt', text: 'Mutters numbers under his breath. Says he’s only counting the stones.' },
  'mordrake-proud': { who: 'mordrake', text: 'Proud, and polite even in defeat. Admits he is an old fool, but swears he is no liar.' },
  'mordrake-letters': { who: 'mordrake', text: 'Armed for war because unsigned letters, sealed with a wax moth, warned him the Ash Witch was coming.' },
  'mordrake-warning': { who: 'mordrake', text: 'His last warning: whoever wrote his letters knows your name too.' },
  'morwen-oil': { who: 'morwen', text: 'Her fen burned on “everlasting” oil a trader sold her. It would not go out.' },
  'morwen-moths': { who: 'morwen', text: 'Keeps moths in jars. Moths fly toward the Moth’s fire, so she follows them.' },
  'morwen-town': { who: 'morwen', text: 'Her moths always fly toward town, and she loses them among the lights.' },
  'morwen-warning': { who: 'morwen', text: 'Warned you that one of your own lies to you every single day.' },
  'gorrak-boasts': { who: 'gorrak', text: 'Speaks of himself as Gorrak, and laughs loudest when he’s losing.' },
  'gorrak-gold': { who: 'gorrak', text: 'His horde was paid in fresh gold, stamped with a moth, by a soft-voiced trader.' },
  'gorrak-wisdom': { who: 'gorrak', text: 'Says a man who fights for coin fights for nothing.' },
  'holt-twenty': { who: 'holt', text: 'Knows no kingdom has minted gold since the old king fell, twenty years ago.' },
  'holt-harrow': { who: 'holt', text: 'Carried the old king’s banner at Harrow Ford, and his shield at the very end.' },
  'holt-bird-son': { who: 'holt', text: 'Says his son carved the little bird, a long time ago.' },
  'holt-walks': { who: 'holt', text: 'Goes walking at night “to check the sentries,” away from the sentry lines.' },
  'brannoc-mark': { who: 'brannoc', text: 'Found a tiny moth on the old king’s last coin, under the king’s ear. Even the old king was paid by the Moth.' },
  'brannoc-debt-paid': { who: 'brannoc', text: 'Led the Salt Road Company, and fed the Moth a false report to repay what he owed you.' },
  'brannoc-coin-struck': { who: 'brannoc', text: 'The old king’s last coin was struck in the Moth’s mint, in the burning mountain.' },
  'holt-question': { who: 'holt', text: 'Asked what you would do to get back someone you loved who was taken. Strictly hypothetical, he said.' },
  'holt-answer-anything': { who: 'holt', text: 'When he asked, you told him you would do anything to get them back, whatever it cost.' },
  'holt-answer-law': { who: 'holt', text: 'When he asked, you told him you would do only what the law allows, even for someone you loved.' },
  'holt-answer-friends': { who: 'holt', text: 'When he asked, you told him you would ask your friends, and get them back together.' },
  'holt-wren': { who: 'holt', text: 'Opened your gate to the Moth’s raiders. Three hundred days ago the Moth’s people took his grandson, Wren, who is nine.' },
  'holt-counter': { who: 'holt', text: 'Was “the Counter” in the Moth’s ledger. Every number he counted for you, he counted for the Moth too.' },
  'holt-forgiven': { who: 'holt', text: 'You forgave him by the open gate, and swore to get Wren back together.' },
  'holt-double': { who: 'holt', text: 'You kept his secret, and made him send the Moth false numbers.' },
  'holt-exiled': { who: 'holt', text: 'You stripped him of his rank and sent him away.' },
  'holt-chained': { who: 'holt', text: 'You put him in chains for opening your gate.' },
  'wren-bird': { who: 'wren', text: 'Holt’s grandson, nine years old. Whittled a little wooden bird in his cell, for his grandpa, just like the one Holt carries.' },
  'morwen-fair': { who: 'morwen', text: 'Went to the Harvest Fair with you.' },
  'brannoc-fair': { who: 'brannoc', text: 'Went to the Harvest Fair with you.' },
  'tamsin-fair': { who: 'tamsin', text: 'Went to the Harvest Fair with you.' },
  'morwen-left': { who: 'morwen', text: 'Couldn’t look at you after you put out Wick’s light, and walked away for good.' },
  'brannoc-left': { who: 'brannoc', text: 'Saw the old king’s look on your face after you put out Wick’s light, and left your army for good.' },
  'tamsin-left': { who: 'tamsin', text: 'Couldn’t stand beside you after you put out Wick’s light, and left the army for good.' },
  'wick-moth': { who: 'wick', text: 'Was the Moth all along: the friendly merchant who armed every side, and sold the light.' },
  'wick-let-go': { who: 'wick', text: 'You let him go down his stair, and the oil stopped running. Nobody knows where he went.' },
  'wick-paid': { who: 'wick', text: 'You paid his old price: every coin you had, and every stone of your kingdom. He left this land for good.' },
  'wick-teacher': { who: 'wick', text: 'Gave you his gloves and his stall. His voice still speaks from the lantern, teaching you the trade.' },
  'wick-dead': { who: 'wick', text: 'You put out his light yourself. Something of it stayed in your eyes.' },
  'wick-hand': { who: 'wick', text: 'Wrote every one of the Moth’s letters in the same neat hand as the price cards on his stall.' },
  'wren-watch': { who: 'wren', text: 'You left two of yours on the stair under the town where he was kept, to see who came down.' },
  'wren-seal': { who: 'wren', text: 'You sealed the tunnels where he was kept, and brought him up into the sky.' },
  'wren-burn': { who: 'wren', text: 'You burned the everlasting oil in the tunnels where he was kept. The market cobbles stayed warm for a week.' },
  'wren-visitor': { who: 'wren', text: 'Says the man who visited him wore gloves, even indoors, and always brought toffee.' },
  'holt-north-gate': { who: 'holt', text: 'Asked to take the north gate himself once you’re home. Says he sleeps badly anyway.' },
  'holt-three-hundred': { who: 'holt', text: 'Counted out loud to three hundred, then said it was days. Days since what, he wouldn’t say.' },
  'holt-shorthand': { who: 'holt', text: 'Called a line in the Moth’s ledger “some clerk’s shorthand,” and took the page.' },
  'mordrake-gate-letter': { who: 'mordrake', text: 'A moth letter meant for him says your own gate is “already mine.”' },
  'aldric-debts': { who: 'aldric', text: 'Lost House Varn’s last lands to a soft-spoken moneylender in fine gloves.' },
  'mags-orphans': { who: 'mags', text: 'Took in street children and taught them to pick pockets. Called it an education.' },
  'ysolde-gift': { who: 'ysolde', text: 'Washed other people’s linen to keep you fed, and never once told you to hide your magic.' },
  'ione-voice': { who: 'ione', text: 'A priestess of the Old Gods, who says a fallen god whispered your name before you were born.' },
  'tamsin-healer': { who: 'tamsin', text: 'The army’s healer. Stitches anyone up, and tells them exactly how stupid they were while she does it.' },
  'tamsin-mother': { who: 'tamsin', text: 'Learned healing from her mother, who never once lost her temper or a patient.' },
  'tamsin-stars': { who: 'tamsin', text: 'Names the stars after the soldiers she couldn’t save, so somebody still says their names.' },
  'holt-sponsor': { who: 'holt', text: 'Caught you picking his pocket as a child, and sponsored you into the Academia Imperatorius instead of turning you in.' },
  'brannoc-coin-sold': { who: 'brannoc', text: 'A soft-voiced trader bought his coin from the hangman, and paid in fresh gold.' },
}

export const SPEAKER_NAMES: Record<Exclude<Speaker, 'narrator' | 'hero'>, string> = {
  holt: 'Sergeant Holt',
  brannoc: 'Brannoc',
  wick: 'Wick',
  mordrake: 'Baron Mordrake',
  morwen: 'Morwen',
  gorrak: 'Gorrak',
  aldric: 'Lord Aldric Varn',
  mags: 'Old Mags',
  ysolde: 'Gran Ysolde',
  ione: 'Sister Ione',
  tamsin: 'Tamsin',
  wren: 'Wren',
}

/** The faces of the people the hero meets, drawn with the same parts as heroes. Wick has his own portrait. */
const BASE_LOOKS: Record<DrawnCharacter, Appearance> = {
  holt: {
    race: 'human',
    skin: 'tan',
    hairStyle: 'bald',
    hairColor: 'silver',
    eyes: 'brown',
    outfit: 'armor',
    outfitColor: 'forest',
    hat: 'none',
    heldItem: 'none',
  },
  brannoc: {
    race: 'human',
    skin: 'olive',
    hairStyle: 'long',
    hairColor: 'black',
    eyes: 'amber',
    outfit: 'cloak',
    outfitColor: 'midnight',
    hat: 'none',
    heldItem: 'none',
  },
  mordrake: {
    race: 'human',
    skin: 'fair',
    hairStyle: 'long',
    hairColor: 'silver',
    eyes: 'blue',
    outfit: 'black-plate',
    outfitColor: 'midnight',
    hat: 'crown',
    heldItem: 'none',
  },
  morwen: {
    race: 'human',
    skin: 'ashen',
    hairStyle: 'long',
    hairColor: 'crimson',
    eyes: 'ember',
    outfit: 'robe',
    outfitColor: 'onyx',
    hat: 'none',
    heldItem: 'none',
  },
  aldric: {
    race: 'human',
    skin: 'fair',
    hairStyle: 'short',
    hairColor: 'brown',
    eyes: 'blue',
    outfit: 'robe',
    outfitColor: 'plum',
    hat: 'none',
    heldItem: 'none',
  },
  mags: {
    race: 'human',
    skin: 'tan',
    hairStyle: 'long',
    hairColor: 'silver',
    eyes: 'green',
    outfit: 'robe',
    outfitColor: 'onyx',
    hat: 'none',
    heldItem: 'none',
  },
  ysolde: {
    race: 'human',
    skin: 'brown',
    hairStyle: 'long',
    hairColor: 'silver',
    eyes: 'brown',
    outfit: 'robe',
    outfitColor: 'bone',
    hat: 'none',
    heldItem: 'none',
  },
  ione: {
    race: 'elf',
    skin: 'porcelain',
    hairStyle: 'long',
    hairColor: 'blond',
    eyes: 'amber',
    outfit: 'robe',
    outfitColor: 'bone',
    hat: 'none',
    heldItem: 'staff',
  },  tamsin: {
    race: 'human',
    skin: 'olive',
    hairStyle: 'long',
    hairColor: 'auburn',
    eyes: 'green',
    outfit: 'robe',
    outfitColor: 'forest',
    hat: 'none',
    heldItem: 'none',
  },  wren: {
    race: 'human',
    skin: 'tan',
    hairStyle: 'short',
    hairColor: 'brown',
    eyes: 'brown',
    outfit: 'robe',
    outfitColor: 'bone',
    hat: 'none',
    heldItem: 'none',
  },


  gorrak: {
    race: 'orc',
    skin: 'orc',
    hairStyle: 'topknot',
    hairColor: 'black',
    eyes: 'amber',
    outfit: 'armor',
    outfitColor: 'crimson',
    hat: 'none',
    heldItem: 'none',
  },
}

/**
 * What makes each recurring character recognisable at a glance.
 * Holt: a gruff old sergeant with a blind eye and a pipe, who counts everything and calls the hero Captain.
 * Brannoc: a gaunt, sardonic deserter with one ear, forever flipping the last coin the old king paid him.
 * Mordrake: a proud, paranoid old baron in black plate and furs, gracious in defeat, who knows he was played.
 * Morwen, the Ash Witch: sharp-tongued, grieving, proud; soot on her face and robe, never without her jar of moths.
 * Gorrak: a huge, booming orc warlord who talks about himself as Gorrak and laughs loudest when he's losing.
 */
const BASE_FEATURES: Record<DrawnCharacter, CharacterFeatures> = {
  holt: { weathered: true, blindEye: true, moustache: true, pipe: true, broad: true, carving: true, costume: 'sergeant' },
  brannoc: { missingEar: true, stubble: true, eyeBags: true, worn: true, bandage: true, patched: true, costume: 'bandit' },
  mordrake: { weathered: true, beard: true, broad: true, costume: 'baron' },
  morwen: { soot: true, costume: 'witch' },
  gorrak: { broad: true, warPaint: true, greatAxe: true, costume: 'warlord' },
  aldric: { stubble: true, eyeBags: true, worn: true, patched: true, costume: 'fallen-noble' },
  mags: { weathered: true, costume: 'matron' },
  ysolde: { weathered: true, costume: 'grandmother' },
  ione: { costume: 'priestess' },
  tamsin: { costume: 'healer' },
  wren: { costume: 'ward' },
}

/**
 * How a character looks given where they stand with the hero. Brannoc, once he joins the hero, wears the hero's
 * crimson and carries a sword again; later chapters can add more changes here as the characters' stories move on.
 */
export function characterLook(who: DrawnCharacter, state: CharacterState): { appearance: Appearance; features: CharacterFeatures } {
  const appearance = BASE_LOOKS[who]
  const features = BASE_FEATURES[who]
  if (who === 'brannoc' && state.standing === 'ally') {
    return { appearance: { ...appearance, outfitColor: 'crimson', heldItem: 'sword' }, features: { ...features, patched: false } }
  }
  return { appearance, features }
}

/** The little habits each character falls into while others talk. */
export const MANNERISMS: Partial<Record<Actor, 'pipe-smoke' | 'coin-flip' | 'moth-jar'>> = { holt: 'pipe-smoke', brannoc: 'coin-flip', morwen: 'moth-jar' }
