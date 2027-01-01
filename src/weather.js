// The weather from open-meteo.com, only when the user asks. Nothing but the name of the town is sent, and then its place on the map.
const KINDS = [[[0], 'Clear sky'], [[1, 2], 'Partly cloudy'], [[3], 'Cloudy'], [[45, 48], 'Fog'], [[51, 53, 55, 56, 57], 'Drizzle'], [[61, 63, 80, 81], 'Rain'], [[65, 66, 67, 82], 'Heavy rain'], [[71, 73, 75, 77, 85, 86], 'Snow'], [[95, 96, 99], 'Thunderstorm']];
const kind = (code) => KINDS.find(([codes]) => codes.includes(code)) || [[], 'Hard to say'];
function createWeather({ get = async (url) => { const r = await fetch(url, { signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error(`weather ${r.status}`); return r.json(); } } = {}) {
  return {
    async place(name) {
      const r = await get(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=1&language=en&format=json`), p = r.results?.[0];
      return p ? { name: p.name, country: p.country || '', lat: Math.round(p.latitude * 100) / 100, lon: Math.round(p.longitude * 100) / 100 } : null;
    },
    async at({ lat, lon }) {
      const r = await get(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=2`);
      const day = (i) => ({ code: r.daily.weather_code[i], max: Math.round(r.daily.temperature_2m_max[i]), min: Math.round(r.daily.temperature_2m_min[i]), rain: r.daily.precipitation_probability_max[i] ?? null });
      return { now: { temp: Math.round(r.current.temperature_2m), feels: Math.round(r.current.apparent_temperature), damp: r.current.relative_humidity_2m, code: r.current.weather_code, night: r.current.is_day === 0 }, days: [day(0), day(1)] };
    },
  };
}
function sayWeather(place, w, tomorrow = false) {
  const d = w.days[tomorrow ? 1 : 0], [, name] = kind(tomorrow ? d.code : w.now.code), rain = d.rain === null ? '' : `\nChance of rain ${d.rain}%${d.rain >= 60 ? ', take an umbrella' : ''}`;
  return tomorrow ? `${place.name}, tomorrow: ${name}\n${d.min}° to ${d.max}°${rain}` : `${place.name}, now: ${w.now.temp}° ${name}\nFeels like ${w.now.feels}°, humidity ${w.now.damp}%\nToday ${d.min}° to ${d.max}°${rain}`;
}
module.exports = { createWeather, sayWeather };
