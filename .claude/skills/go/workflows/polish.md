# POLISH — improve UX, visual design and interaction

**Frame (P1).** Name the surface (pages, components, flows) and what "better" means in checkable terms
(hierarchy, spacing rhythm, contrast, touch-target size, motion, empty/error/loading states, copy).
Acceptance always includes: no functional regression (tests pass); no horizontal scroll at the phone
viewport; nothing that works only on hover; the project's quality bars from the status.

**Run.**
1. **Use the project's own design authority first**: `DESIGN.md`, tokens, an installed design skill
   (for example `/impeccable`). Those override your taste.
2. **Baseline.** Capture before-screenshots at phone (390×844) and desktop (1440 wide) if a browser is
   available. If none is: say so now; visual criteria will stay NOT VERIFIED.
3. **Change in small, reversible commits**, one concern each. Reuse existing tokens and components; no
   new dependencies or fonts without a recorded decision.
4. **After-screenshots**, same viewports and states.
5. **Review.** `hx-design-reviewer` gets before/after paths and the criteria (P7). Fix blocker/major.

**Report** the screenshot paths as evidence. Emulated viewports are not real devices: say so.
