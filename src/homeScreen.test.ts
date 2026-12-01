import { describe, expect, it } from 'vitest'
import indexPage from '../index.html?raw'
import manifestText from '../public/manifest.webmanifest?raw'

const manifest = JSON.parse(manifestText)

describe('the home-screen app', () => {
  it('opens full screen under the game’s name, with the game’s colours', () => {
    expect(manifest).toMatchObject({ name: 'MyFantasyHeroJourney', display: 'standalone', start_url: './', scope: './' })
    expect(manifest.short_name.length).toBeLessThanOrEqual(12)
    expect(manifest.background_color).toBe('#0c0908')
  })

  it('has icons for Android and the iPhone home screen', () => {
    expect(manifest.icons.map(({ sizes }: { sizes: string }) => sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']))
    expect(indexPage).toContain('rel="manifest"')
    expect(indexPage).toContain('rel="apple-touch-icon"')
    expect(indexPage).toContain('content="HeroJourney"')
  })
})
