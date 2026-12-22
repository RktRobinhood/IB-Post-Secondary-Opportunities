# One illustrated globe, with the list as fallback

Home and the country index show the pastel globe in a graduated brass ring
on a wooden stand. The holder fades as the camera moves in and returns
when the camera pulls back to the world. The camera follows the
same route in reverse when a reader steps back. A seeded texture gives the
globe moving cloud cover and two layers of cloud during a flight. Markers
fade out before the new set appears. The map uses Natural Earth borders
from the first frame and adds finer coastlines at country scale.

The globe turns slowly while the world is visible. Holding or dragging
takes control, and Play or Pause saves the reader's choice. Reduced motion
makes flights instant and disables idle rotation by default. Readers can
choose **Animate zoom** independently of rotation. This saved choice affects
only the globe. Rendering pauses offscreen.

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
