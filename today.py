"""Вкладка «Сегодня»: фаза Луны и транзиты, биоритмы, Ба-Цзы, короткий прогноз.

- Луна и транзиты — swisseph через astro.py (те же формулы, что для натальной карты).
- Биоритмы — арифметика (синусоиды от дня рождения).
- Ба-Цзы — календарь: год и месяц по солнечным терминам (положение Солнца считает swisseph),
  день — по числу суток, час — по двухчасовым «двойным часам».
Каждое число приходит с пометкой `how` — как получено. Рисует схемы web/today.js.
"""
import datetime as dt
import math
from zoneinfo import ZoneInfo

import swisseph as swe

import astro

SYNODIC_RATE = 12.1907  # средний набег Луны на Солнце, градусов в сутки
SUN_RATE = 0.9856       # средняя скорость Солнца, градусов в сутки


class TodayError(ValueError):
    """Понятная пользователю ошибка во входных данных."""


# ======================================================================
# Время
# ======================================================================
def jd_ut(utc):
    return swe.julday(utc.year, utc.month, utc.day, utc.hour + utc.minute / 60 + utc.second / 3600, swe.GREG_CAL)


def jd_to_utc(jd):
    y, m, d, h = swe.revjul(jd, swe.GREG_CAL)
    base = dt.datetime(y, m, d, tzinfo=dt.timezone.utc)
    return base + dt.timedelta(hours=h)


def human(utc, zone):
    """UTC → '4 февраля 2024, 16:27' по часам zone."""
    loc = utc.astimezone(zone)
    return f'{loc.day} {_MONTHS[loc.month - 1]} {loc.year}, {loc:%H:%M}'


def local_text(utc, tz=None):
    """UTC → 'ГГГГ-ММ-ДД ЧЧ:ММ' по часам tz (по умолчанию — часам этого компьютера)."""
    loc = utc.astimezone(tz) if tz else utc.astimezone()
    return loc.strftime('%Y-%m-%d %H:%M')


def moment_now(on):
    """Момент, на который считаем: сейчас, либо `on` ('ГГГГ-ММ-ДД' — полдень, 'ГГГГ-ММ-ДДTЧЧ:ММ' — по часам компьютера)."""
    if not on:
        return dt.datetime.now().astimezone()
    try:
        d = dt.datetime.fromisoformat(str(on))
    except ValueError:
        raise TodayError('Дата для прогноза введена неверно.') from None
    if len(str(on)) <= 10:
        d = d.replace(hour=12)
    if not 1700 <= d.year <= 2100:
        raise TodayError('Год для прогноза должен быть между 1700 и 2100.')
    return d.astimezone() if d.tzinfo is None else d


# ======================================================================
# Луна
# ======================================================================
def sun_lon(jd):
    return astro.lon_of(swe.SUN, jd)[0] % 360


def moon_lon(jd):
    return astro.lon_of(swe.MOON, jd)[0] % 360


def elongation(jd):
    """Угол Луна − Солнце, 0…360°: 0 — новолуние, 90 — первая четверть, 180 — полнолуние, 270 — последняя."""
    return (moon_lon(jd) - sun_lon(jd)) % 360


def phase_jd(jd, target, forward=True):
    """Момент (JD, UT), когда elongation равен target: ближайший после jd (forward) или до него."""
    e = elongation(jd)
    d = (target - e) % 360 if forward else -((e - target) % 360)
    t = jd + d / SYNODIC_RATE
    for _ in range(20):
        diff = (target - elongation(t) + 540) % 360 - 180
        if abs(diff) < 1e-7:
            break
        t += diff / SYNODIC_RATE
    return t


PHASES = ['Новолуние', 'Растущий серп', 'Первая четверть', 'Растущая Луна', 'Полнолуние', 'Убывающая Луна', 'Последняя четверть', 'Убывающий серп']
PHASE_ADV = [
    'Новолуние: хорошее время задумывать — записать цели и наметить шаги; громко стартовать пока рано.',
    'Растущий серп: делайте первые шаги по задуманному — небольшие и регулярные.',
    'Первая четверть: появляются препятствия — действуйте решительнее и не откладывайте.',
    'Растущая Луна: время доводить и уточнять, сил прибавляется.',
    'Полнолуние: пик эмоций и результатов; подводите итоги и не затевайте ссор.',
    'Убывающая Луна: делитесь, благодарите, возвращайте долги.',
    'Последняя четверть: пересмотрите и отпустите то, что не работает.',
    'Убывающий серп: отдых и порядок — закрывайте «хвосты», не начинайте нового.',
]
MOON_EL = [
    'Луна в огненном знаке: тянет действовать и вдохновлять — берегитесь вспыльчивости.',
    'Луна в земном знаке: хороши практичные дела, быт, деньги и забота о теле.',
    'Луна в воздушном знаке: удобно общаться, учиться, договариваться, ездить.',
    'Луна в водном знаке: чувства обострены — берегите близких и свой покой, слушайте интуицию.',
]


def phase_octant(e):
    """0 новолуние (345–15°), 1 серп (15–75), 2 четверть (75–105), 3 растущая (105–165), 4 полнолуние (165–195),
    5 убывающая (195–255), 6 четверть (255–285), 7 серп (285–345)."""
    e %= 360
    if e >= 345 or e < 15:
        return 0
    for idx, upper in ((1, 75), (2, 105), (3, 165), (4, 195), (5, 255), (6, 285), (7, 345)):
        if e < upper:
            return idx
    return 0


def calc_moon(jd, utc):
    sl, ml = sun_lon(jd), moon_lon(jd)
    e = (ml - sl) % 360
    try:
        illum = float(swe.pheno_ut(jd, swe.MOON, astro.FLAGS)[1])
    except Exception:  # noqa: BLE001 — запасной вариант: по углу
        illum = (1 - math.cos(math.radians(e))) / 2
    prev_new = phase_jd(jd, 0, forward=False)
    age = jd - prev_new
    sign = int(ml // 30)
    return {
        'lon': round(ml, 4), 'sign': sign, 'elong': round(e, 3), 'p': round(e / 360, 5),
        'illum': round(illum * 100, 1), 'waxing': e < 180,
        'phase': phase_octant(e), 'phaseName': PHASES[phase_octant(e)],
        'age': round(age, 2), 'lunarDay': int(age) + 1,
        'prevNew': local_text(jd_to_utc(prev_new)),
        'nextNew': local_text(jd_to_utc(phase_jd(jd, 0))),
        'nextFull': local_text(jd_to_utc(phase_jd(jd, 180))),
        'nextFirst': local_text(jd_to_utc(phase_jd(jd, 90))),
        'nextLast': local_text(jd_to_utc(phase_jd(jd, 270))),
        'how': ('Угол «Луна минус Солнце» по эклиптике (Swiss Ephemeris): ' + f'{e:.1f}°. 0° — новолуние, 180° — полнолуние. '
                'Освещённость и возраст считаются от последнего новолуния.'),
    }


# ======================================================================
# Транзиты
# ======================================================================
TR_ORB = {'moon': 4.0, 'sun': 3.0, 'mer': 3.0, 'ven': 3.0, 'mar': 3.0, 'jup': 3.0, 'sat': 3.0, 'ura': 3.0, 'nep': 3.0, 'plu': 3.0}
W_TR = {'sun': .9, 'moon': .6, 'mer': .8, 'ven': .85, 'mar': .9, 'jup': 1, 'sat': 1, 'ura': .95, 'nep': .9, 'plu': .95}
W_NAT = {'sun': 1, 'moon': 1, 'mer': .8, 'ven': .85, 'mar': .85, 'jup': .8, 'sat': .8, 'ura': .6, 'nep': .6, 'plu': .6}
W_ASP = {'conj': 1, 'opp': .95, 'sq': .9, 'tri': .85, 'sext': .7}
ASP_TONE = {'tri': 'soft', 'sext': 'soft', 'sq': 'hard', 'opp': 'hard', 'conj': 'conj'}
ASP_ANGLE = [('conj', 0), ('sext', 60), ('sq', 90), ('tri', 120), ('opp', 180)]
TR_TEXT = {
    'moon': {'soft': 'настроение ровное, легко договориться с собой и другими', 'hard': 'эмоции качает — не принимайте решений на нервах', 'conj': 'чувства обострены: прислушайтесь к себе'},
    'sun': {'soft': 'ясная голова и приток сил: хорошо заявить о себе', 'hard': 'усталость и упрямство — не форсируйте и не доказывайте всем', 'conj': 'день внимания к вам: ваши цели на виду'},
    'mer': {'soft': 'ясные разговоры, удачные бумаги и поездки', 'hard': 'возможны недопонимания — перепроверяйте договорённости', 'conj': 'мысли и слова в центре дня: говорите чётко'},
    'ven': {'soft': 'приятные встречи, мягкость в отношениях', 'hard': 'тянет потратить лишнее и выяснять отношения — не спешите', 'conj': 'тянет к красоте и общению: хорошее время для близости'},
    'mar': {'soft': 'энергии хватает — берите дела, где нужен напор', 'hard': 'раздражение и спешка: берегитесь ссор и мелких травм', 'conj': 'прилив сил — направьте его в дело, а не в спор'},
    'jup': {'soft': 'удачное время для начинаний и учёбы', 'hard': 'соблазн переоценить силы и пообещать лишнее', 'conj': 'открываются возможности — присмотритесь к ним'},
    'sat': {'soft': 'спокойный порядок в делах, труд даёт результат', 'hard': 'тяжесть и ограничения: сделайте необходимое, не берите лишнего', 'conj': 'время дисциплины и серьёзных решений'},
    'ura': {'soft': 'приятные неожиданности и свежие идеи', 'hard': 'возможны внезапные сбои планов — оставьте запас времени', 'conj': 'тянет к переменам: годится для нестандартных шагов'},
    'nep': {'soft': 'тонкое чутьё и вдохновение', 'hard': 'туман и самообман — проверяйте факты', 'conj': 'мечтательность: хороша для творчества, плоха для сделок'},
    'plu': {'soft': 'сила воли, возможность тихо исправить старое', 'hard': 'давление и скрытая борьба — не вступайте в силовые игры', 'conj': 'затрагиваются глубокие темы: время отпускать лишнее'},
}
NAT_AREA = {
    'sun': 'ваше «я», цели и силы', 'moon': 'эмоции и привычный покой', 'mer': 'мышление и общение', 'ven': 'отношения и ценности',
    'mar': 'энергию и желания', 'jup': 'удачу и рост', 'sat': 'обязанности и границы', 'ura': 'тягу к свободе',
    'nep': 'мечты и интуицию', 'plu': 'сильные желания и перемены',
}


def calc_transits(jd, natal, time_known):
    """Планеты на момент jd, их дома в натальной карте и аспекты к натальным планетам."""
    cusps = natal.get('cusps')
    tr = []
    for key, body in astro.PLANETS:
        lon, speed = astro.lon_of(body, jd)
        lon %= 360
        p = {'k': key, 'lon': round(lon, 4), 'retro': speed < 0, 'speed': speed}
        if cusps:
            p['house'] = astro.house_of(lon, cusps)
        tr.append(p)
    nat = {p['k']: p for p in natal['planets']}
    asp = []
    for t in tr:
        for k, n in nat.items():
            d = astro.angle_between(t['lon'], n['lon'])
            for name, exact in ASP_ANGLE:
                orb = abs(d - exact)
                if orb > TR_ORB[t['k']]:
                    continue
                d2 = astro.angle_between(t['lon'] + t['speed'] / 24, n['lon'])
                strength = 1 - orb / TR_ORB[t['k']]
                tone = ASP_TONE[name]
                asp.append({
                    'tr': t['k'], 'nat': k, 'type': name, 'tone': tone, 'orb': round(orb, 3), 'strength': round(strength, 3),
                    'applying': abs(d2 - exact) < orb, 'rough': (k == 'moon' and not time_known),
                    'text': TR_TEXT[t['k']][tone], 'area': NAT_AREA[k],
                    'score': round(strength * W_TR[t['k']] * W_NAT[k] * W_ASP[name], 4),
                })
                break
    asp.sort(key=lambda a: -a['score'])
    for t in tr:
        del t['speed']
    return {
        'planets': tr, 'natal': [{'k': p['k'], 'lon': p['lon']} for p in natal['planets']],
        'asc': natal.get('asc'), 'houseSystem': natal.get('houseSystem'), 'aspects': asp[:12],
        'how': 'Аспект — угол между планетой сегодня и планетой в натальной карте (соединение, секстиль, квадрат, трин, оппозиция); '
               'допуск 3° (для Луны 4°). Чем точнее угол, тем сильнее; «сходящийся» аспект ещё набирает силу, «расходящийся» — слабеет.',
    }


# ======================================================================
# Биоритмы
# ======================================================================
BIO = [('phy', 23, 'Физический'), ('emo', 28, 'Эмоциональный'), ('int', 33, 'Интеллектуальный')]
BIO_BEFORE, BIO_AFTER = 14, 15  # окно 30 дней: две недели до сегодня и 15 после (сегодня — 15-я точка)
BIO_HINT = {
    'phy': {'high': 'силы хватает — подходят нагрузка, спорт, дела на выносливость', 'low': 'силы на исходе — больше отдыха, меньше нагрузок',
            'crit': 'критический день: берегите себя, не перегружайтесь', 'mid': 'физически ровный день'},
    'emo': {'high': 'настроение на подъёме, легко с людьми', 'low': 'чувствительность выше обычной — будьте мягче к себе',
            'crit': 'эмоции неустойчивы — отложите острые разговоры', 'mid': 'эмоционально ровный день'},
    'int': {'high': 'ясная голова: учёба, расчёты, сложные решения', 'low': 'трудно сосредоточиться — отложите сложные решения',
            'crit': 'возможны ошибки по невнимательности — перепроверяйте', 'mid': 'мысли идут ровно'},
}


def bio_value(days, period):
    return math.sin(2 * math.pi * days / period)


def is_critical(days, period):
    """Критический день: до нулевого перехода не больше полусуток (для нечётных периодов — оба соседних дня)."""
    return abs(bio_value(days, period)) <= math.sin(math.pi / period) + 1e-9


def calc_bio(born, today):
    lived = (today - born).days
    out = []
    crit_today = 0
    for key, period, name in BIO:
        vals = [round(bio_value(lived + i, period) * 100, 1) for i in range(-BIO_BEFORE, BIO_AFTER + 1)]
        crit_days = [(today + dt.timedelta(days=i)).isoformat() for i in range(-BIO_BEFORE, BIO_AFTER + 1) if is_critical(lived + i, period)]
        v = bio_value(lived, period) * 100
        slope = math.cos(2 * math.pi * lived / period)
        crit = is_critical(lived, period)
        crit_today += crit
        state = 'crit' if crit else 'high' if v >= 50 else 'low' if v <= -50 else 'mid'
        nxt = next((today + dt.timedelta(days=i) for i in range(1, 70) if is_critical(lived + i, period)), None)
        out.append({
            'k': key, 'name': name, 'period': period, 'values': vals, 'critical': crit_days,
            'today': round(v), 'up': slope > 0, 'crit': crit, 'state': state, 'hint': BIO_HINT[key][state],
            'nextCritical': nxt.isoformat() if nxt else None,
            'cycle': f'{lived % period + 1}-й день цикла из {period}',
            'how': f'sin(2π × {lived} ÷ {period}) = {v / 100:+.3f} → {round(v):+d}% (дней с рождения: {lived})',
        })
    return {
        'lived': lived, 'start': (today - dt.timedelta(days=BIO_BEFORE)).isoformat(), 'today': today.isoformat(), 'index': BIO_BEFORE,
        'day0': lived - BIO_BEFORE, 'rhythms': out, 'critToday': crit_today,
    }


# ======================================================================
# Ба-Цзы
# ======================================================================
STEMS = '甲乙丙丁戊己庚辛壬癸'
BRANCHES = '子丑寅卯辰巳午未申酉戌亥'
STEM_NAME = ['Цзя', 'И', 'Бин', 'Дин', 'У', 'Цзи', 'Гэн', 'Синь', 'Жэнь', 'Гуй']
ANIMAL = ['Крыса', 'Бык', 'Тигр', 'Кролик', 'Дракон', 'Змея', 'Лошадь', 'Коза', 'Обезьяна', 'Петух', 'Собака', 'Свинья']
ELEMENTS = ['Дерево', 'Огонь', 'Земля', 'Металл', 'Вода']
BRANCH_EL = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4]  # главная стихия ветви
STEM_ELEM = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4]
FIRST_MONTH_STEM = [2, 4, 6, 8, 0]  # ствол месяца Тигра по стволу года: Цзя/Цзи → Бин, И/Гэн → У, Бин/Синь → Гэн, Дин/Жэнь → Жэнь, У/Гуй → Цзя
TERMS = [  # начало месяца Ба-Цзы: 12 «цзе» — Солнце на 315°, 345°, 15°… (ветвь первого — Тигр)
    ('Начало весны', 'Лицунь'), ('Пробуждение насекомых', 'Цзинчжэ'), ('Ясность и чистота', 'Цинмин'), ('Начало лета', 'Лися'),
    ('Колосья и усы', 'Мачжун'), ('Малая жара', 'Сяошу'), ('Начало осени', 'Лицю'), ('Белая роса', 'Байлу'),
    ('Холодная роса', 'Ханьлу'), ('Начало зимы', 'Лидун'), ('Большой снег', 'Дасюэ'), ('Малый холод', 'Сяохань'),
]
DAY_MASTER = [
    'большое дерево: прямота, лидерство, стремление расти', 'трава и лоза: гибкость, такт, умение приспосабливаться',
    'солнце: открытость, щедрость, тяга быть на виду', 'огонь свечи: чуткость, тепло, внимание к деталям',
    'гора: надёжность, основательность, неторопливость', 'поле: заботливость, терпение, практичность',
    'меч: решительность, прямота, чувство справедливости', 'украшение: тонкий вкус, самолюбие, точность',
    'океан: размах, ум, любовь к переменам', 'роса и дождь: чуткость, интуиция, глубина',
]
EL_HINT = [
    'зелёный цвет, природа и прогулки, утро и весна, учёба и рост',
    'красный и тёплые тона, общение и движение, лето, яркие события',
    'жёлтый и бежевый, дом и порядок, режим и забота о теле, межсезонье',
    'белый и серебристый, точность и дисциплина, осень, наведение порядка',
    'синий и чёрный, вода и отдых, зима, тишина и глубокие размышления',
]


def sun_month_no(jd):
    """0 — месяц Тигра (с Солнца на 315°), 1 — Кролика (345°)… 11 — Быка (285°)."""
    return int(((sun_lon(jd) - 315) % 360) // 30)


def prev_term_jd(jd, target):
    """Последний до jd момент, когда Солнце было на долготе target."""
    t = jd - ((sun_lon(jd) - target) % 360) / SUN_RATE
    for _ in range(20):
        diff = (target - sun_lon(t) + 540) % 360 - 180
        if abs(diff) < 1e-7:
            break
        t += diff / SUN_RATE
    return t


def day_pillar(day):
    """Ствол и ветвь дня по числу суток от юлианского дня: 2000-01-01 — У-У (戊午), как в китайском календаре."""
    jdn = day.toordinal() + 1721425
    return (jdn + 9) % 10, (jdn + 1) % 12


def pillar(title, sub, stem, branch, how):
    se, be = STEM_ELEM[stem], BRANCH_EL[branch]
    return {
        'title': title, 'sub': sub, 'how': how,
        'stem': {'i': stem, 'ch': STEMS[stem], 'name': STEM_NAME[stem], 'el': se, 'elName': ELEMENTS[se], 'yang': stem % 2 == 0},
        'branch': {'i': branch, 'ch': BRANCHES[branch], 'animal': ANIMAL[branch], 'el': be, 'elName': ELEMENTS[be], 'yang': branch % 2 == 0},
    }


def calc_bazi(birth, utc, tz_info):
    date = dt.date.fromisoformat(birth['date'])
    time = dt.time.fromisoformat(birth['time']) if birth['time'] else None
    zone = ZoneInfo(birth['place']['tz'])
    jd = jd_ut(utc)
    notes = []
    lon = sun_lon(jd)

    # год: граница — Лицунь (Солнце на 315°, около 4 февраля)
    year = date.year - 1 if date.month <= 2 and lon < 315 else date.year
    ys, yb = (year - 4) % 10, (year - 4) % 12
    lichun = prev_term_jd(jd, 315)
    p_year = pillar('ГОД', str(year), ys, yb,
                    f'Год Ба-Цзы начинается с «{TERMS[0][0]}» (Лицунь: Солнце на 315°) — в {year} году это {human(jd_to_utc(lichun), zone)} по местным часам, поэтому берётся {year} год: '
                    f'(год − 4) mod 10 = {ys} → {STEM_NAME[ys]}, (год − 4) mod 12 = {yb} → {ANIMAL[yb]}.')

    # месяц: граница — «цзе» каждые 30° долготы Солнца
    mno = sun_month_no(jd)
    mb = (2 + mno) % 12
    ms = (FIRST_MONTH_STEM[ys % 5] + mno) % 10
    start = prev_term_jd(jd, (315 + 30 * mno) % 360)
    t_ru, t_py = TERMS[mno]
    sdt = jd_to_utc(start).astimezone(zone)
    p_month = pillar('МЕСЯЦ', f'с {sdt.day} {_MONTHS[sdt.month - 1]}', ms, mb,
                     f'Месяц начался с «{t_ru}» ({t_py}: Солнце на {(315 + 30 * mno) % 360}°) — {human(jd_to_utc(start), zone)} по местным часам. '
                     f'Ветвь: {ANIMAL[mb]}; ствол — от ствола года ({STEM_NAME[ys]}): {STEM_NAME[ms]}.')

    # день: сутки меняются в 23:00 (начало «часа Крысы»), как принято в большинстве современных календарей
    day = date
    if time and time >= dt.time(23, 0):
        day = date + dt.timedelta(days=1)
    ds, db = day_pillar(day)
    p_day = pillar('ДЕНЬ', f'{date.day} {_MONTHS[date.month - 1]}', ds, db,
                   f'Сутки считаются подряд от юлианского дня: {day.isoformat()} → ствол {STEM_NAME[ds]}, ветвь {ANIMAL[db]}'
                   + (' (после 23:00 уже следующие сутки).' if day != date else '.'))

    # час: двойной час; ствол — от ствола дня
    if time:
        hb = ((time.hour + 1) // 2) % 12
        hs = ((ds % 5) * 2 + hb) % 10
        p_hour = pillar('ЧАС', time.strftime('%H:%M'), hs, hb,
                        f'Час {time.strftime("%H:%M")} → двойной час {ANIMAL[hb]} ({(2 * hb - 1) % 24:02d}:00–{(2 * hb + 1) % 24:02d}:00); '
                        f'ствол — от ствола дня ({STEM_NAME[ds]}): {STEM_NAME[hs]}.')
    else:
        p_hour = None
        # без времени: месяц мог смениться в течение суток
        j0 = jd_ut(dt.datetime.combine(date, dt.time(0), tzinfo=zone).astimezone(dt.timezone.utc))
        j1 = j0 + 1
        if sun_month_no(j0) != sun_month_no(j1):
            t = prev_term_jd(j1, (315 + 30 * sun_month_no(j1)) % 360)
            notes.append(f'В день рождения начинается новый месяц Ба-Цзы (в {local_text(jd_to_utc(t), zone)[11:]} по местным часам). '
                         'Время рождения неизвестно, поэтому месяц взят на полдень и мог определиться неверно.')
        notes.append('Время рождения неизвестно — столп часа не считается.')

    pillars = [p for p in (p_hour, p_day, p_month, p_year) if p]
    counts = [0] * 5
    for p in pillars:
        counts[p['stem']['el']] += 1
        counts[p['branch']['el']] += 1
    master = p_day['stem']
    lacking = [i for i in range(5) if counts[i] == 0]
    top = max(counts)
    return {
        'pillars': [p_hour, p_day, p_month, p_year], 'counts': counts, 'names': ELEMENTS,
        'master': {'ch': master['ch'], 'name': master['name'], 'el': master['el'], 'elName': master['elName'], 'yang': master['yang'], 'text': DAY_MASTER[master['i']]},
        'lacking': [{'el': i, 'name': ELEMENTS[i], 'hint': EL_HINT[i]} for i in lacking],
        'strong': [ELEMENTS[i] for i in range(5) if counts[i] == top],
        'total': len(pillars) * 2, 'timeKnown': bool(time), 'notes': notes,
        'how': 'Время взято по часам места рождения как введено — без поправки на долготу и на летнее время (строгая традиция их учитывает: граница часа может сдвинуться).',
    }


_MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря']


# ======================================================================
# Всё вместе
# ======================================================================
def make_advice(moon, tr, bio):
    lines = [PHASE_ADV[moon['phase']], MOON_EL[moon['sign'] % 4]]
    if tr['aspects']:
        a = tr['aspects'][0]
        lines.append(f"Главный аспект дня — {_PL_RU[a['tr']]} {_ASP_RU[a['type']]} {_PL_RU[a['nat']]} (вашей карты): {a['text']}.")
    if bio['critToday'] >= 2:
        lines.append('Совпали критические дни нескольких биоритмов — день лучше провести спокойно.')
    elif bio['critToday'] == 1:
        names = [r['name'].lower() for r in bio['rhythms'] if r['crit']]
        lines.append(f'Критический день: {names[0]} ритм — не перегружайтесь.')
    elif all(r['today'] >= 50 for r in bio['rhythms']):
        lines.append('Все три биоритма на подъёме — удачный день для важных дел.')
    return lines


_PL_RU = {'sun': 'Солнце', 'moon': 'Луна', 'mer': 'Меркурий', 'ven': 'Венера', 'mar': 'Марс', 'jup': 'Юпитер', 'sat': 'Сатурн', 'ura': 'Уран', 'nep': 'Нептун', 'plu': 'Плутон'}
_ASP_RU = {'conj': 'соединение', 'sext': 'секстиль', 'sq': 'квадрат', 'tri': 'трин', 'opp': 'оппозиция'}


def calc_today(data, on=None):
    """data — то же, что для /api/chart (имя, дата, время, город); on — день для проверок (по умолчанию — сейчас)."""
    try:
        birth = astro.parse_input(data)
    except astro.ChartError as e:
        raise TodayError(str(e)) from None
    now = moment_now(on)
    utc_now = now.astimezone(dt.timezone.utc)
    jd = jd_ut(utc_now)
    natal = astro.calc_chart(birth)
    utc_birth = dt.datetime.strptime(natal['utc'], '%Y-%m-%d %H:%M').replace(tzinfo=dt.timezone.utc)
    born = dt.date.fromisoformat(birth['date'])
    today = now.date()

    moon = calc_moon(jd, utc_now)
    tr = calc_transits(jd, natal, natal['timeKnown'])
    bio = calc_bio(born, today)
    bazi = calc_bazi(birth, utc_birth, natal['tz'])
    notes = []
    if not natal['timeKnown']:
        notes.append('Время рождения неизвестно: дом и положение натальной Луны (±6°) приблизительны — аспекты к ней отмечены «≈».')
    return {
        'when': {'date': today.isoformat(), 'time': now.strftime('%H:%M'), 'utc': utc_now.strftime('%Y-%m-%d %H:%M'), 'isToday': today == dt.date.today()},
        'moon': moon, 'transits': tr, 'bio': bio, 'bazi': bazi,
        'advice': make_advice(moon, tr, bio), 'notes': notes,
    }
