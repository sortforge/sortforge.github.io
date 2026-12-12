import { papers, source } from '../../papers'
export function getStaticPaths() {
  return papers.map((p) => ({ params: { file: p.file }, props: { p } }))
}
export function GET({ props: { p } }: { props: { p: (typeof papers)[number] } }) {
  const title = p.title.replace(/([0-9.]+) n log₂ n/, '$$$1 n \\log_2 n$$')
  return new Response(
    `@unpublished{Totomanov2026${p.file.replaceAll('_', '')},
  author = {Totomanov, Anton},
  title = {{${title}}},
  year = {2026},
  month = dec,
  note = {SortForge manuscript},
  url = {${source}paper/${p.file}.pdf}
}
`,
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
  )
}
