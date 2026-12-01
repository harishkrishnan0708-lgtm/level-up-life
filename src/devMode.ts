/**
 * Developer mode, for demoing and testing: every chapter opens in any order, the army can march any time, and a small
 * panel can raise the hero's level and coins. Only in the development build, and only when the address ends in `?dev`,
 * so the public game and real players never see it.
 */
export const DEV_MODE = import.meta.env.DEV && typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('dev')
