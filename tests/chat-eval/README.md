# Chat evals

Asks a real model 22 questions through the app's own chat code, and checks each last reply against
the safe-to-spend calculation: the right yes, tight or no, the right price checked, the right
figures repeated, no amounts nobody gave, and only what the person said saved.

```bash
pnpm --filter @switch/tests eval:chat                                      # every question, 3 times
pnpm --filter @switch/tests eval:chat --cases yes,tight,no --repeats 1     # a quick look
pnpm --filter @switch/tests eval:chat --model anthropic/claude-haiku-5.5   # try another model
```

It needs `DATABASE_URL` with the migrations run, and `OPEN_ROUTER_API_KEY`. It makes and deletes its
own `chat-eval-…@switch.app` people. Each run costs money on OpenRouter. Replies are kept in
`results/`, which git ignores.

## How it works

`cases.ts` holds the questions. Prices are set from the account's figure on the day, so "tight" is
always tight. The right answer is worked out by the calculation, not read from the model's tool call.
`score.ts` uses plain rules, with no judge model. A reply from a fallback model is left out and listed.

## Results

None yet: it hasn't been run with a real model. It has only been tried on a scripted stand-in, to
check that it passes right replies and catches wrong ones.

## What the score won't show

- The rules read the first two sentences for the answer. An odd wording can be marked wrong, so read
  the misses before changing the prompt.
- An amount can be a real one with the wrong label. Only the main figures are checked for that.
- The accounts are made up, and all the questions but one are in English.
