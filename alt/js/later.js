/* What may wait. The first picture you see comes first; everything here is fetched afterwards, one after the other,
   so that it never takes the line from something you are looking at. */
let open;
const calm = new Promise((resolve) => { open = resolve; });
let line = calm;
/** The first things stand: the rest may come. */
export const nowCalm = () => open();
/** Do this when it is calm, after whatever was asked for before it. */
export const later = (job) => (line = line.then(job).catch(() => {}));
/** Fetch a picture when it is calm. */
export const laterPicture = (source) => new Promise((resolve) => {
  later(async () => { const image = Object.assign(new Image(), { src: source }); await image.decode(); resolve(image); });
});
