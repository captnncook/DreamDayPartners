export function signupWeddingLocation(city: unknown, province: unknown) {
  const locationCity = typeof city === "string" ? city.trim().slice(0, 120) : "";
  const region = typeof province === "string" ? province.trim().slice(0, 120) : "";
  return {
    ...(locationCity ? { locationCity } : {}),
    ...(region ? { province: region } : {}),
  };
}
