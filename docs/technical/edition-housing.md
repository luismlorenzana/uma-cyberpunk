# Edition Homestretch roster and housing

Open Homestretch from the private [edition preview](edition-frame.md). The roster shows all 250 edition Umas, their parties, combat roles and ship jobs. Quarters shows residents who have arrived. Ship and bond chapters label their Story availability in the member profile.

## Boarding and save format

A pair arrives when its shared boarding chapter completes and both party flags are set. The pair contributes ten seats in one save update. Use the edition seat ID as the reservation key for both outfit seats and Ranker board seats. The existing speaker reference remains available for dialogue. A partial boarding record admits zero residents. Finish both Act I routes and use **Resume boarding** to complete the two flags together. Use the saved boarding release when present.

Housing and the selected resident live alongside GH1 progress in the edition's device save. Existing saves initialize housing from completed boarding chapters on load. Pending scenes and battles retain their archived release. The frame and authored saves use their existing separate keys. The production build keeps its four-act entry and save flow.

## Capacity and assignments

| Station housing | Capacity |
| --- | ---: |
| Core Quarters | 20 private cabins |
| Habitat A | 100 private cabins |
| Habitat B | 160 private cabins |
| Reserve | 30 berths |

Room IDs combine the module and its local slot. Preserve existing valid assignments. Give vacant private cabins to reserve residents first, then to waiting residents, with priority from boarding completion order and seat ID. Overflow uses reserve berths and then **Awaiting a room**. Boarding itself depends on Story progress.

Quarters supports name, party and room search, pagination, and confirmed moves to vacant private cabins. A rejected move leaves the current reservation in place. Habitat capacity reads from the edition save's installed modules. Quarters displays the next expansion's cost and build time. The Engineering packet will supply the habitat build actions.

## Preview acceptance

Use the GH1 frame pack and the `edition-preview` web build. The browser review completes each of the 25 boarding chapters after loading the Act I prerequisite completions into an isolated edition save. It checks overflow with 60 residents, then verifies private housing for all 250 after loading installed-habitat states. Also review partial boarding repair, an actual cabin move, reload, roster search, and a GH1 battle resumed from its pinned release. Keep preview saves and acceptance records in ignored content.
