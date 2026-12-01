import { describe, expect, it } from 'vitest'
import { storyScript } from './storyScript'

describe('the story script', () => {
  it('is up to date with every chapter (run npm run story-script after changing the story)', async () => {
    await expect(storyScript()).toMatchFileSnapshot('../STORY_SCRIPT.md')
  })
})
