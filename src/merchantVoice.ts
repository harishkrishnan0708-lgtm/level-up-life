import { marketChatter, wickGreetings, wickThanks } from './clues'
import { levelProgress, rankName } from './game'
import type { Hero } from './hero'
import type { StoryState } from './story'
import { buildingBonuses, checkPurchase, maxOwned, ownedCount, stockLeft, type PurchaseCheck, type ShopCategory, type ShopItem } from './wares'

/** The chapter where Wick is unmasked; it ends with him blowing out his lantern and leaving his stall empty. */
const REVEAL_CHAPTER = 'the-moths-name'

/** Whether Wick has left his stall: from the end of the reveal chapter, until the finale. */
export const stallIsEmpty = (story: StoryState) => story.read.includes(REVEAL_CHAPTER)

export interface Browse {
  ask: string
  reply: string
  counterLabel: string
}

/** Everything said at the stall: Wick's lines while he keeps it, the narrator's once it stands empty. */
export interface MerchantVoice {
  /** Shown above the dialogue box. */
  name: string
  greetings: string[]
  /** What the townsfolk call out. */
  chatter: string[]
  bigPurchaseChatter: string[]
  browse: Record<ShopCategory, Browse>
  buyLabel: (item: ShopItem) => string
  describe: (item: ShopItem, hero: Hero, today: string) => string
  refusal: (check: Exclude<PurchaseCheck, 'ok'>, item: ShopItem, hero: Hero) => string
  /** After a purchase; `pick` chooses among several lines. */
  thanks: (item: ShopItem, pick: (lines: readonly string[]) => string) => string
  somethingElse: string
  rare: (rareToday: readonly ShopItem[]) => string
  rareAsk: string
}

const STREET_CHATTER = ['Fresh bread! Only slightly cursed!', 'Mind your purse, traveller.', 'Mind the cobbles. They bite.', 'Ale! Who wants ale?']

const rankOf = (hero: Hero) => rankName(levelProgress(hero.game.totalXp).level)

/** The parts of an item's pitch that are facts, the same whoever is selling. */
function itemFacts(item: ShopItem, hero: Hero): { bonus: string; owned: number } {
  const bonuses = buildingBonuses(item)
  return {
    bonus: bonuses.length > 0 ? ` Bonus: ${bonuses.join('. ')}.` : '',
    owned: ownedCount(hero.holdings, item),
  }
}

const WICK_GREETINGS = [
  'Ah, a customer. Coin speaks louder than prayers, traveller. Have a look at what’s on the counter.',
  'Wares from beyond the fog. Look all you like, but mind the price.',
  'Fresh stock at every dawn. What sells, sells. What doesn’t, rots.',
  'Sweat earns coin, and coin builds kingdoms. Come, see what I carry.',
]

const WICK_THANKS = ['A fine purchase. May it outlast you.', 'Pleasure doing business. Mind the fog on your way out.', 'Sold! Spend wisely.']

const WICK_CHATTER = [
  ...STREET_CHATTER,
  'Did you hear? Something stirs in the old crypt…',
  'Wick’s prices are robbery, I tell you.',
  'My cousin saved a whole moon for a gold statue.',
  'They say the lantern merchant never sleeps.',
  'Another hero? We’ll see how long this one lasts.',
  'Ran the long road to market again. My legs!',
  'Smith says the iron’s good this year.',
]

function wickVoice(story: StoryState): MerchantVoice {
  const voice: MerchantVoice = {
    name: 'Wick, the Lantern Merchant',
    greetings: [...WICK_GREETINGS, ...wickGreetings(story)],
    chatter: [...WICK_CHATTER, ...marketChatter(story)],
    bigPurchaseChatter: ['Look at that one, spending like a lord!', 'Coin to burn, eh?', 'Hah! Wick’ll sleep well tonight.'],
    browse: {
      kingdom: {
        ask: 'Show me your buildings',
        reply: 'Buildings. Every kingdom starts with one stone.',
        counterLabel: 'Buildings on the counter',
      },
      gear: {
        ask: 'Show me your gear',
        reply: 'Gear, then. Steel and leather, mostly. Some of it was even cleaned. Pick a piece and I’ll hold up the mirror.',
        counterLabel: 'Gear on the counter',
      },
      potion: {
        ask: 'Show me your potions',
        reply: 'Potions, then. Strong stuff. They won’t do the work for you, mind.',
        counterLabel: 'Potions on the counter',
      },
      training: {
        ask: 'Train my scouts',
        reply: 'Scouts, eh? I know people who know people. Better eyes win sieges, and they last forever.',
        counterLabel: 'Scout training on the counter',
      },
    },
    buyLabel: (item) => `Buy it (${item.price} coins)`,
    describe(item, hero, today) {
      const check = checkPurchase(hero.game, hero.holdings, item, today)
      if (check !== 'ok') {
        return `The ${item.name}. ${item.description} ${voice.refusal(check, item, hero)}`
      }
      const { bonus, owned } = itemFacts(item, hero)
      const ownedNote = item.tiles ? ` You own ${owned} of ${maxOwned(item)}.` : item.equipSlot ? ' Suits you, I’d say.' : ''
      const scarcity = item.rarity === 'legendary' ? ' I won’t have another for a while.' : ` ${stockLeft(hero.holdings, item, today)} left today.`
      return `The ${item.name}. ${item.description}${bonus}${scarcity}${ownedNote} Yours for ${item.price} coins.`
    },
    refusal(check, item, hero) {
      switch (check) {
        case 'locked':
          return `That’s not for a mere ${rankOf(hero)}. Return when you reach level ${item.minLevel}.`
        case 'max-owned':
          if (item.trainingRank) {
            return 'Your scouts already know everything that lesson can teach.'
          }
          return item.equipSlot ? `You already own the ${item.name}. One is plenty.` : `Your land has no room for another ${item.name}.`
        case 'needs-training':
          return `Walk before you run. Your scouts need rank ${(item.trainingRank ?? 1) - 1} first.`
        case 'sold-out':
          return item.rarity === 'legendary'
            ? 'None today. Wares like that only find me some days. Check back at dawn.'
            : 'Sold out, I’m afraid. The fog brings new stock at dawn.'
        case 'too-poor':
          return `${item.price} coins, and you carry ${hero.game.coins}. Go sweat for the rest.`
      }
    },
    thanks: (item, pick) => (item.equipSlot ? `Wear it well. The ${item.name} has found its owner.` : pick([...WICK_THANKS, ...wickThanks(story)])),
    somethingElse: 'Something else, then. Take your time. I’m not going anywhere.',
    rare: (rareToday) =>
      rareToday.length === 0
        ? 'Nothing rare today. The fog was stingy. Ask me again tomorrow.'
        : `You’re in luck. Today I carry the ${rareToday.map((item) => item.name).join(' and the ')}. Don’t dawdle.`,
    rareAsk: 'Anything rare today?',
  }
  return voice
}

/** Wick's own words on his card, from the end of the reveal chapter. */
const WICKS_CARD = '“Closed for the season. The old price still stands, my friend.”'

const emptyStallVoice: MerchantVoice = {
  name: 'Wick’s empty stall',
  greetings: [
    `Nobody stands behind the counter. Wick’s card is still pinned to it: ${WICKS_CARD} His wares are all still out, and a coin box sits by the card.`,
    `The stall’s lantern is cold. The wares are still out, each with a price card in that neat hand, and the coin box sits where his hands used to rest. ${WICKS_CARD}`,
    `Someone has swept the counter, though nobody keeps the stall. The coin box is by the card: ${WICKS_CARD}`,
  ],
  chatter: [
    ...STREET_CHATTER,
    'Wick, gone? After a hundred years?',
    'I still pay into his box. Feels wrong not to.',
    'Who stocks that stall at dawn, then? Nobody’s ever seen.',
    'There’s a light in a tower up north now. Never used to be.',
    'He gave my boy a toffee every week. Every week!',
    'The market’s never closed in a hundred years. It isn’t closed now, either. It’s just… empty.',
  ],
  bigPurchaseChatter: ['Look at that one, spending like a lord!', 'Coin to burn, eh?', 'Paying into his box? Brave.'],
  browse: {
    kingdom: {
      ask: 'Look at the buildings',
      reply: 'Buildings, each with a price card in that neat hand.',
      counterLabel: 'Buildings on the counter',
    },
    gear: {
      ask: 'Look at the gear',
      reply: 'Gear: steel and leather, folded neatly. His mirror still hangs on its hook.',
      counterLabel: 'Gear on the counter',
    },
    potion: {
      ask: 'Look at the potions',
      reply: 'Potions, corked and labelled. They won’t do the work for you.',
      counterLabel: 'Potions on the counter',
    },
    training: {
      ask: 'Look at the scout training',
      reply: 'A stack of cards: “Scout training. Pay the box, and the lessons will be arranged.” Arranged by whom, it doesn’t say.',
      counterLabel: 'Scout training on the counter',
    },
  },
  buyLabel: (item) => `Pay ${item.price} coins into the box`,
  describe(item, hero, today) {
    const check = checkPurchase(hero.game, hero.holdings, item, today)
    if (check !== 'ok') {
      return `The ${item.name}. ${item.description} ${emptyStallVoice.refusal(check, item, hero)}`
    }
    const { bonus, owned } = itemFacts(item, hero)
    const ownedNote = item.tiles ? ` You own ${owned} of ${maxOwned(item)}.` : ''
    const scarcity = item.rarity === 'legendary' ? ' Only the one, by the look of it.' : ` ${stockLeft(hero.holdings, item, today)} left on the counter.`
    return `The ${item.name}. ${item.description}${bonus}${scarcity}${ownedNote} The price card says ${item.price} coins.`
  },
  refusal(check, item, hero) {
    switch (check) {
      case 'locked':
        return `A note on its price card, in that neat hand: “Not for a mere ${rankOf(hero)}. Level ${item.minLevel}, my friend.”`
      case 'max-owned':
        if (item.trainingRank) {
          return 'Your scouts already know everything that lesson can teach.'
        }
        return item.equipSlot ? `You already own the ${item.name}.` : `Your land has no room for another ${item.name}.`
      case 'needs-training':
        return `Your scouts need rank ${(item.trainingRank ?? 1) - 1} first.`
      case 'sold-out':
        return item.rarity === 'legendary'
          ? 'Only an empty space on the counter where it sat. Maybe it turns up another day.'
          : 'Sold out. Yet by every dawn the counter is stocked again, and nobody ever sees who does it.'
      case 'too-poor':
        return `${item.price} coins, and you carry ${hero.game.coins}. The coin box won’t take promises.`
    }
  },
  thanks: (item, pick) =>
    item.equipSlot
      ? `You drop the coins in the box and take the ${item.name}. It fits as if it were made for you.`
      : pick([
          'You drop the coins in the box. Somewhere under the counter, something goes click.',
          'The coins rattle down into the box. The cold lantern above you creaks, though there’s no wind.',
          'Paid. The box is heavier than it should be, as if it’s never once been emptied.',
        ]),
  somethingElse: 'You look over the rest of the counter.',
  rare: (rareToday) =>
    rareToday.length === 0 ? 'Nothing rare on the counter today.' : `Today the counter holds the ${rareToday.map((item) => item.name).join(' and the ')}.`,
  rareAsk: 'Look for anything rare',
}

/** Who you hear at the stall: Wick, or, once he has gone, only the empty stall itself. */
export function merchantVoice(story: StoryState): MerchantVoice {
  return stallIsEmpty(story) ? emptyStallVoice : wickVoice(story)
}
