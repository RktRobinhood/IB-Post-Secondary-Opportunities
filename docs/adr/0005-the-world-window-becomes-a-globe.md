# One illustrated globe, with the list as fallback

Home and the country index show the pastel globe in a graduated brass ring
on a wooden stand. The holder fades as the camera moves in and returns
when the camera pulls back to the world. The camera follows the
same route in reverse when a reader steps back. A seeded texture gives the
globe moving cloud cover and two layers of cloud during a flight. Markers
fade out before the new set appears. The map uses Natural Earth borders
from the first frame and adds finer coastlines at country scale.

The globe turns slowly while the world is visible. Holding or dragging
takes control. The explorer animates on every computer, whatever the system's
reduced-motion setting (owner's decision, 22 December 2026: many desktops have
animation switched off without their reader knowing). One pause button stops
rotation, flights and the living atlas, and the choice is saved. The small
globes on other pages have no button and follow the system. Rendering pauses
offscreen.

Continent and country maps carry a living atlas (`atlas-life.js`, drawn by
`atlas-art.js` and its siblings): ships on old sea routes, wildlife, landmarks, and now and then
a monster. It is one canvas under the pins, hidden from assistive technology,
and the map is complete without it. Every figure answers a press, but a pin
always wins. Universities come first (owner, 23 December 2026): figures stay
small and few, carry no labels or tooltips, and the land shows heritage,
living cultures and today's engineering, so that exploring is rewarded.
Sacred places and living communities' work are lit when pressed, never made
comic. The cast
belongs to the globe, not to the selection: choosing a country changes nobody,
the camera's place and height decide who shows, and only a den long out of
sight is given somebody new. Such a visit draws a
few animals afresh from that country's own list, and they wander within it; small boats keep to lakes;
monsters have fixed
lairs, where one looks out now and then, and hunt by chance; creatures surface only where their whole body is over water. A bridge
needs water under it. The Great Wall, the Nile, the Amazon and the Great
Barrier Reef are drawn along their course. Nothing blinks out; it fades. A landmark is drawn only
where its whole foot is on dry ground, unless it belongs in the water. Compass roses are
printed on the open ocean and never move. A landmark never moves with the camera: a real place stands on its
own coordinates, and set dressing keeps one spot away from universities. The
sea is the livelier part; a small shader (`atlas-water.js`) draws it. Routes are illustrations of well-known ports of call, not charts;
a test keeps them off the land.

Continent labels and country markers count universities. The country list
also shows flags. Selecting a country frames its universities, with a link
to the country guide and a list alongside or below the map. Selecting a
red pin previews the university and offers a link to its page.

On narrow screens, **Explore globe** expands the same map and controls into
a full-screen dialog. Back steps out and Close returns to the page with the
current selection. The list remains available without JavaScript or WebGL.
The initial still matches the Europe-facing globe.

See #79 and #83 for the renderer history and #93 for mobile follow-up.
This decision supersedes the former flat-map and multi-mode descriptions
in ADRs 0004, 0005 and 0007. Git history retains the earlier descriptions.
