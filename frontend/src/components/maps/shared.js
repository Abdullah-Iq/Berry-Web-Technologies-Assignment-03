export const PAKISTAN = { lat: 30.3753, lng: 69.3451 };

export const locate = () => new Promise((resolve, reject) => {
  if (!navigator.geolocation) return reject(new Error("This browser cannot share your location."));
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude }),
    () => reject(new Error("Your location is not available. Allow location access and try again.")),
    { timeout: 10_000 },
  );
});
export const directionsUrl = ({ lat, lng }) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
