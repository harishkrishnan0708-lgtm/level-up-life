import { marketChatter, wickGreetings, wickThanks } from './clues'
import { finaleEnding } from './finale'
import { levelProgress, rankName } from './game'
import type { Hero } from './hero'
import type { StoryState } from './story'
import { timesDone } from './streak'
import { buildingBonuses, buildingQuest, checkPurchase, maxOwned, ownedCount, stockLeft, type PurchaseCheck, type ShopCategory, type ShopItem } from './wares'

/** The chapter where Wick is unmasked; it ends with him blowing out his lantern and leaving his stall empty. */
const REVEAL_CHAPTER = 'the-moths-name'

/** Whether Wick has left his stall: from the end of the reveal chapter on, unless the hero takes his place in the finale. */
export const stallIsEmpty = (story: StoryState) => story.read.includes(REVEAL_CHAPTER) && finaleEnding(story) !== 'take-place'

export interface Browse {
  ask: string
  reply: string
  counterLabel: string
}

/** Everything said at the stall: Wick's lines while he keeps it, the narrator's once it stands empty. */
export interface MerchantVoice {
  /** Who stands behind the counter. */
  keeper: 'wick' | 'nobody' | 'hero'
  /** The stall lantern burns after dark even with nobody to light it. */
  lanternLit: boolean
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
  const quest = buildingQuest(item.id)
  const bonuses = buildingBonuses(item, quest ? timesDone(hero.streak, hero.game, quest) : 0)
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
    keeper: 'wick',
    lanternLit: true,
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
  keeper: 'nobody',
  lanternLit: false,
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

/** After the hero puts out Wick's light: his stall stays empty, but its lantern lights itself every evening. */
const hauntedStallVoice: MerchantVoice = {
  ...emptyStallVoice,
  lanternLit: true,
  greetings: [
    `The stall’s lantern is lit, though nobody lit it. It burns a little brighter as you come near. His card is still pinned to the counter: ${WICKS_CARD}`,
    'Nobody stands behind the counter. The lantern above it leans toward you, the way a flame leans toward an open door. The coin box sits where his hands used to rest.',
  ],
  chatter: [
    ...STREET_CHATTER,
    'That lantern lights itself every night now. I’ve watched.',
    'Don’t look the hero in the eye. They say there’s a light in there.',
    'Wick’s gone for good, they say. Somebody saw to it.',
    'The market’s never closed in a hundred years. Not even now.',
  ],
}

/** The keeper's own counter, after the hero takes Wick's place: his voice still teaches from the lantern. */
const yourStallVoice: MerchantVoice = {
  keeper: 'hero',
  lanternLit: true,
  name: 'Your stall, with Wick’s lantern',
  greetings: [
    'You stand behind the counter now, in his gloves. The stock still comes with the fog at every dawn, and nobody sees who brings it. From the lantern, a soft voice: “Good morning, my friend.”',
    'The price cards are in your own hand now. The lantern hums, pleased: “Neat. Practised. You’re a natural.”',
    'Customers wave as they pass. From the lantern: “Rule one, my friend: be kind to every customer. Even yourself.”',
  ],
  chatter: [
    ...STREET_CHATTER,
    'The new keeper’s got kind eyes. Wick had kind eyes, too.',
    'Same stall as when my gran was a girl. New face, though.',
    'Who stocks that stall at dawn? Nobody’s ever seen.',
    'They say the stall talks to its keeper at night.',
  ],
  bigPurchaseChatter: ['The keeper’s buying from their own stall? Bold.', 'Coin to burn, eh?', 'Look at that, spending like a lord!'],
  browse: {
    kingdom: {
      ask: 'Check the buildings',
      reply: 'Buildings. From the lantern: “Every kingdom starts with one stone. Yours more than once, I expect.”',
      counterLabel: 'Buildings in stock',
    },
    gear: {
      ask: 'Check the gear',
      reply: 'Gear, folded under the counter. His mirror still hangs on its hook. It’s yours now.',
      counterLabel: 'Gear in stock',
    },
    potion: {
      ask: 'Check the potions',
      reply: 'Potions. From the lantern: “Strong stuff. They won’t do the work for you, mind. They never did.”',
      counterLabel: 'Potions in stock',
    },
    training: {
      ask: 'Check the scout training',
      reply: 'Scout training. From the lantern: “I know people who know people. Now, so do you.”',
      counterLabel: 'Scout training in stock',
    },
  },
  buyLabel: (item) => `Take it from stock (${item.price} coins)`,
  describe(item, hero, today) {
    const check = checkPurchase(hero.game, hero.holdings, item, today)
    if (check !== 'ok') {
      return `The ${item.name}. ${item.description} ${yourStallVoice.refusal(check, item, hero)}`
    }
    const { bonus, owned } = itemFacts(item, hero)
    const ownedNote = item.tiles ? ` You own ${owned} of ${maxOwned(item)}.` : ''
    const scarcity = item.rarity === 'legendary' ? ' Only the one in stock.' : ` ${stockLeft(hero.holdings, item, today)} left in stock today.`
    return `The ${item.name}. ${item.description}${bonus}${scarcity}${ownedNote} The price card, in your own hand, says ${item.price} coins.`
  },
  refusal(check, item, hero) {
    switch (check) {
      case 'locked':
        return `From the lantern: “Not yet, my friend. Level ${item.minLevel} first. I made the rules long before you did.”`
      case 'max-owned':
        if (item.trainingRank) {
          return 'Your scouts already know everything that lesson can teach.'
        }
        return item.equipSlot ? `You already own the ${item.name}.` : `Your land has no room for another ${item.name}.`
      case 'needs-training':
        return `Your scouts need rank ${(item.trainingRank ?? 1) - 1} first.`
      case 'sold-out':
        return item.rarity === 'legendary'
          ? 'Not in stock today. Rare things only come with the fog some days.'
          : 'Sold out. The fog brings new stock at dawn. Who carries it in, you still haven’t seen.'
      case 'too-poor':
        return `${item.price} coins, and you carry ${hero.game.coins}. From the lantern: “Even keepers pay for their stock, my friend.”`
    }
  },
  thanks: (item, pick) =>
    item.equipSlot
      ? `You put on the ${item.name}. From the lantern: “Suits you. Everything here does, now.”`
      : pick([
          'The coins go in the box for the suppliers. From the lantern: “Every coin finds its way home eventually.”',
          'Paid. The lantern hums, pleased with you.',
          'You write it in the ledger, in that neat, practised hand. Yours, now.',
        ]),
  somethingElse: 'You look over the rest of your stock.',
  rare: (rareToday) =>
    rareToday.length === 0 ? 'Nothing rare in stock today.' : `Today the fog brought the ${rareToday.map((item) => item.name).join(' and the ')}.`,
  rareAsk: 'Check for anything rare',
}

/** Who you hear at the stall: Wick; after the reveal, only his empty stall; after the finale, whatever it left behind. */
export function merchantVoice(story: StoryState): MerchantVoice {
  const ending = finaleEnding(story)
  if (ending === 'take-place') {
    return yourStallVoice
  }
  if (ending === 'kill') {
    return hauntedStallVoice
  }
  return stallIsEmpty(story) ? emptyStallVoice : wickVoice(story)
}
