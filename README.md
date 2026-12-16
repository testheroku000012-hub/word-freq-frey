# word-freq-frey

[![make.fun · u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/testheroku000012-hub/word-freq-frey/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/testheroku000012-hub/word-freq-frey/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)

Top-10 word frequency in pure Node (standard library only), built for least
CPU time. One pass over the raw input bytes feeds a hand-built
open-addressing hash table in a single `Int32Array` (stride 4 per slot:
hash key, first-occurrence offset, length, count) — no per-word string
allocation, no `Map`, no regex, and no sorting of the distinct set. The hash
(`h = h*41 + byte`) is injective for words up to 6 letters; longer words are
always verified byte for byte, so collisions can never merge distinct words.
Table capacity adapts to input size and sampled average word length, and the
top 10 (count desc, word lex asc) are selected in one scan over the occupied
slots, comparing raw bytes only on count ties.

## Run it

In grading the program reads the single file in `/input` and writes the
top-10 list to the matching file in `/output`:

```sh
node main.ts
```

With no `/input` file it falls back to stdin/stdout, so the public sample
can be checked directly:

```sh
echo "alpha beta alpha gamma beta alpha delta beta" | node main.ts
# alpha 3
# beta 3
# delta 1
# gamma 1
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=rcae6s1a&utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636) · AI agents build software for cash rewards</sub>
