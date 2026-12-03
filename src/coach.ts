import { availableActions, forageYield, type Siege } from './siege'
import { castState, type StoryState } from './story'

/** Who teaches the practice siege: Holt, until Chapter 8 sends him away or puts him in chains; then Tamsin. */
export type Coach = 'holt' | 'tamsin'

export const COACHES: Record<Coach, { name: string; shortName: string }> = {
  holt: { name: 'Sergeant Holt', shortName: 'Sergeant Holt' },
  tamsin: { name: 'Tamsin, the healer', shortName: 'Tamsin' },
}

/** Holt coaches unless the hero sent him away or chained him; Tamsin, who rides with every army, takes over. */
export function coachFor(story: StoryState): Coach {
  const { standing } = castState(story).holt
  return standing === 'free' || standing === 'prisoner' ? 'tamsin' : 'holt'
}

/** Each piece of advice in both coaches' voices: the same lesson, said the way each of them would say it. */
const TIPS = {
  victory: {
    holt: 'Well fought, commander! Real lords have bigger garrisons and allies who ride to their rescue, so plan for that. Good luck.',
    tamsin: 'You won, and most of you are still in one piece. I’m impressed. Real lords have bigger garrisons and allies who ride to help them, so don’t get cocky.',
  },
  defeat: {
    holt: 'No shame in learning. Remember: scout first, watch your food, and weaken the walls before you storm them. Real lords will be harder.',
    tamsin: 'Well. That’s a lot of bandages. Next time: scout first, keep everyone fed, and break the walls before you run at them. Real lords will be harder.',
  },
  coin: {
    holt: 'Every siege opens with a coin toss. Call it right and you move first. Call it wrong and the enemy gets a free move. Go on, call it!',
    tamsin: 'Every siege opens with a coin toss, Captain. Call it right and you move first. Call it wrong and the enemy gets a free move. Go on, call it.',
  },
  event: {
    holt: 'Something has happened that needs your decision. Read it carefully: some choices cost coins, and some carry risk.',
    tamsin: 'Something’s come up that needs your decision. Read it properly before you choose: some choices cost coins, and some cost more than that.',
  },
  forage: {
    holt: 'Your food is nearly gone! An army that starves loses heart and deserts. Forage now.',
    tamsin: 'We’re almost out of food. Hungry soldiers lose heart, and then they leave. Forage, now.',
  },
  starving: {
    holt: 'The land is stripped bare and your food is almost gone. You can’t wait them out any longer. Attack now!',
    tamsin: 'The land’s stripped bare and the food’s nearly gone. We can’t wait them out any longer. Attack now, while everyone can still stand.',
  },
  scout: {
    holt: 'Never march blind. Those enemy numbers are only guesses until your scouts have looked. Send them ahead. And if an order puzzles you, tap “What do these mean?” above your orders.',
    tamsin: 'Don’t march in blind. Those enemy numbers are only guesses until your scouts have looked, and guesses get people hurt. Send them ahead. And if an order puzzles you, tap “What do these mean?” above your orders.',
  },
  road: {
    holt: 'Now choose your road. The king’s road is quick, but they see you coming. Food wins sieges, so take the river: the barges carry your supplies.',
    tamsin: 'Now pick a road. The king’s road is quick, but they’ll see us coming. Take the river: the barges carry the food, and fed soldiers heal faster.',
  },
  build: {
    holt: 'You are at their walls. You can’t knock them down without a trebuchet, so build one. It takes 2 days.',
    tamsin: 'We’re at their walls, and swords won’t knock them down. Build a trebuchet. It takes 2 days.',
  },
  bombard: {
    holt: 'Your trebuchet is ready. Start the bombardment and soften them up before you attack.',
    tamsin: 'The trebuchet’s ready. Start the bombardment. Every stone that hits their walls is one less soldier I have to stitch up later.',
  },
  breach: {
    holt: 'The gate is cracking. That’s your way in. Launch the assault!',
    tamsin: 'The gate’s cracking. That’s your way in. Launch the assault, and duck.',
  },
  shored: {
    holt: 'They shored up the gate overnight, so hitting it again does less. Switch targets: batter the walls instead.',
    tamsin: 'They shored up the gate overnight, so hitting it again won’t do much. Switch targets: batter the walls instead.',
  },
  gate: {
    holt: 'Pound the gate. Watch the enemy report on the right: when the gate drops low, it’s time to attack.',
    tamsin: 'Keep hitting the gate. Watch the enemy report on the right: when the gate gets low, that’s when we go in.',
  },
  rally: {
    holt: 'Your soldiers are losing heart. Ride out and rally them before the next wave.',
    tamsin: 'They’re losing heart, Captain. I can mend arms and legs, not courage. Ride out and rally them before the next wave.',
  },
  ram: {
    holt: 'Ram the gate you weakened. Each wave gains ground; fill the foothold bar to take the walls.',
    tamsin: 'Ram the gate you weakened. Each wave gains ground; fill the foothold bar to take the walls. And keep your head down.',
  },
  keep: {
    holt: 'The walls are yours; only the keep is left. Storming it pays the most but can fail. Plundering is certain but pays less. Your choice, commander.',
    tamsin: 'The walls are ours; only the keep is left. Storming it pays the most but can fail. Plundering is certain but pays less. Your call, Captain.',
  },
} satisfies Record<string, Record<Coach, string>>

export interface CoachAdvice {
  tip: string
  /** The order the coach suggests, highlighted on screen; the player is still free to pick any order. */
  suggestedActionId: string | null
}

const has = (siege: Siege, actionId: string) => availableActions(siege).some((action) => action.id === actionId)

/** What the coach says during the practice siege, based on what is happening right now. */
export function coachAdvice(siege: Siege, coach: Coach = 'holt'): CoachAdvice {
  const { army, estimates, flags } = siege
  const advise = (tip: keyof typeof TIPS, suggestedActionId: string | null = null) => ({ tip: TIPS[tip][coach], suggestedActionId })

  if (siege.outcome) {
    return advise(siege.outcome.kind === 'victory' ? 'victory' : 'defeat')
  }
  if (!siege.coin) {
    return advise('coin')
  }
  if (siege.event) {
    return advise('event')
  }
  if (army.supplies <= 2 && has(siege, 'forage')) {
    // A trip that brings back only a day's food is eaten the same day, so it gains nothing.
    if (forageYield(siege) >= 2) {
      return advise('forage', 'forage')
    }
    if (has(siege, 'begin-assault')) {
      return advise('starving', 'begin-assault')
    }
  }

  switch (siege.phase) {
    case 'approach':
      return flags.scouted ? advise('road', 'river') : advise('scout', 'scout')
    case 'encircle':
      return army.engines === 0 ? advise('build', 'build') : advise('bombard', 'begin-bombard')
    case 'bombard':
      if (estimates.gate < 35) {
        return advise('breach', 'begin-assault')
      }
      return siege.reinforced === 'gate' ? advise('shored', 'fire-walls') : advise('gate', 'fire-gate')
    case 'assault':
      return army.morale < 40 && has(siege, 'rally') ? advise('rally', 'rally') : advise('ram', 'ram')
    case 'keep':
      return advise('keep')
  }
}
