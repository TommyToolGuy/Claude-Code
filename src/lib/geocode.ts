/**
 * Office address → map coordinates with the Google Geocoding API.
 * Only practice office addresses are ever sent to Google, never anything about
 * patients. Without GOOGLE_MAPS_API_KEY, the ZIP code's center is used instead.
 */
type FetchLike = (url: string) => Promise<Response>;

export type GeocodeResult = { latitude: number; longitude: number; source: "google" | "zip_centroid" };

export async function geocodeAddress(
  address: { addressLine1: string; city: string; state: string; zip: string },
  fallback: { latitude: number; longitude: number },
  key: string | undefined,
  doFetch: FetchLike = (u) => fetch(u),
): Promise<GeocodeResult> {
  const zipCenter: GeocodeResult = { ...fallback, source: "zip_centroid" };
  if (!key) return zipCenter;
  const q = new URLSearchParams({
    address: `${address.addressLine1}, ${address.city}, ${address.state} ${address.zip}`,
    components: `country:US|postal_code:${address.zip}`,
    key,
  });
  try {
    const res = await doFetch(`https://maps.googleapis.com/maps/api/geocode/json?${q}`);
    if (!res.ok) return zipCenter;
    const json = (await res.json()) as { status?: string; results?: { geometry?: { location?: { lat: number; lng: number } } }[] };
    const loc = json.status === "OK" ? json.results?.[0]?.geometry?.location : undefined;
    if (!loc) return zipCenter;
    // Sanity check: a result more than ~25 miles from the ZIP's center is probably wrong.
    if (Math.abs(loc.lat - fallback.latitude) > 0.4 || Math.abs(loc.lng - fallback.longitude) > 0.45) return zipCenter;
    return { latitude: loc.lat, longitude: loc.lng, source: "google" };
  } catch {
    return zipCenter;
  }
}
