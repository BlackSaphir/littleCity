import { expect, it } from 'vitest'
import { MAX_THEMES, THEME_COLORS, addTheme, deleteTheme, editHouse, editTheme, startCity } from '../../src/model'
import { sampleCity } from '../sample'

const color = '#9a74d4'

it('deleting a theme keeps all its houses and tasks', () => {
  const before = sampleCity()
  const after = deleteTheme(before, 'work')
  expect(after.themes.map((t) => t.id)).toEqual(['free', 'health'])
  expect(after.houses).toEqual(before.houses.map((h) => (h.themeId === 'work' ? { ...h, themeId: null } : h)))
})

it('allows at most 6 themes', () => {
  let city = startCity()
  while (city.themes.length < MAX_THEMES) city = addTheme(city, { name: `Theme ${city.themes.length}`, color })
  expect(() => addTheme(city, { name: 'One more', color })).toThrow('up to 6')
})

it('keeps theme names unique, whatever their case', () => {
  const city = startCity()
  expect(() => addTheme(city, { name: ' work ', color })).toThrow('already')
  expect(() => addTheme(city, { name: 'unassigned', color })).toThrow('already')
  expect(() => editTheme(city, 'free', { name: 'WORK', color })).toThrow('already')
  expect(() => addTheme(city, { name: ' ', color })).toThrow('enter a name')
  expect(editTheme(city, 'work', { name: 'WORK', color }).themes[0]).toEqual({ id: 'work', name: 'WORK', color })
})

it('assigns houses only to themes that exist', () => {
  const city = sampleCity()
  expect(editHouse(city, 'gym', { themeId: 'free' }).houses.find((h) => h.id === 'gym')?.themeId).toBe('free')
  expect(editHouse(city, 'gym', { themeId: null }).houses.find((h) => h.id === 'gym')?.themeId).toBeNull()
  expect(editHouse(city, 'gym', { name: 'Sport' }).houses.find((h) => h.id === 'gym')?.themeId).toBe('health')
  expect(() => editHouse(city, 'gym', { themeId: 'gone' })).toThrow('no longer exists')
})

it('offers 8 colours that stand out on the dark label (contrast of at least 3:1)', () => {
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  expect(new Set(THEME_COLORS.map((c) => c.value)).size).toBe(8)
  for (const { value } of THEME_COLORS) {
    expect((luminance(value) + 0.05) / (luminance('#191930') + 0.05)).toBeGreaterThanOrEqual(3)
  }
})
