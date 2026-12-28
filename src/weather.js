// The weather from open-meteo.com, only when the user asks. Nothing but the name of the town is sent, and then its place on the map.
const KINDS = [[[0], 'Akash porishkar'], [[1, 2], 'Halka megh'], [[3], 'Meghla'], [[45, 48], 'Kuasha'], [[51, 53, 55, 56, 57], 'Guri guri brishti'], [[61, 63, 80, 81], 'Brishti'], [[65, 66, 67, 82], 'Onek brishti'], [[71, 73, 75, 77, 85, 86], 'Borof'], [[95, 96, 99], 'Jhor ar bajro']];
const kind = (code) => KINDS.find(([codes]) => codes.includes(code)) || [[], 'Thik bujhte parchi na'];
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
  const d = w.days[tomorrow ? 1 : 0], [, name] = kind(tomorrow ? d.code : w.now.code), rain = d.rain === null ? '' : `\nBrishti-r chance ${d.rain}%${d.rain >= 60 ? ', chhata niye jeo' : ''}`;
  return tomorrow ? `${place.name}, Tomorrow: ${name}\n${d.min}° theke ${d.max}°${rain}` : `${place.name}, ekhon: ${w.now.temp}° ${name}\nLage ${w.now.feels}° er moto, ardrota ${w.now.damp}%\nToday ${d.min}° theke ${d.max}°${rain}`;
}
module.exports = { createWeather, sayWeather };
