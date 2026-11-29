# Search tests

The homepage search answers from the facts on this site, in the visitor's browser. These files
are its tests. `npm run eval:search` scores them, writes the numbers shown on the homepage, and
runs before every build. Add `-- -v` to list every miss.

| File | Use |
|---|---|
| `held-out.json` | Interview questions quoted from the published lists named in the file, plus off-topic questions and technologies the site does not list. Never used to train or weight the search. |
| `dev.json`, `dev-2.json` to `dev-6.json` | Questions used while tuning. Three of them, and the set quoted from published lists in `dev-5.json`, started as held-out sets and were moved here once their misses had been looked at. |

A question passes when one of the top three facts is one it expects (`facts`, by id). Off-topic
questions pass when the search declines. Questions whose evidence has been edited off the site are
skipped, and so are technologies once the site lists them. The tuning questions were written for this
site, so treat that score as a regression check rather than an estimate of how the search does on
strangers' questions.

## How the search works

1. **Question match.** Each fact lists the questions it answers (`lib/mind/questions.ts`).
2. **Words.** Exact and near-exact words, common ways of saying the same thing, and similarity
   from a small embedding model. Named technologies only match word for word, in the part of the
   answer a visitor can see.
3. **Refusal.** A logistic regression trained on the tuning questions decides whether the evidence
   is strong enough to answer (`scripts/train-refusal.ts`). Personal topics are never answered.

The model is a reduced copy of
[minishlab/potion-base-4M](https://huggingface.co/minishlab/potion-base-4M) (MIT), built by
`scripts/build-search-model.mjs`.
