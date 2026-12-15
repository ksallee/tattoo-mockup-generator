---
name: verify
description: Drive the real tattoo app end to end (Design → Body → Place → Adjust) in Chrome at 1920 wide and read back what it shows. Use after any change to the app, before calling it done.
---

# Verify the tattoo app

Run the committed drive:

```sh
pnpm verify
```

- It starts its own dev server on port 5193 with `VITE_FAKE=1`: the browser talks to a local fake instead of Kie or Google, so nothing is spent. A fake task returns its first input image, so the "placed" result is the painted photo the app sent, which lets the drive check that the zone really reached the model's input.
- It drives a fresh browser profile in your installed Chrome at 1920 × 1080:
  1. Design: an idea and a style chip, generate, star a result, open it full screen, then generate a sheet of 4, find the designs on it and cut one out.
  2. Body: generate a photo and use it.
  3. Place: draw a rectangle zone and place.
  4. Adjust: pick changes, read the combined prompt, then Generate.
  5. Reload while a generation runs: the saved Kie task id is polled again and the image arrives.
  Along the way: a missing description is said on screen next to Generate, and an uncaught error shows a notice.
  Before all that it opens Settings and checks each provider's key link and models.
- It prints what it read back as JSON and exits 1 if a check failed. Screenshots go to `ref/verify/<time>/` (gitignored). Look at them.

The real thing, on Kie, one image per step, about $0.13:

```sh
pnpm verify -- --real
```

It needs `KIE_API_KEY` in the environment, which the drive puts into the app's Settings like a user would (the app has no server key; the browser calls Kie directly), and Kevin's go in the session, since it spends credits.

A change that breaks the drive fixes the drive in the same PR.
