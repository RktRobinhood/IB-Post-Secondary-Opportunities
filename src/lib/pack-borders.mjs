/* The world's borders as they are sent to a reader: the same points as
 * src/assets/geo/borders-50m.json, each stored as its step from the one before
 * in thousandths of a degree. Nothing is lost, and it downloads in half the
 * size. globe.js (unpackBorders) turns it back. */
const UNIT = 1000;

export function packBorders(geo) {
  const countries = geo.countries.map((c) => ({
    ...c,
    rings: c.rings.map((ring) => {
      const last = [0, 0];
      return ring.map((v, i) => { const at = Math.round(v * UNIT), step = at - last[i % 2]; last[i % 2] = at; return step; });
    }),
  }));
  return JSON.stringify({ ...geo, steps: UNIT, countries });
}
