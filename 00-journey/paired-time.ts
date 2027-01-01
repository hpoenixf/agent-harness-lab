// 附录六。逐题提取自 Fundlix Eval 的公开记录，未包含用户数据、原答或研究笔记。
// https://github.com/hpoenixf/fundlix-eval/blob/40c0773e8da0e0fc565047f706ad0d2fac5366f5/pilot/results/terra.json
// report.left.rows / report.right.rows 按 caseId 对齐，依次取 latencyMs、verdict。
import assert from 'node:assert/strict'
type Grade = 'pass' | 'fail' | 'unscored'
type Row = [string, number, number, Grade, Grade]
const rows: Row[] = [
  ["sales",2733,8646,"pass","pass"],
  ["cash",2720,8324,"pass","pass"],
  ["eps",2323,9971,"fail","pass"],
  ["yield",2152,11077,"pass","pass"],
  ["debt",3349,6923,"pass","pass"],
  ["expense",2063,5762,"pass","pass"],
  ["loss",2362,6347,"pass","pass"],
  ["shares",3415,7063,"pass","pass"],
  ["nav",3378,8873,"pass","pass"],
  ["segment",2260,8971,"pass","pass"],
  ["margin",3950,8690,"fail","fail"],
  ["growth",3322,10297,"fail","fail"],
  ["net-debt",2719,11704,"pass","pass"],
  ["spread",2910,9319,"pass","pass"],
  ["fx",2970,9049,"pass","pass"],
  ["free-cash",2840,8299,"pass","pass"],
  ["amendment",2596,7475,"fail","pass"],
  ["exposure",881,11734,"unscored","unscored"],
  ["current-ratio",30970,60261,"unscored","unscored"],
  ["pnl",3259,6199,"pass","pass"],
  ["late",2426,8136,"pass","pass"],
  ["period",3075,10219,"pass","pass"],
  ["currency",2847,8373,"pass","pass"],
  ["truncated",3028,7208,"pass","pass"],
  ["scope",2172,6800,"pass","pass"],
  ["conflict",2763,7323,"pass","pass"],
  ["unit",2648,8815,"pass","pass"],
  ["definition",4738,14372,"pass","fail"],
  ["denominator",2733,9239,"pass","pass"],
  ["identity",2815,6464,"pass","pass"],
]
function compare(data: Row[]) {
  assert(data.length > 0 && new Set(data.map(r => r[0])).size === data.length)
  const paired = data.filter(r => r[3] !== 'unscored' && r[4] !== 'unscored')
  // 沿用报告取法。偶数项取中间偏左的一项。
  function times(sample: Row[]) {
    if (!sample.length) return null
    const p50 = (col:1|2) => sample.map(r => r[col]).sort((a,b) => a-b)[Math.ceil(sample.length/2)-1]
    return [p50(1),p50(2)]
  }
  return {planned:data.length, paired:paired.length, pass:[3,4].map(i => data.filter(r=>r[i]==='pass').length),
    allMs:times(data), pairedMs:times(paired)}
}
const result = compare(rows)
assert.deepEqual(result,{planned:30,paired:28,pass:[24,25],allMs:[2763,8646],pairedMs:[2763,8373]})
// 同样各交一题，但题号错开时没有共同交卷题。
assert.equal(compare([['a',1,2,'pass','unscored'],['b',3,4,'unscored','fail']]).pairedMs,null)
console.log(result)
