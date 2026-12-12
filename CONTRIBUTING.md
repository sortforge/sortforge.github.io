# Contributing to SortForge

## Write an essay

Create `src/content/essays/my-essay.mdx`. The filename becomes the URL slug at `/essays/my-essay/`.

```mdx
---
title: A working title
description: A sentence that tells readers what they can learn.
category: Sorting networks
format: Explorations
author: SortForge
revision: '2026-12-12'
artwork: weave
order: 6
draft: true
---

import Sorter from '../../components/Sorter.astro'

Start with the problem.

## The experiment

<Sorter />
```

Set `draft: false` to include the article. The home page lists essays by descending `order`. Use `Research` for a construction or proof and `Engineering` for measurements and implementation notes. Both formats lead with the result. Reserve `Explorations` for a guided argument that benefits from interactive figures. It appears under Expositions and has a full-width illustration. Use `arches`, `weave`, `vector`, `registers` or `bits` for the cover. To add a design, extend the artwork enum in `src/content.config.ts` and draw it in `src/components/Art.astro`.

Plain Markdown works too. To add interactive figures in MDX, put their tags on separate lines.

| Essay                                                   | Figures                                                                     |
| ------------------------------------------------------- | --------------------------------------------------------------------------- |
| Why zeros and ones are enough to test a sorting network | `<Sorter />`, `<Cutoff />`                                                  |
| How few comparisons can a sorting network use?          | `<Orders />`, `<Coins />`, `<Potential />`, `<FirstBit />`, `<Butterfly />` |
| A 3,639-comparator network for 256 inputs               | `<Passage />`, `<Young />`, `<Domino />`, `<GateTable />`                   |
| Constant-time sorting on x86-64                         | `<Lanes />`, `<Pace />`, `<Bench />`                                        |
| Sorting 256 integers with AVX-512                       | `<Kernel />`, `<Timing />`                                                  |

Use each figure once per article. Import the figures in the MDX file that uses them. Level-two headings make the table of contents.

## Refresh research data

The initial snapshots came from [sortforge](https://github.com/sortforge/sortforge/tree/841aa0f14e02e451ed51df545cfa8139199b29a8/records) and [ttsort](https://github.com/sortforge/ttsort/tree/49f1d96c0bd97bbed4a3ae67acc3cb9d9e19b5c7/bench). The importers read local checkouts. From the site directory run

```sh
npm run records -- --source /path/to/sortforge/records
npm run bench -- /path/to/ttsort/bench/README.md
npm test
npm run offline
```

The defaults assume sibling sortforge and ttsort checkouts. The records importer normalizes network fields, preserves comparator order, and regenerates the catalog and network downloads. It includes full sorting and median circuits only. Verification labels reflect upstream documentation. The site tests sample inputs and recalculate layer counts. They do not rerun the formal proofs.

Run `python3 public/experiment/merger.py public/networks/Sort_256_3639_41.json` to enumerate the final merger’s 27,873 test cases and reproduce the counterexample in the construction note.

The lower-bound figure evaluates the 35 knots, values, and slopes in `src/data/potential.json`. These are the first half of the symmetric spline in the [proof certificate](https://github.com/sortforge/sortforge/blob/841aa0f14e02e451ed51df545cfa8139199b29a8/paper/anc/cert.json). The graph uses floating point for illustration.

Check prose against any new data before publishing. The ttsort graphic keeps benchmark suites, data types, and units separate. A performance ratio compares measurements within one suite.

## Refresh the experiment

Run `python3 public/experiment/run.py /path/to/ttsort public/networks/Sort_256_3639_41.json` to regenerate the trace, disassembly and timings. The benchmark uses AVX2.

The reference table in `src/data/references.json` holds input sizes 29–64 from Bert Dobbelaere’s extended sorting and median tables, captured 2026-12-12. Preserve all size/depth alternatives when refreshing. The site compares against the smallest reference that fits the layer budget. At larger powers of two the baseline is Batcher odd-even mergesort.
