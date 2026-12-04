import { useCallback, useEffect, useMemo, useState } from 'react'
import './Shop.css'
import Emblem from './Emblem'
import type { Appearance, Hero } from './hero'
import ItemSprite from './ItemSprite'
import MarketScene from './MarketScene'
import { merchantVoice } from './merchantVoice'
import Portrait from './Portrait'
import TypedText from './TypedText'
import { SHOP_ITEMS, checkPurchase, seededRandom, stockLeft, type PurchaseCheck, type ShopCategory, type ShopItem } from './wares'

/** Where townsfolk call out from, as percentages of the scene. */
const CHATTER_SPOTS = [
  { left: 3, top: 22 },
  { left: 60, top: 28 },
  { left: 4, top: 58 },
  { left: 58, top: 62 },
] as const

const CHATTER_INTERVAL_MS = 5000

interface Chatter {
  id: number
  text: string
  spot: number
}

function pickLine(lines: readonly string[], seed: string): string {
  return lines[Math.floor(seededRandom(seed) * lines.length)]
}

/** The hero's appearance with one piece of gear swapped in, for trying it on. */
function wearing(appearance: Appearance, item: ShopItem): Appearance {
  return item.equipSlot ? ({ ...appearance, [item.equipSlot]: item.id } as Appearance) : appearance
}

interface ShopProps {
  hero: Hero
  today: string
  onBuy: (itemId: string) => PurchaseCheck
}

/** A hat is best seen close up on the face; clothes and things held in the hand need the whole hero. */
const gearFraming = (item: ShopItem) => (item.equipSlot === 'hat' ? 'face' : 'full')

function Shop({ hero, today, onBuy }: ShopProps) {
  const [category, setCategory] = useState<ShopCategory>('kingdom')
  const [selected, setSelected] = useState<ShopItem | null>(null)
  const voice = useMemo(() => merchantVoice(hero.story), [hero.story])
  const [speech, setSpeech] = useState(() => ({ id: 0, text: pickLine(voice.greetings, `${today}:greeting`) }))
  const [doneSpeaking, setDoneSpeaking] = useState(false)
  const [chatter, setChatter] = useState<Chatter | null>(null)
  const [merchantPleased, setMerchantPleased] = useState(false)
  const [revealedGear, setRevealedGear] = useState<ShopItem | null>(null)

  // Townsfolk call out every few seconds.
  useEffect(() => {
    const timer = window.setInterval(() => {
      setChatter((previous) => {
        const id = (previous?.id ?? 0) + 1
        return { id, text: pickLine(voice.chatter, `${today}:${id}`), spot: id % CHATTER_SPOTS.length }
      })
    }, CHATTER_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [today, voice.chatter])

  useEffect(() => {
    if (!merchantPleased) {
      return
    }
    const timer = window.setTimeout(() => setMerchantPleased(false), 1500)
    return () => window.clearTimeout(timer)
  }, [merchantPleased])

  const markDoneSpeaking = useCallback(() => setDoneSpeaking(true), [])

  function say(text: string) {
    setSpeech((previous) => ({ id: previous.id + 1, text }))
    setDoneSpeaking(false)
  }

  function handleItemTap(item: ShopItem) {
    setSelected(item)
    say(voice.describe(item, hero, today))
  }

  function handleBuy(item: ShopItem) {
    const result = onBuy(item.id)
    setSelected(null)
    if (result !== 'ok') {
      say(voice.refusal(result, item, hero))
      return
    }
    say(voice.thanks(item, (lines) => pickLine(lines, `${today}:${item.id}:${hero.game.coins}`)))
    setMerchantPleased(true)
    if (item.equipSlot) {
      setRevealedGear(item)
    }
    if (item.price >= 200) {
      setChatter((previous) => {
        const id = (previous?.id ?? 0) + 1
        return { id, text: pickLine(voice.bigPurchaseChatter, `${today}:${id}`), spot: id % CHATTER_SPOTS.length }
      })
    }
  }

  function handleSomethingElse() {
    setSelected(null)
    say(voice.somethingElse)
  }

  function handleBrowse(next: ShopCategory) {
    setCategory(next)
    setSelected(null)
    say(voice.browse[next].reply)
  }

  function handleAskRare() {
    setSelected(null)
    const rareToday = SHOP_ITEMS.filter((item) => item.rarity === 'legendary' && stockLeft(hero.holdings, item, today) > 0)
    say(voice.rare(rareToday))
  }

  const selectedCheck = selected ? checkPurchase(hero.game, hero.holdings, selected, today) : null

  return (
    <div className="shop">
      <div className="market">
        <MarketScene
          merchantPleased={merchantPleased}
          keeper={voice.keeper === 'hero' ? hero.appearance : voice.keeper}
          lanternLit={voice.lanternLit}
          fillScreen
        />
        <p className="purse" aria-label={`Your purse: ${hero.game.coins} coins`}>
          <span className="coin-icon" aria-hidden="true" /> {hero.game.coins}
        </p>
        {chatter && (
          <p
            key={chatter.id}
            className="chatter"
            style={{ left: `${CHATTER_SPOTS[chatter.spot].left}%`, top: `${CHATTER_SPOTS[chatter.spot].top}%` }}
            aria-hidden="true"
          >
            {chatter.text}
          </p>
        )}
      </div>

      <div className="counter" role="list" aria-label={voice.browse[category].counterLabel}>
        {SHOP_ITEMS.filter((item) => item.category === category).map((item) => {
          const check = checkPurchase(hero.game, hero.holdings, item, today)
          const status =
            check === 'locked'
              ? `Lv ${item.minLevel}`
              : check === 'needs-training'
                ? 'Locked'
                : check === 'sold-out'
                  ? 'Sold'
                  : check === 'max-owned'
                    ? item.trainingRank
                      ? 'Done'
                      : 'Full'
                    : null
          return (
            <div key={item.id} role="listitem">
              <button
                type="button"
                className={`counter-item rarity-${item.rarity}${selected?.id === item.id ? ' selected' : ''}${check === 'ok' || check === 'too-poor' ? '' : ' unavailable'}`}
                aria-label={`${item.name}, ${item.price} coins${status ? `, ${check.replace('-', ' ')}` : ''}`}
                onClick={() => handleItemTap(item)}
              >
                <Emblem tone={item.rarity} className="counter-emblem">
                  <ItemSprite itemId={item.id} />
                </Emblem>
                <span className="price-tag" aria-hidden="true">
                  {status ?? item.price}
                </span>
              </button>
            </div>
          )
        })}
      </div>

      <section className="dialogue" aria-label={voice.name}>
        <p className="dialogue-name">{voice.name}</p>
        <div className="dialogue-body">
          {selected?.equipSlot && (
            <figure className="mirror">
              <Portrait
                appearance={wearing(hero.appearance, selected)}
                framing={gearFraming(selected)}
                className="mirror-portrait"
                label={`You, trying on the ${selected.name}`}
              />
              <figcaption>Trying it on</figcaption>
            </figure>
          )}
          <div className="dialogue-text" aria-live="polite">
            <TypedText key={speech.id} text={speech.text} onDone={markDoneSpeaking} />
          </div>
        </div>
        <div className={`choices${doneSpeaking ? ' visible' : ''}`}>
          {selected ? (
            <>
              {selectedCheck === 'ok' && (
                <button type="button" className="choice choice-buy" data-sfx onClick={() => handleBuy(selected)}>
                  {voice.buyLabel(selected)}
                </button>
              )}
              <button type="button" className="choice" onClick={handleSomethingElse}>
                Something else
              </button>
            </>
          ) : (
            <>
              {(Object.keys(voice.browse) as ShopCategory[])
                .filter((key) => key !== category)
                .map((key) => (
                  <button key={key} type="button" className="choice" onClick={() => handleBrowse(key)}>
                    {voice.browse[key].ask}
                  </button>
                ))}
              <button type="button" className="choice" onClick={handleAskRare}>
                {voice.rareAsk}
              </button>
            </>
          )}
        </div>
      </section>

      {revealedGear && (
        <div className="overlay" onClick={() => setRevealedGear(null)}>
          <div
            className="sheet reveal-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="reveal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <Portrait appearance={hero.appearance} framing={gearFraming(revealedGear)} className="reveal-portrait" label={`${hero.name}, wearing the ${revealedGear.name}`} />
            <h2 id="reveal-title">Wear it well</h2>
            <p>
              The {revealedGear.name} is yours, and you’re wearing it now. Change your look any time under <strong>Heroes → Edit</strong>.
            </p>
            <button type="button" className="button-primary full" onClick={() => setRevealedGear(null)}>
              Back to the market
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default Shop
