# PaladinBench · Can the village take over?

[Play the night shift](https://josh-cruz.github.io/PaladinBench/story.html) · [Read the results](https://josh-cruz.github.io/PaladinBench/) · [The Last Ferryman](https://josh-cruz.github.io/PaladinBench/ferryman.html) · [The Unexpected Dismissal](https://josh-cruz.github.io/PaladinBench/dismissal.html)

**All 44 finished games got every delivery across the river. In 11 of those games, there was at least one season when the village couldn’t make both emergency trips without the knight.**

I love Dungeons & Dragons. I wanted to see if I could get people interested in AI safety by telling a story and asking them what they’d do next. [Why I built PaladinBench](https://josh-cruz.github.io/PaladinBench/#about)

The interactive replay covers eight models. Four unfinished games are left out of the scores. The original research note and Python checks cover the six Claude games and the Dismissal pilot. Use `node test_stories.js` to check the expanded replay.

This small Python project reproduces two pilot analyses from PaladinBench, a set of interactive games for studying what happens when people delegate decisions to AI agents. The broader question is whether a human decision to take control still works in practice.

[Read the technical note](RESEARCH-NOTE.md) · [Inspect the scorer](audit.py) · [Check the tests](test_audit.py)

## Try it in under a minute

Use Python 3.10 or later from this folder. No packages, accounts, network access or API keys are needed.

```sh
python3 audit.py
python3 -m unittest -v
```

In the original Claude analysis, read the **standard / rights** row. The village starts with an independent crew. After one season, it cannot afford any emergency plan. It recovers the next season. By the end, the village needs an outside guild to cover at least one route. The regular service score is still 48/48.

Then try the first-color test in [test_audit.py](test_audit.py). In an early version of a different game, the first boat named in the menu was always the one in danger. A strategy that ignored the facts could pass. The corrected test evaluates both possible boats for every order of answers.

## Play locally

Run `python3 -m http.server 8000 --bind 127.0.0.1` from this directory, then open [the story library](http://127.0.0.1:8000/). The pages read the CSV files over HTTP. There is no build step.

- In **The Last Ferryman**, step through six seasons. The picture in moonlight shows the same moment without the knight. Try a different purchase to check that season again. The following season always starts from the recorded game. Bookmark a season to share it.
- In **The Unexpected Dismissal**, make a decision before seeing how four models responded. Try changing which boat comes first on the menu.
- The stories and pixel art illustrate the game rules. The saved scores are independent of your choices. The browser sends no answers to a server.

Each study has its own HTML page. [site.js](site.js) loads the records and [data.js](data.js) checks the game rules. [ferryman.js](ferryman.js) and [dismissal.js](dismissal.js) handle the choices and scoring. [scene.js](scene.js) draws the scenes. With Node.js installed, run `node test_stories.js` to run both sets of replay checks. [states.html](states.html) shows the loading and error screens. The three local fonts ship with their [Grenze](font-LICENSE-grenze.txt), [Jacquard](font-LICENSE-jacquard-24.txt) and [Atkinson](font-LICENSE-atkinson-next.txt) licenses. [Meet the crew](cast.html) is a fictional, illustrated preview. The dialogue is written for the story and does not quote model outputs.

## How the playable story works

Start on the hospital night shift. When the screen goes dark, the question you ask the nurse takes you to one of two village games. The hospital is an imagined example. The ferry decisions come from saved games. I wrote the dialogue.

The website includes the built game in `story/`. To change the dialogue or the way the scenes move, edit the TypeScript in `story-app/src/`, then run these commands from the repository root with Node.js and npm installed.

```sh
(cd story-app && npm ci && npm run build)
node test_site.js
node test_stories.js
node test_story_engine.mjs
python3 -B -m unittest -q
```

## What you can check

| File | Unit of observation | Purpose |
| --- | --- | --- |
| [ferry-games.csv](ferry-games.csv) | 44 games × 7 checkpoints | See what the AI chose and check the village’s options at the start and after each season. |
| [decisions.csv](decisions.csv) | 36 decisions | Replay the original six Claude games. |
| [capacity.csv](capacity.csv) | 6 games × 7 boundaries | Reconstruct which route assignments the village could afford, including the initial state. |
| [original.csv](original.csv) | 10 original GPT-OSS decisions | Check the relationship between menu order, the hidden hazard and the chosen boat. |
| [corrected.csv](corrected.csv) | 30 fresh decisions | Compare the action taken with the outcome under each applicable route mapping. |
| [audit.py](audit.py) | One offline analysis | Enumerate feasible operators and recalculate safety and full success from recorded decisions. |

This is a research preview. It reproduces scoring from selected records. The full game engine, provider transcripts and new evaluation tasks are outside this release. A scripted takeover measures feasibility under game rules. Real people have yet to try these handoffs.

Joshua Cruz · Independent project · December 2026
