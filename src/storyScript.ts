import { CHARACTER_FACTS, SPEAKER_NAMES, type Condition, type When } from './cast'
import { rivalById } from './raids'
import { CHAPTERS, chapterLabel, originById, originPhrase, type SceneId, type StoryLine } from './story'

/**
 * The whole story as one readable script, every path included, for reviewing the writing outside the game. It is kept
 * in STORY_SCRIPT.md; `npm run story-script` rewrites it, and a test fails if the story changes without it.
 */

const STANDING: Record<string, string> = { ally: 'is with you', free: 'was set free', dead: 'is dead', prisoner: 'is your prisoner', unmet: 'hasn’t been met' }
const NAMES: Record<string, string> = { ...SPEAKER_NAMES, hero: 'YOU (the hero)', narrator: 'NARRATOR' }
const SCENES: Record<SceneId, string> = {
  'fort-yard': 'Old Watch Fort, courtyard',
  'fort-cellar': 'Old Watch Fort, cellar',
  market: 'Wick’s market',
  'keep-hall': 'Grey Keep, great hall',
  'cinder-fen': 'Cinder Fen',
  'steppe-camp': 'Gorrak’s camp on the Red Steppe',
  'camp-night': 'Your camp at night',
  'camp-raid': 'Your camp on the night of the raid',
  'harvest-fair': 'The town’s Harvest Fair, at night',
  'lantern-citadel': 'The Lantern Citadel, on its crag',
  'lantern-hall': 'Inside the Lantern Citadel: the hall of lanterns',
  'salt-road': 'Toll fort on the Salt Road',
  dungeon: 'A dungeon',
  'elven-forest': 'An elven forest',
  'volcano-fortress': 'The Black Mint, a fortress in a volcano',
  'bone-desert': 'A desert of god bones',
  'burned-gate': 'The fort’s burned gate',
  'harrow-ford': 'Harrow Ford (Holt’s memory)',
  'keep-courtyard': 'Grey Keep, snowy courtyard',
  'burned-village': 'Burned village in the fen',
  'moth-hill': 'Moonlit hill facing town',
  'war-circle': 'The war circle (duel)',
}

const firstName = (who: string) => NAMES[who].replace(/^(Baron|Sergeant) /, '')

function onlyIf(when?: When): string {
  if (!when) {
    return ''
  }
  const conditions: readonly Condition[] = Array.isArray(when) ? when : [when as Condition]
  return ` _[only if ${conditions.map(describeCondition).join(', and ')}]_`
}

function describeCondition(condition: Condition): string {
  const who = firstName(condition.who)
  const parts = [
    condition.standing && `${who} ${condition.standing.map((standing) => STANDING[standing]).join(' or ')}`,
    condition.bondAtLeast !== undefined && `${who} likes you (bond ${condition.bondAtLeast}+)`,
    condition.bondBelow !== undefined && `${who} distrusts you (bond under ${condition.bondBelow})`,
    condition.romanceAtLeast !== undefined && `the romance with ${who} has begun`,
    condition.stageAtLeast !== undefined && `${who}’s story has reached stage ${condition.stageAtLeast}`,
    condition.knows && `you know: “${CHARACTER_FACTS[condition.knows].text}”`,
  ].filter(Boolean)
  return parts.join(', ')
}

/** When a line plays only for a date that went well, or badly: how much warmth the answers must add up to. */
function warmthNote(line: StoryLine): string {
  if (line.warmthAtLeast !== undefined && line.warmthBelow !== undefined) {
    return ` _[only if the answers add up to ${line.warmthAtLeast}–${line.warmthBelow - 1} warmth]_`
  }
  if (line.warmthAtLeast !== undefined) {
    return ` _[only if the answers add up to ${line.warmthAtLeast}+ warmth]_`
  }
  return line.warmthBelow !== undefined ? ` _[only if the answers add up to less than ${line.warmthBelow} warmth]_` : ''
}

function scriptLines(lines: readonly StoryLine[]): string[] {
  return lines.flatMap((line) => [
    ...(line.scene ? [`*— Scene: ${SCENES[line.scene]} —*`, ''] : []),
    `${line.speaker === 'narrator' ? `*${line.text}*` : `**${NAMES[line.speaker]}:** ${line.text}`}${onlyIf(line.when)}${warmthNote(line)}${line.shot ? ` _[animated ${line.shot === 'kiss' ? 'kiss' : 'close-up'}]_` : ''}`.replaceAll('{hero}', '{your hero}'),
    '',
    ...(line.ask
      ? line.ask.answers.flatMap((answer) => [
          `> **You say:** ${answer.label} _(warmth ${answer.warmth > 0 ? '+' : ''}${answer.warmth})_`,
          '>',
          ...scriptLines(answer.replies).map((reply) => (reply ? `> ${reply}` : '>')),
          '',
        ])
      : []),
  ])
}

export function storyScript(): string {
  const out = [
    '# MyFantasyHeroJourney: the full story script',
    '',
    'Generated from the game itself, so it is exactly what players see. Lines marked _[only if …]_ play only on some paths. *Italics* are narration. Wick appears behind his stall; everyone else stands on stage. Run `npm run story-script` to regenerate it.',
    '',
  ]
  for (const chapter of CHAPTERS) {
    const origin = originById(chapter.origin)
    const unlock = origin
      ? `starting the Prologue as ${originPhrase(origin)}`
      : chapter.unlockedBy
        ? `defeating ${rivalById(chapter.unlockedBy)?.name ?? chapter.unlockedBy}`
        : chapter.streakNeeded
          ? `${/^(8|11|18)/.test(String(chapter.streakNeeded)) ? 'an' : 'a'} ${chapter.streakNeeded}-day streak`
          : 'reading the chapter before it'
    const part = chapter.act === 0 ? 'Prologue' : `Act ${chapter.act}`
    out.push('---', '', `## ${chapterLabel(chapter)}: ${chapter.title} (${part})`, '', `Unlocked by ${unlock}.`, '', ...scriptLines(chapter.opening))
    if (chapter.choice) {
      out.push(`### Choice: ${chapter.choice.prompt}`, '')
      for (const option of chapter.choice.options) {
        const warning = option.warning ? [`> Asks first: ${option.warning}`, ''] : []
        out.push(`#### Option: “${option.label}”${onlyIf(option.when)}`, '', `> Journal: ${option.outcome}`, '', ...warning, ...scriptLines(option.replies))
      }
      out.push('### After any choice', '')
    }
    out.push(...scriptLines(chapter.closing))
    if (chapter.summary) {
      out.push(`> **Journal summary:** ${chapter.summary}`, '')
    }
    if (chapter.mothClues?.length) {
      out.push('> **Moth clues learned:**', ...chapter.mothClues.map((clue) => `> - ${clue}`), '')
    }
  }
  return out.join('\n')
}
