"""python3 merger.py Sort_256_3639_41.json  (Python 3.10+)"""

import json
import sys

with open(sys.argv[1]) as f:
    record = json.load(f)
assert record["id"] == "Sort_256_3639_41"
suffix = record["nw"][2804:]
assert len(suffix) == 835


def inputs():
    # z00, z01, z10, z11 satisfying the four linear skew bounds.
    for a in range(65):
        for b in range(max(0, a - 8), a + 1):
            for c in range(max(0, a - 8), a + 1):
                for d in range(max(0, b - 8, c - 8), min(b, c) + 1):
                    yield a, b, c, d


def check(counts):
    a, b, c, d = counts
    # Row parity is the low bit of each wire index.
    zeros = a, c, b, d
    x = [int(i // 4 >= zeros[i % 4]) for i in range(256)]
    for i, j in suffix:
        if x[i] > x[j]:
            x[i], x[j] = x[j], x[i]
    return [i for i in range(255) if x[i] > x[i + 1]]


total = passed_bound = linear = quadratic = 0
for counts in inputs():
    a, b, c, d = counts
    k = abs(a - b - c + d)
    total += 1
    errors = check(counts)
    if k * (k - 1) // 2 <= min(d, 64 - a):
        assert not errors, (counts, errors)
        passed_bound += 1
    elif errors:
        if a > b + c + 1 or 64 - d > 64 - b + 64 - c + 1:
            linear += 1
        else:
            if counts == (5, 2, 2, 2):
                assert errors == [10]
                print("Example and inversion indices:", counts, errors)
            quadratic += 1

print("Skew bounds:", total, "Corner bound:", passed_bound)
print("Failures outside linear corners:", linear, "Pure quadratic failures:", quadratic)
assert (total, passed_bound, linear, quadratic) == (27873, 25017, 384, 556)
