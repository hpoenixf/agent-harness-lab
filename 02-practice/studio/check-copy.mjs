import { readReport } from './01.mjs'
import { A, B } from './02.mjs'
import { difference, exportBoth } from './09.mjs'

export function inspect(report) {
  const refs = report.metrics.sources
  const metrics = difference(...refs)
  const same = [A, B].every((book, index) => {
    const format = report.sources[index]
    const limit = refs[index]
    return (
      format.book === book &&
      limit.book === book &&
      typeof format.version === 'string' &&
      format.version.length > 0 &&
      format.version === limit.version
    )
  })
  return { csv: exportBoth(metrics).csv === report.csv, same }
}

if (import.meta.main) {
  const [one, two] = process.argv.slice(2).map(readReport)
  console.log(inspect(one), inspect(two))
  console.log(inspect({ ...one, metrics: two.metrics }))
}
