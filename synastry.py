"""Вкладка «Совместимость»: синастрия двух натальных карт.

- Аспекты между планетами двух людей — те же углы и орбисы, что в натальной карте (astro.ASPECTS), по 10 × 10 пар.
- Четыре сферы (чувства, общение, быт, страсть) и общий балл 0–100: из аспектов (гармоничные прибавляют, напряжённые
  отнимают, у каждой пары свой вес) и совпадения стихий Солнца и Луны. Формула — в `how`, считается в `score_aspects`.
- Числа судьбы обоих — по нумерологии (numerology.py): совпадают, из одной тройки или дополняют друг друга.
Каждое число приходит с пометкой `how`. Рисует схему web/compat.js. Ничего не сохраняется.
"""
import datetime as dt
import math

import astro
import numerology

PLANET_ORDER = [k for k, _ in astro.PLANETS]
NAME_RU = {'sun': 'Солнце', 'moon': 'Луна', 'mer': 'Меркурий', 'ven': 'Венера', 'mar': 'Марс', 'jup': 'Юпитер',
           'sat': 'Сатурн', 'ura': 'Уран', 'nep': 'Нептун', 'plu': 'Плутон'}
THEME = {'sun': 'самовыражение', 'moon': 'чувства', 'mer': 'мысли и речь', 'ven': 'любовь и вкус', 'mar': 'желания и напор',
         'jup': 'рост и удача', 'sat': 'долг и границы', 'ura': 'тяга к свободе', 'nep': 'мечты', 'plu': 'глубокие перемены'}
ASP_RU = {'conj': 'соединение', 'sext': 'секстиль', 'sq': 'квадрат', 'tri': 'трин', 'opp': 'оппозиция'}
TONE = {'tri': 'soft', 'sext': 'soft', 'sq': 'hard', 'opp': 'hard', 'conj': 'conj'}
MAX_ORB = {name: orb for name, _, orb in astro.ASPECTS}

# ---- веса ----
W_PLANET = {'sun': 1.0, 'moon': 1.0, 'ven': 1.0, 'mar': 0.9, 'mer': 0.8, 'jup': 0.7, 'sat': 0.8, 'ura': 0.4, 'nep': 0.4, 'plu': 0.5}
W_ASPECT = {'tri': 1.0, 'sext': 0.7, 'conj': 0.9, 'sq': -0.6, 'opp': -0.4}  # знак: + прибавляет, − отнимает
# Соединение «тяжёлых» планет (Марс, Сатурн, Уран, Нептун, Плутон) не считаем благом: оно усиливает тему, а не смягчает её
HEAVY = {'mar', 'sat', 'ura', 'nep', 'plu'}
HEAVY_CONJ = 0.2
SPHERES = [  # ключ, название, у каких планет (с любой стороны) аспект считается; вторая сторона — из списка partner
    ('feel', 'Чувства', {'moon', 'ven', 'sun'}, {'moon', 'ven', 'sun', 'nep'}),
    ('talk', 'Общение', {'mer'}, set(PLANET_ORDER)),
    ('home', 'Быт', {'sat', 'jup'}, {'sun', 'moon', 'ven', 'mer', 'sat', 'jup'}),
    ('fire', 'Страсть', {'mar', 'plu'}, {'ven', 'mar', 'sun', 'moon', 'plu'}),
]
SPHERE_WEIGHT = {'feel': 0.3, 'talk': 0.2, 'home': 0.2, 'fire': 0.3}
SCALE = 1.6  # «сколько единиц силы — это уже почти предел»: значение сферы = 50 + 50·tanh(сумма / SCALE)
ELEMENT_SHARE = 0.2  # доля стихий в общем балле; остальное — аспекты
ELEMENT_FIT = {'same': 85, 'friend': 100, 'neutral': 55, 'foe': 25}  # одна стихия / огонь–воздух, земля–вода / огонь–земля, воздух–вода / огонь–вода, земля–воздух
ELEMENT_NAMES = ['огонь', 'земля', 'воздух', 'вода']


def element_of(lon):
    return int(lon % 360 // 30) % 4  # знаки идут Огонь, Земля, Воздух, Вода по кругу


def element_relation(a, b):
    if a == b:
        return 'same'
    pair = {a, b}
    if pair in ({0, 2}, {1, 3}):
        return 'friend'
    if pair in ({0, 1}, {2, 3}):
        return 'neutral'
    return 'foe'


# ---- ключевые пары: что значит аспект именно между этими планетами ----
KEY = {
    frozenset(['sun', 'moon']): ('понимание без слов', {'soft': 'Солнце одного и Луна другого поддерживают друг друга: рядом уютно и спокойно.', 'hard': 'Солнце и Луна спорят: вы по-разному чувствуете и действуете, это учит слышать друг друга.', 'conj': 'Солнце и Луна в одном месте — один из лучших знаков близости: «мы на одной волне».'}),
    frozenset(['ven', 'mar']): ('притяжение', {'soft': 'Венера и Марс дружат: притяжение лёгкое, чувства и желания совпадают.', 'hard': 'Венера и Марс искрят: сильное притяжение с ссорами — страсть, но и споры.', 'conj': 'Венера и Марс рядом — яркое физическое и эмоциональное притяжение.'}),
    frozenset(['mer']): ('общий язык', {'soft': 'Меркурии дружат: легко разговаривать, шутки понятны с полуслова.', 'hard': 'Меркурии спорят: можно не услышать друг друга — полезно переспрашивать.', 'conj': 'Меркурии рядом: думаете и говорите похоже, закончите фразу друг за друга.'}),
    frozenset(['sun', 'ven']): ('симпатия', {'soft': 'Солнце и Венера: тёплая симпатия, вам приятно быть рядом.', 'hard': 'Солнце и Венера: симпатия есть, но вкусы и ценности иногда расходятся.', 'conj': 'Солнце и Венера рядом: сильная взаимная симпатия.'}),
    frozenset(['moon', 'ven']): ('нежность', {'soft': 'Луна и Венера: нежность и забота даются легко.', 'hard': 'Луна и Венера: по-разному проявляете заботу — важно говорить о чувствах.', 'conj': 'Луна и Венера рядом: много нежности и уюта.'}),
    frozenset(['sun']): ('главные силы', {'soft': 'Солнца дружат: у вас похожие цели и поддержка.', 'hard': 'Солнца спорят: оба хотят вести, потому важно делить роли.', 'conj': 'Солнца рядом: вы похожи по характеру — понимаете друг друга, но можете соперничать.'}),
    frozenset(['moon']): ('душевный покой', {'soft': 'Луны дружат: привычки и настроение совпадают — дома спокойно.', 'hard': 'Луны спорят: по-разному отдыхаете и переживаете — нужны уступки.', 'conj': 'Луны рядом: эмоционально вы очень близки.'}),
}
SATURN_TEXT = {'soft': 'Сатурн к {x}: прочная опора и серьёзность — отношения надолго.', 'hard': 'Сатурн к {x}: ощущение давления и ограничений; это испытание, которое закаляет.', 'conj': 'Сатурн рядом с {x}: тяжёлая, но крепкая связь, обязательства.'}
SAT_TARGET = {'sun': 'Солнцу', 'moon': 'Луне', 'ven': 'Венере'}
GENERIC = {  # a — планета первого (вы), b — второго человека
    'soft': '«{a}» у вас и «{b}» у второго человека поддерживают друг друга.',
    'hard': '«{a}» у вас и «{b}» у второго человека спорят — это искра и повод учиться уступать.',
    'conj': '«{a}» у вас и «{b}» у второго человека совпадают — тема у вас общая.',
}


def aspect_text(a, b, tone):
    """Слова про аспект между планетой a (первого) и b (второго)."""
    pair = frozenset([a, b])
    if pair in KEY:
        return KEY[pair][1][tone]
    if 'sat' in pair:
        other = b if a == 'sat' else a
        if other in SAT_TARGET:
            return SATURN_TEXT[tone].format(x=SAT_TARGET[other])
    return GENERIC[tone].format(a=THEME[a], b=THEME[b])


# ======================================================================
# Аспекты и баллы
# ======================================================================
def cross_aspects(pa, pb, rough_a=False, rough_b=False):
    """Аспекты между планетами первого (pa) и второго (pb) человека. Планеты — списки словарей с ключами k, lon.
    rough_* — время рождения неизвестно: Луна «приблизительна» (±6°), аспекты с ней помечаем."""
    out = []
    for p in pa:
        for q in pb:
            d = astro.angle_between(p['lon'], q['lon'])
            for name, exact, orb in astro.ASPECTS:
                if abs(d - exact) <= orb:
                    off = abs(d - exact)
                    rough = (rough_a and p['k'] == 'moon') or (rough_b and q['k'] == 'moon')
                    out.append({'a': p['k'], 'b': q['k'], 'type': name, 'orb': round(off, 3), 'tone': TONE[name],
                                'strength': round(1 - off / orb * 0.6, 3), 'rough': rough,
                                'key': frozenset([p['k'], q['k']]) in KEY, 'text': aspect_text(p['k'], q['k'], TONE[name])})
                    break
    return out


def aspect_value(a):
    """Вклад аспекта: вес пары × знак/сила вида × близость к точному углу (strength: 1 — точно, 0,4 — на краю орбиса)."""
    w = W_PLANET[a['a']] * W_PLANET[a['b']]
    base = W_ASPECT[a['type']]
    if a['type'] == 'conj' and (a['a'] in HEAVY or a['b'] in HEAVY):
        base = HEAVY_CONJ
    return w * base * a['strength']


def sphere_of(a):
    """Какие сферы затрагивает аспект (ключи)."""
    ks = []
    for key, _, own, partner in SPHERES:
        x, y = a['a'], a['b']
        if (x in own and y in partner) or (y in own and x in partner):
            ks.append(key)
    return ks


def score_aspects(aspects, fit):
    """Возвращает (общий балл, сферы). fit — среднее совпадение стихий 0–100.
    Сфера: 50 + 50·tanh(Σ вкладов / SCALE); нет аспектов — 50. Общий: (1 − ELEMENT_SHARE)·Σ вес_сферы·сфера + ELEMENT_SHARE·fit."""
    sums = {k: 0.0 for k, *_ in SPHERES}
    counts = {k: 0 for k, *_ in SPHERES}
    for a in aspects:
        for k in sphere_of(a):
            sums[k] += aspect_value(a)
            counts[k] += 1
    spheres = []
    for key, name, _, _ in SPHERES:
        v = 50 + 50 * math.tanh(sums[key] / SCALE)
        spheres.append({'k': key, 'name': name, 'v': round(v), 'sum': round(sums[key], 3), 'n': counts[key]})
    aspects_part = sum(SPHERE_WEIGHT[s['k']] * s['v'] for s in spheres)
    total = (1 - ELEMENT_SHARE) * aspects_part + ELEMENT_SHARE * fit
    return round(total), spheres


def element_fit(pa, pb):
    """Совпадение стихий: Солнце–Солнце, Луна–Луна и Солнце–Луна крест-накрест. Возвращает (среднее 0–100, подробности)."""
    A = {p['k']: p['lon'] for p in pa}
    B = {p['k']: p['lon'] for p in pb}
    pairs = [('sun', 'sun'), ('moon', 'moon'), ('sun', 'moon'), ('moon', 'sun')]
    rows = []
    for x, y in pairs:
        ea, eb = element_of(A[x]), element_of(B[y])
        rel = element_relation(ea, eb)
        rows.append({'a': x, 'b': y, 'ea': ELEMENT_NAMES[ea], 'eb': ELEMENT_NAMES[eb], 'rel': rel, 'v': ELEMENT_FIT[rel]})
    return sum(r['v'] for r in rows) / len(rows), rows


# ---- числа судьбы ----
GROUPS = {1: 0, 5: 0, 7: 0, 2: 1, 4: 1, 8: 1, 3: 2, 6: 2, 9: 2}  # три «тройки»: ум (1-5-7), опора (2-4-8), чувство (3-6-9)
GROUP_NAME = ['ум и поиск (1-5-7)', 'опора и труд (2-4-8)', 'чувство и творчество (3-6-9)']


def compare_numbers(a, b):
    """a, b — числа судьбы (в том числе 11 и 22). Сводим к 1–9 и сравниваем."""
    ra, rb = numerology.reduce_num(a, ()), numerology.reduce_num(b, ())
    if ra == rb:
        text = f'Числа судьбы совпадают ({a} и {b}): вы понимаете друг друга с полуслова, но повторяете и слабые места друг друга.'
    elif GROUPS[ra] == GROUPS[rb]:
        text = f'Числа судьбы {a} и {b} из одной тройки — {GROUP_NAME[GROUPS[ra]]}: близкий склад, общие ценности.'
    else:
        text = f'Числа судьбы {a} и {b} из разных троек ({GROUP_NAME[GROUPS[ra]]} и {GROUP_NAME[GROUPS[rb]]}): вы дополняете друг друга, но смотрите на жизнь по-разному.'
    return {'a': a, 'b': b, 'text': text,
            'how': 'Число судьбы — сумма цифр даты рождения; числа 1–9 делятся на три тройки (1-5-7, 2-4-8, 3-6-9) — так принято в популярной нумерологии, это не точная наука.'}


# ======================================================================
# Всё вместе
# ======================================================================
class SynError(ValueError):
    """Понятная пользователю ошибка во входных данных."""


def person(data, who):
    try:
        birth = astro.parse_input(data)
    except astro.ChartError as e:
        raise SynError(f'{who}: {e}') from None
    return birth, astro.calc_chart(birth)


def verdict(score):
    if score >= 80:
        return 'Очень гармоничная пара: много поддержки и взаимопонимания.'
    if score >= 65:
        return 'Хорошая совместимость: есть и лёгкость, и над чем поработать.'
    if score >= 50:
        return 'Средняя совместимость: сильные стороны и сложности уравновешены.'
    if score >= 35:
        return 'Непростая пара: много напряжения — зато много и роста.'
    return 'Очень разные карты: понадобятся терпение и уважение к различиям.'


def calc_synastry(data_a, data_b):
    """data_a — вы (то, что введено на вкладке «Карта»), data_b — второй человек: имя, дата, время, город (как для /api/chart)."""
    ba, ca = person(data_a, 'Ваша карта')
    bb, cb = person(data_b, 'Второй человек')
    asp = cross_aspects(ca['planets'], cb['planets'], not ca['timeKnown'], not cb['timeKnown'])
    fit, fit_rows = element_fit(ca['planets'], cb['planets'])
    score, spheres = score_aspects(asp, fit)
    asp.sort(key=lambda a: (not a['key'], -abs(aspect_value(a))))  # сначала ключевые пары, потом по силе вклада
    notes = []
    if not ca['timeKnown'] or not cb['timeKnown']:
        who = 'У вас' if not ca['timeKnown'] and cb['timeKnown'] else 'У второго человека' if not cb['timeKnown'] and ca['timeKnown'] else 'У обоих'
        notes.append(f'{who} время рождения неизвестно: Луна взята на полдень и может отличаться на ±6° — аспекты с ней отмечены «≈»; дома и оси в синастрии не используются.')
    year = dt.date.today().year
    nums = compare_numbers(*(numerology.calc_numerology('', dt.date.fromisoformat(b['date']), year)['destiny']['v'] for b in (ba, bb)))
    return {
        'a': side(ba, ca), 'b': side(bb, cb), 'aspects': [{**a, 'key': bool(a['key'])} for a in asp], 'score': score, 'spheres': spheres,
        'verdict': verdict(score), 'elements': {'fit': round(fit, 1), 'rows': fit_rows}, 'numbers': nums, 'notes': notes,
        'how': (f'Аспекты между планетами двух карт (углы и орбисы как в натальной карте). Каждый даёт вклад: вес пары планет × '
                f'вид аспекта (трин +1, секстиль +0,7, соединение +0,9, квадрат −0,6, оппозиция −0,4) × близость к точному углу. '
                f'Сфера = 50 + 50·tanh(сумма / {SCALE}); общий балл = 80% взвешенных сфер (чувства 30%, общение 20%, быт 20%, страсть 30%) '
                f'+ 20% совпадения стихий Солнца и Луны.'),
    }


def side(birth, chart):
    """Что нужно схеме про одного человека: подпись, планеты (долгота, ретроград), асцендент, если известно время."""
    return {'name': birth['name'], 'date': birth['date'], 'time': birth['time'], 'place': birth['place'],
            'planets': [{'k': p['k'], 'lon': p['lon'], 'retro': p['retro']} for p in chart['planets']],
            'asc': chart['asc'], 'timeKnown': chart['timeKnown']}
