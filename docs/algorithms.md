# How each construction works

Everything here is in `src/core`, which knows nothing about the page. The pages call it and draw what comes back. Where a page plays a construction, the code in `src/core/steps` returns the finished machine and the list of steps that led to it, so the steps you watch are the ones that built it.

A machine stops at 256 states or 2 seconds, whichever comes first, and a regex can have brackets 300 deep. Past that the page says it's too big.

## Reading the regex

`regex/tokenizer.ts`, `regex/parser.ts`

The course uses `+` for two things. Between two pieces it means "or", as in `a + b`, and after a piece it means "one or more", as in `a+`. The parser looks at what comes next. If something that can start a piece follows, it's an "or", and otherwise it's a repeat. So `a+b` is a choice and `ab+` is a repeat.

`\*` is a star you can match, `λ` and `ε` are both the empty string, and `∅` is the language with nothing in it.

## Regex to NFA

`steps/nfaSteps.ts`

Thompson's construction. Every piece becomes a small NFA with one start and one end, and the pieces are joined with λ-moves.

- A letter is two states and one move.
- `RS` puts a λ-move from the end of `R` to the start of `S`.
- `R + S` adds a new start that leads into both and a new end that both lead to.
- `R*` adds a new start and end, a way around `R` and a way past it. `R+` has no way past, and `R?` has no way around.

## NFA to DFA

`steps/subsetSteps.ts`

The subset construction. A state of the DFA is the set of states the NFA could be in after the same letters. It starts with everything the NFA can reach before it reads anything. Then for each set and each letter it works out where the NFA could be next, and a set it hasn't seen becomes a new state. The empty set is the dead state `∅`, so every state has a move on every letter.

## The smallest DFA

`steps/minimizeSteps.ts`

Moore's algorithm. States that can't be reached go first. The rest start in two groups, the ones that accept and the ones that don't. If a letter takes two states of one group to different groups, that group splits. When nothing splits any more, each group is one state.

## Straight to a DFA

Under Options on the Build page there are two ways that skip the NFA.

`algorithms/asuDirect.ts` works on the syntax tree. It numbers every letter in the regex and works out which numbers can come right after which. A state is the set of numbers that could come next. This is the method in the Dragon Book by Aho, Sethi and Ullman.

`algorithms/brzozowski.ts` uses derivatives. The derivative of `R` by `a` is a regex for whatever is left to read after an `a`. Every state is a regex like that, and it accepts if its regex matches the empty string. Regexes are simplified as they come up, so the same one is recognized the next time and the list ends.

## Back to a regex

`src/eliminate/takeOut.ts` for the page, `algorithms/gnfa.ts` everywhere else

State elimination. The machine gets a new start and a new end, and its moves become regexes. Then the states go one at a time. If you could go from `p` through `q` to `r`, then without `q` the move from `p` to `r` has to cover that. It gets the way in, then `q`'s loop as often as you like, then the way out. The last move left is the answer.

The order doesn't change the language, but it changes how long the regex is. `gnfa.ts` always takes out the state with the fewest ways through it.

## Two machines at once

`algorithms/product.ts`, `algorithms/complement.ts`

To combine two DFAs, run them both on the same string. A state is a pair, one from each. "In both" accepts when both halves do, "in either" when at least one does. The complement swaps the states that accept with the ones that don't. That only works on a DFA with a move for every letter, so the missing ones go to a dead state first.

## Checking an answer

`algorithms/equivalence.ts`

This one also runs two DFAs at once, breadth first from the two start states. The first pair where only one side accepts is a difference. Breadth first goes through the strings from the shortest up, so the string that led there is a shortest one that tells the two apart. If the search runs out of new pairs, the two accept the same strings.

## Strings that don't contain something

`algorithms/avoidance.ts`

"Don't have a regex yet?" can write a regex for things like "strings that don't contain `aba`". It builds the DFA first and turns that into a regex. The DFA remembers how much of `aba` it has just read. When a letter doesn't fit, it goes back to the longest start of `aba` that the last letters still match.
