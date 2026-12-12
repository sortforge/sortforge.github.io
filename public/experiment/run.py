"""python3 run.py /path/to/ttsort /path/to/Sort_256_3639_41.json"""

import json
import os
import pathlib as pl
import re
import subprocess as sp
import sys
import tempfile

tt, network = map(lambda x: pl.Path(x).resolve(), sys.argv[1:3])
os.chdir(pl.Path(__file__).parent)


def output(*args):
    return sp.check_output(args, text=True).strip()


def run(*args):
    sp.run(args, check=True)


source = (tt / "src/ttsort_avx512.c").read_text()
body = source.split("void tt512_32_sort_256(")[1].split("if (!down)")[0]
trace = []
wires = list(range(256))
pairs = []
for line in body.split(";"):
    match = re.search(r"(MINMAX32_512|SPLIT512_\w+)\(v(\d+), v(\d+)\)", line)
    if match:
        name, a, b = match.groups()
        a, b = int(a), int(b)
        where = list(range(a * 16, a * 16 + 16)) + list(range(b * 16, b * 16 + 16))
        name = name.split("_")[-1]
        if name == "512":
            pairs.extend((wires[i], wires[j]) for i, j in zip(where[:16], where[16:]))
            trace.append(["minmax", a, b])
            continue
        group, chunk = {"EO": (4, 1), "U64": (4, 2), "Q128": (16, 4), "H256": (16, 8)}[
            name
        ]
        order = [
            x + base + r
            for bit in (0, 1)
            for base in range(0, 16, group)
            for x in (0, 16)
            for k in range(bit * chunk, group, 2 * chunk)
            for r in range(k, k + chunk)
        ]
    elif "_mm512_shuffle_epi32" in line or "_mm512_permutexvar_epi32" in line:
        a = int(re.search(r"v(\d+) =", line)[1])
        b = None
        mask = (
            1
            if "0xB1" in line
            else 3
            if "0x1B" in line
            else 7
            if "tt_fp_7" in line
            else 15
        )
        name = "reverse" + str(mask + 1)
        where = list(range(a * 16, a * 16 + 16))
        order = [i ^ mask for i in range(16)]
    else:
        assert not any(s in line for s in ("MINMAX", "SPLIT", "shuffle", "permutex"))
        continue
    trace.append([name, a, b, order])
    values = [wires[where[i]] for i in order]
    for i, value in zip(where, values):
        wires[i] = value
record = json.loads(network.read_text())["nw"]
assert len(record) == 3639 and len(pairs) == 4288 and len(trace) == 396
pl.Path("trace.json").write_text(json.dumps(trace, separators=(",", ":")))
# Eliminate moves by renaming wires, then relabel so outputs are in natural order.
remap = [wires.index(i) for i in range(256)]
regular = [(remap[a], remap[b]) for a, b in pairs]
with tempfile.TemporaryDirectory() as temp:
    tmp = pl.Path(temp)
    flags = ["-O3", "-mavx2", "-fno-strict-aliasing", "-I" + str(tt / "include")]
    run(
        "gcc",
        *flags,
        "-mavx512f",
        "-mavx512bw",
        "-mavx512dq",
        "-mavx512vl",
        "-c",
        tt / "src/ttsort_avx512.c",
        "-o",
        tmp / "kernel.o",
    )
    dump = output("objdump", "-d", "-Mintel", "--no-show-raw-insn", tmp / "kernel.o")
    block = next(
        b
        for b in dump.split("\n\n")
        if re.search(r"<tt512_32_sort_256[.>]", b.splitlines()[0] if b else "")
    )
    pl.Path("kernel.txt").write_text(block + "\n")
    for key, net in [("record", record), ("regular", regular)]:
        for lanes in [1, 8]:
            name = key + str(lanes)
            f = tmp / (name + ".c")
            with f.open("w") as c:
                print(
                    "#include <immintrin.h>\nvoid "
                    + name
                    + "("
                    + ("int" if lanes == 1 else "__m256i")
                    + " *x){",
                    file=c,
                )
                for a, b in net:
                    if lanes == 1:
                        print(
                            f"{{int a=x[{a}],b=x[{b}];x[{a}]=a<b?a:b;x[{b}]=a>b?a:b;}}",
                            file=c,
                        )
                    else:
                        print(
                            f"{{__m256i a=x[{a}],b=x[{b}];x[{a}]=_mm256_min_epi32(a,b);x[{b}]=_mm256_max_epi32(a,b);}}",
                            file=c,
                        )
                print("}", file=c)
            run("gcc", *flags, "-c", f, "-o", tmp / (name + ".o"))
    run(
        "gcc",
        *flags,
        "-ffunction-sections",
        "-Wl,--gc-sections",
        "bench.c",
        *tmp.glob("record*.o"),
        *tmp.glob("regular*.o"),
        tt / "src/ttsort_avx2.c",
        "-o",
        tmp / "bench",
    )
    with open("results.csv", "w") as csv:
        sp.run([tmp / "bench"], stdout=csv, check=True)
