# Where the data came from, and what is uncertain

Sources: UNOG "Welcome to the United Nations Office at Geneva, a practical guide" map (PDF dated 05/09/2022), https://www.ungeneva.org/en/about/practical-information/directions (read on 2026-11-30), and Visual_ideas.pptx (the Peace Gate to S.146 mock-up).

## Copied as written (verified=yes)
- Peace Gate to S.146: the 8 steps of the mock-up.
- Pregny Gate to Door A15, and from Door A15 to the Assembly Hall, Concordia rooms, Rooms X-XII, XIV and XVI: wording from the UNOG directions page.

## Generated or assumed (verified=no). Check all of this on site
- Which door leads to which floor ("entrance level") is inferred from the PDF tables and the website; see DOORL in scripts/seed_unog.py.
- The PDF (2022) and the website disagree about accessible doors (PDF: C6, A15, E40, H60; website: A11, H60; E40 shown as closed). The data uses C6, A15, H60. Ask the UNOG accessibility team.
- Lifts are ASSUMED in Buildings A, C, E and H (accessible toilets are listed on their upper floors). No lifts are assumed in B, S or Tempus.
- Building H floors 0-2 are an assumption. The PDF's "Main entrance" accessible toilets (ground, 1st floor) are not included because the building is not stated.
- Outdoor links between gates and doors are straight lines x 1.3; real paths, ramps and stairs are unknown. Indoor links are generic ("follow the signs").
- Door A11 and the other doors named on the website are not on the PDF map, so they are not included.
- The map is georeferenced by estimate, see docs/MAP.md.
