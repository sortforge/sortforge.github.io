export const source =
  'https://github.com/sortforge/sortforge/blob/9399aec276c44d87ee8361e077ae47ec67d6c49b/'
export const papers = [
  {
    id: 'subtree-budget',
    subject: 'Constructions',
    title:
      'An entropy budget in every subtree: binary image compression by disjoint pairings and a sorting bound below eight',
    abstract:
      'Choosing disjoint pairings in a complete binary tree so that every subtree’s realized transition costs fit inside its input entropy contracts mean potential by 0.9392 per level. Rounding the leaves produces a binary cover below 5.531 comparisons per wire per bit, and reserve transfer gives S(N) ≤ 7.324475 N log₂ N + O(N). The construction is existential with a galactic threshold.',
    file: 'subtree_budget',
    proof: 'SubtreeBudgetSort',
  },
  {
    id: 'split-price',
    subject: 'Lower bounds',
    title: 'A 1.4 n log₂ n lower bound for sorting networks through deferred comparator outputs',
    abstract:
      'Every sorting network on n wires requires at least 1.4 n log₂ n − O(n) comparators. Leaving both outputs of a fresh-meets-known comparison undecided under order promises allows the credit function to exceed the 1.381417 whole-tree barrier, with a local-rule ceiling of 1.4025.',
    file: 'split_price',
    proof: 'SplitPriceLB',
  },
  {
    id: 'terminal-caps',
    subject: 'Constructions',
    title: 'Moving comparisons across Young diagram merges',
    abstract:
      'Finite terminal certificates and a triangular corner inequality prune binary folds across Young diagram merge boundaries, giving S(2^m) ≤ 2^m (¼ m² − 0.414194 m + O(1)) for all m ≥ 1. Concrete networks reach S(512) ≤ 9,325, S(1,024) ≤ 23,091, S(65,536) ≤ 3,860,681, and S(131,072) ≤ 8,769,427.',
    file: 'terminal_caps',
    proof: 'TerminalCaps',
  },
  {
    id: 'corner-lift',
    subject: 'Merging',
    title: 'When local sorting errors cancel: a scale transfer theorem for comparator networks',
    abstract:
      'Every failing residue class of a Young-diagram corner merger forces a partner state that the next merge absorbs at zero extra cost. This transfers the full finite boundary saving to every dyadic scale, yielding S(2^m) ≤ 2^m (¼ m² − 0.413601 m + O(1)) and S(65,536) ≤ 3,860,979.',
    file: 'corner_lift',
    proof: 'CornerLift',
  },
  {
    id: 'two-value',
    subject: 'Lower bounds',
    title: 'The first failure of the two-value formula',
    abstract:
      'A 183-comparator network on 93 inputs selects the two largest keys while touching at most 15 comparators, refuting Van Voorhis’s bound of 16. A localized Kraft inequality and integer dynamic program show 93 is the unique counterexample through 512 inputs, implying S(48) ≥ 252, S(63) ≥ 358, and S(64) ≥ 364.',
    file: 'two_value',
    proof: 'TwoValue',
  },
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
