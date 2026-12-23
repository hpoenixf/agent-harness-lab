export function rank(query, pages) {
  const hits = [];
  for (let i = 0; i < pages.length; i++) {
    const vector = pages[i].vector;
    let score = 0;
    for (let j = 0; j < query.length; j++) {
      score += query[j] * vector[j];
    }
    hits.push({ page: i + 1, score });
  }
  hits.sort((a, b) => b.score - a.score);
  return hits.slice(0, 2);
}
