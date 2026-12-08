import { expect, it } from 'vitest'
import { tabTitle } from '../web/src/adminTitle.ts'

it('titles the tab Sathi, then Sathi and the bank when one is open', () => {
  expect(tabTitle()).toBe('Sathi')
  expect(tabTitle('Lumen Bank')).toBe('Sathi · Lumen Bank')
})
