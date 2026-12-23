// The kept copy of a photo, for when the original is gone.
import { isPopId, keptPhoto } from '../server/kept-photos.mjs';

export default async function handler(req, res) {
  const photo = isPopId(req.query.pop) ? await keptPhoto(req.query.pop).catch(() => null) : null;
  if (!photo) return res.status(404).json({ error: 'No copy' });
  res.setHeader('content-type', 'image/webp');
  res.setHeader('cache-control', 'public, max-age=604800, s-maxage=604800');
  return res.status(200).send(photo);
}
