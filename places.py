"""Поиск города по названию — Open-Meteo Geocoding (бесплатно, без ключа).

В интернет уходит только то, что вписано в поле «Город». Ответ: координаты и часовой пояс (название зоны IANA).
"""
import json
import urllib.parse
import urllib.request

API = 'https://geocoding-api.open-meteo.com/v1/search'


def search(query, user_agent, count=8, language='ru'):
    """Возвращает список мест: name, admin1 (область), country, lat, lon, tz, pop. Ошибка сети — исключение."""
    query = (query or '').strip()
    if len(query) < 2:
        return []
    url = API + '?' + urllib.parse.urlencode({'name': query[:80], 'count': count, 'language': language, 'format': 'json'})
    req = urllib.request.Request(url, headers={'User-Agent': user_agent, 'Accept': 'application/json'})
    with urllib.request.urlopen(req, timeout=12) as r:
        data = json.loads(r.read().decode('utf-8'))
    out = []
    for p in data.get('results') or []:
        if not p.get('timezone') or p.get('latitude') is None or p.get('longitude') is None:
            continue
        out.append({
            'name': p.get('name') or '', 'admin1': p.get('admin1') or '', 'country': p.get('country') or '',
            'lat': p['latitude'], 'lon': p['longitude'], 'tz': p['timezone'], 'pop': p.get('population') or 0,
        })
    return out
