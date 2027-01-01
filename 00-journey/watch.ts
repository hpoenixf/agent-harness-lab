// Appendix 3. Replay the same five prices on each trading day.
import assert from 'node:assert/strict'
const [version, policy, span] = process.argv.slice(2)
assert(['old','fixed'].includes(version) && ['daily','once'].includes(policy) && ['1','2'].includes(span))
let active = true, last: number | undefined
const actual: number[] = []
for (let day = 0; day < Number(span); day++) {
  let hits = 0
  for (const price of [99,100,101,99,100]) {
    const crossed = last !== undefined && last < 100 && price >= 100
    last = price
    if (!active || !crossed || hits > 0) continue
    hits++
    if (version === 'old' || policy === 'once') active = false
  }
  actual.push(hits)
}
const expected = (policy === 'daily' ? [1,1] : [1,0]).slice(0, Number(span))
console.log(version, policy, 'expected', expected, 'actual', actual)
if (actual.some((n,i) => n !== expected[i])) process.exitCode = 1
