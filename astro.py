"""Расчёт натальной карты: положения планет, дома, оси, аспекты.

Swiss Ephemeris (pyswisseph) в режиме Moshier — встроенные формулы, файлов эфемерид не нужно;
точность — доли угловой секунды для планет и пара секунд для Луны, с запасом для натальной карты.
Время рождения — местное, часовой пояс и летнее время тех лет берутся из базы zoneinfo (tzdata).
"""
import datetime as dt
import re
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

import swisseph as swe

PLANETS = [  # ключ (как в схемах на странице), номер тела в swisseph
    ('sun', swe.SUN), ('moon', swe.MOON), ('mer', swe.MERCURY), ('ven', swe.VENUS), ('mar', swe.MARS),
    ('jup', swe.JUPITER), ('sat', swe.SATURN), ('ura', swe.URANUS), ('nep', swe.NEPTUNE), ('plu', swe.PLUTO),
]
ASPECTS = [  # название, точный угол, орбис в градусах
    ('conj', 0, 7), ('sext', 60, 5), ('sq', 90, 6), ('tri', 120, 6), ('opp', 180, 7),
]
FLAGS = swe.FLG_MOSEPH | swe.FLG_SPEED
POLAR_LAT = 66.5  # выше — Плацидус не строится (полярный круг ≈ 66.56°)
YEAR_MIN, YEAR_MAX = 1600, 2100
NOON = dt.time(12, 0)


class ChartError(ValueError):
    """Понятная пользователю ошибка во входных данных."""


def parse_input(data):
    """Проверяет и приводит ввод к чистому виду. Возвращает словарь для calc_chart и для сохранения."""
    if not isinstance(data, dict):
        raise ChartError('Нет данных рождения.')
    name = str(data.get('name') or '').strip()[:60]
    try:
        date = dt.date.fromisoformat(str(data.get('date') or ''))
    except ValueError:
        raise ChartError('Дата рождения введена неверно.') from None
    if not YEAR_MIN <= date.year <= YEAR_MAX:
        raise ChartError(f'Год рождения должен быть между {YEAR_MIN} и {YEAR_MAX}.')
    raw_time = data.get('time')
    if raw_time in (None, ''):
        time = None
    else:
        m = re.fullmatch(r'(\d{1,2}):(\d{2})', str(raw_time))
        if not m or int(m[1]) > 23 or int(m[2]) > 59:
            raise ChartError('Время рождения введено неверно (нужно ЧЧ:ММ).')
        time = dt.time(int(m[1]), int(m[2]))
    place = data.get('place')
    if not isinstance(place, dict):
        raise ChartError('Выберите город из списка поиска.')
    try:
        lat, lon = float(place.get('lat')), float(place.get('lon'))
    except (TypeError, ValueError):
        raise ChartError('У города нет координат — выберите его из списка поиска.') from None
    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        raise ChartError('Координаты города вне допустимых пределов.')
    tz = str(place.get('tz') or '')
    try:
        ZoneInfo(tz)
    except (ZoneInfoNotFoundError, ValueError, OSError):
        raise ChartError('У города нет часового пояса — выберите его из списка поиска.') from None
    clean_place = {
        'name': str(place.get('name') or '')[:80], 'admin1': str(place.get('admin1') or '')[:80],
        'country': str(place.get('country') or '')[:80], 'lat': round(lat, 5), 'lon': round(lon, 5), 'tz': tz,
    }
    return {'name': name, 'date': date.isoformat(), 'time': time.strftime('%H:%M') if time else None, 'place': clean_place}


def to_utc(date, time, tz_name):
    """Местное время → UTC. Возвращает (datetime UTC, сведения о часовом поясе, заметки)."""
    zone = ZoneInfo(tz_name)
    notes = []
    local = dt.datetime.combine(date, time or NOON, tzinfo=zone)  # fold=0: при «двойном» часе берём первый
    off0 = local.utcoffset()
    off1 = local.replace(fold=1).utcoffset()
    if off0 != off1:
        # В этот час переводили часы: либо он был дважды (осенью), либо его не было вовсе (весной)
        roundtrip = local.astimezone(dt.timezone.utc).astimezone(zone).replace(tzinfo=None)
        if roundtrip.replace(second=0, microsecond=0) != local.replace(tzinfo=None, second=0, microsecond=0):
            notes.append('Этого времени по местным часам не было (часы переводили вперёд) — взято время с поправкой.')
        else:
            notes.append('Этот час по местным часам был дважды (часы переводили назад) — взято первое вхождение.')
    utc = local.astimezone(dt.timezone.utc)
    offset = int(off0.total_seconds() // 60)
    tz_info = {
        'zone': tz_name, 'offset': offset, 'dst': bool(local.dst()), 'abbr': local.tzname() or '',
    }
    return utc, tz_info, notes


def lon_of(body, jd):
    res = swe.calc_ut(jd, body, FLAGS)
    xx = res[0] if isinstance(res[0], (tuple, list)) else res
    return xx[0], xx[3]  # долгота, скорость (отрицательная — ретроград)


def house_of(lon, cusps):
    for i in range(12):
        a, b = cusps[i], cusps[(i + 1) % 12]
        if (lon - a) % 360 < (b - a) % 360:
            return i + 1
    return 1


def angle_between(a, b):
    d = abs(a - b) % 360
    return 360 - d if d > 180 else d


def find_aspects(planets):
    out = []
    for i in range(len(planets)):
        for j in range(i + 1, len(planets)):
            d = angle_between(planets[i]['lon'], planets[j]['lon'])
            for name, exact, orb in ASPECTS:
                if abs(d - exact) <= orb:
                    out.append({'a': planets[i]['k'], 'b': planets[j]['k'], 'type': name, 'orb': round(abs(d - exact), 3)})
                    break
    return out


def calc_chart(birth):
    """birth — результат parse_input. Возвращает словарь, который страница рисует как схемы 1 и 2."""
    date = dt.date.fromisoformat(birth['date'])
    time = dt.time.fromisoformat(birth['time']) if birth['time'] else None
    place = birth['place']
    utc, tz_info, notes = to_utc(date, time, place['tz'])
    jd = swe.julday(utc.year, utc.month, utc.day, utc.hour + utc.minute / 60 + utc.second / 3600, swe.GREG_CAL)

    planets = []
    for key, body in PLANETS:
        lon, speed = lon_of(body, jd)
        planets.append({'k': key, 'lon': round(lon % 360, 5), 'retro': speed < 0, 'speed': round(speed, 4)})

    chart = {
        'jd': round(jd, 6), 'utc': utc.strftime('%Y-%m-%d %H:%M'), 'tz': tz_info, 'timeKnown': time is not None,
        'houseSystem': None, 'asc': None, 'mc': None, 'cusps': None, 'planets': planets, 'notes': notes,
    }
    if time is None:
        notes.append('Время рождения неизвестно: карта построена на полдень. Дома и оси не считаются; '
                     'Луна за сутки проходит около 13°, поэтому её положение может отличаться на ±6°.')
    else:
        lat, lon = place['lat'], place['lon']
        system, cusps, ascmc = None, None, None
        if abs(lat) < POLAR_LAT:
            try:
                cusps, ascmc = swe.houses_ex(jd, lat, lon, b'P')
                system = 'placidus'
            except Exception:  # noqa: BLE001 — Плацидус не получился: запасной вариант ниже
                cusps = None
        if cusps is None:
            cusps, ascmc = swe.houses_ex(jd, lat, lon, b'E')
            system = 'equal'
            notes.append('Широта места выше полярного круга (около 66,5°): дома Плацидуса там не строятся. '
                         'Использованы равные дома — по 30° от асцендента.')
        cusps = [round(c % 360, 5) for c in cusps[:12]]
        chart.update(houseSystem=system, asc=round(ascmc[0] % 360, 5), mc=round(ascmc[1] % 360, 5), cusps=cusps)
        for p in planets:
            p['house'] = house_of(p['lon'], cusps)
    chart['aspects'] = find_aspects(planets)
    return chart
