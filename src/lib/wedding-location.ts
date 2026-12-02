import { geocodeCity } from "./geocode";

export async function signupWeddingLocation(city: unknown, province: unknown) {
  const locationCity = typeof city === "string" ? city.trim().slice(0, 120) : "";
  const region = typeof province === "string" ? province.trim().slice(0, 120) : "";
  const coordinates = await geocodeCity(locationCity);
  return {
    ...(locationCity ? { locationCity, latitude: coordinates.latitude ?? null, longitude: coordinates.longitude ?? null } : {}),
    ...(region ? { province: region } : {}),
  };
}
