export const source =
  'https://github.com/sortforge/sortforge/blob/841aa0f14e02e451ed51df545cfa8139199b29a8/'
export const papers = [
  {
    id: 'lower-bound',
    subject: 'Lower bounds',
    title: 'A 1.2709 n log₂ n lower bound for sorting networks',
    abstract:
      'Every sorting network on n wires requires at least 1.270894 n log₂ n − 18n comparators. A network-dependent distribution on binary inputs gives a leading coefficient above the 1.266435 barrier for continuous single-wire potentials with independent inputs.',
    file: 'sorting_lb',
    proof: 'SortingLowerBound',
    essay: 'lower-bound',
  },
  {
    id: 'young',
    subject: 'Constructions',
    title:
      'Littlewood 2-cores of Young diagrams and a machine-checked improvement to Van Voorhis’s sorting networks',
    abstract:
      'A quadratic inequality on parity classes of a Young diagram reduces the final merge on 256 wires to 835 comparators. The resulting network has size 3,639 and depth 41. Substitution in the Van Voorhis recursion gives S(65,536) ≤ 3,864,267.',
    file: 'main',
    proof: 'YoungCornerSort',
    essay: 'twelve-fewer',
  },
  {
    id: 'periodic',
    subject: 'Merging',
    title: 'Maximizing boundary shifts in periodic merging networks',
    abstract:
      'A periodic template with C comparators per row uses CR − σ comparators on R rows. An eight-comparator template for F(4, 4) increases σ from 9 to 11 at fixed C. Row-stride lifting propagates the saving to larger mergers.',
    file: 'periodic_merge',
    proof: 'PeriodicMerge',
  },
  {
    id: 'entropy',
    subject: 'Lower bounds',
    title: 'A 1.2451 n log₂ n lower bound for sorting networks',
    abstract:
      'Adding a variance term to binary entropy gives a lower bound of (6 − 3 log₂ 3) n log₂ n − O(n). The later 1.2709 bound improves the coefficient. This argument uses a closed-form potential.',
    file: 'sorting_lb_12451',
    proof: 'EntropyVariancePotential',
  },
]
