# Regex FSM

Type a regular expression and watch it turn into a state machine, one step at a time. It becomes an NFA, then a DFA, then the smallest DFA, and every step says what it did and why. [Try it here](https://regex-fsm.vercel.app).

![(a+b)*abb turning into an NFA with 14 states, a DFA with 5 and the smallest DFA with 4](docs/steps.gif)

Ibrahim Ahmed and I built it for CPSC 351 at the University of Calgary, where you do these constructions by hand. It writes regexes the way the course does, with `+` for "or" and `λ` for the empty string. A switch in the corner changes that to `|` and `ε`.

## The other pages

- **All three** runs one string through the NFA, the DFA and the smallest DFA together, and shows which states of each go with which.
- **Draw** tells you what your own machine accepts while you draw it. It can make it smaller or turn it into a regex.
- **Practice** asks for a machine or a regex. If yours is wrong, you get the shortest string it gets wrong. You can write a question of your own and send it to somebody as a link.
- **Combine** takes two regexes and builds one machine for both, for either, or for one and not the other.
- **Back to a regex** takes a machine apart until a regex is left. You pick which state goes next, and it matters. The machine above comes out at 12 letters one way and 30 another way.
- **Pumping lemma** is a game. The site says a language is regular and you have to prove it wrong.

It all runs in your browser, and there's no account.

## Is it right?

```bash
npm install
npx vitest --run tests/every-machine.test.ts
```

```
1000 random expressions, 1,275,000 answers, and RegExp agrees with all of them
```

That turns each expression into five machines, asks all of them about every string of up to seven letters, and compares the answers with JavaScript's own regex engine. The five are the NFA, the DFA, the smallest DFA, and the two other ways to a DFA that are under Options.

Practice doesn't compare your drawing with an answer key, because a question has many right answers. It walks your machine and a right one side by side, one letter further each round, and stops at the first place where only one of them accepts. The letters it took to get there are the string you see, so there's never a shorter one.

[docs/algorithms.md](docs/algorithms.md) goes through each construction and where it is in the code.

## Run it

You need Node 22.13 or newer.

```bash
git clone https://github.com/Abdalla-Eldoumani/regex-fsm
cd regex-fsm
npm install
npm run dev
```

`npm run test:run` runs all the tests. `npm run test:e2e` opens the built site in Chromium, and the first time it needs `npx playwright install chromium`.

## What it doesn't do

A letter is one character, so there are no classes like `[0-9]` and no `{2,5}`. A machine stops at 256 states. Back to a regex stops at six, because past that the labels cover the map.

MIT licensed.
