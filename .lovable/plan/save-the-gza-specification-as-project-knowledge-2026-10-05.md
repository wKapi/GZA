# Save the Gza specification as project knowledge

The 32-page specification describes the current home page exactly: 8 sections, the Georgian/English switch, light/dark mode, search with suggestions, the shuffling card deck, tutor filters and sorting, the 4-question match quiz, the trust animations, the earnings calculator, the newsletter form, the mobile dock and toasts. It also lists known gaps, for example no accounts, no real booking or payment, and saved hearts that reset.

## What will be done
1. Save the spec's key rules to project memory so every future change follows them:
   - Concept: "the road" and the orange route line used as the signature element
   - Colour palette, fonts, breakpoints and the reduced-motion rules
   - Order of the sections and what each interactive feature does
   - Demo data: 9 tutors, 16 subjects, 6 categories, plus the reviews and their counts
   - Behaviour details: toast lasts 3.6 s, deck rotates every 3.8 s, match score kept between 70 and 97%, language and theme saved in the browser
   - Known gaps, kept as a list of possible next steps
2. Check the current home page against the spec and list any differences. Nothing on the page changes in this step.

## Technical details
- Memory files: `mem://design/gza-visual-system`, `mem://features/gza-interactions`, `mem://features/gza-data`, `mem://features/gza-known-gaps`, plus the Core lines in `mem://index.md`.
- The comparison reads `src/gza/boot.ts`, `markup.ts` and `gza.css` and reports differences only.
