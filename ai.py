"""«Разбор» на вкладке «Сегодня» и на странице «Полный разбор».

Из готового расчёта (карта, числа, сегодняшний день) собираются ФАКТЫ — короткие строки вроде «Солнце — Телец 12°, 10-й дом».
Чтобы дополнить разбор через интернет (внешний сервис без ключа), уходят только они: знаки, дома, градусы и числа.
Имя, дата, время и город рождения не отправляются и в факты не попадают (проверка — tests/verify_ai.py).
Нет интернета или сервис не ответил — программа собирает разбор из готовых текстов (`fallback_sections`), он есть всегда.
Расчёт карты — astro.py, числа — numerology.py, сегодняшний день — today.py.
"""
import hashlib
import json
import os
import re
import threading
import urllib.request

import astro
import numerology
import today

AI_URL = os.environ.get('STAR_PASSPORT_AI_URL') or 'https://text.pollinations.ai/openai'  # переменная — для проверок без сети
AI_MODEL = 'openai'
AI_TIMEOUT = 60
CLIENT = 'star-passport'  # общее имя программы в запросе: ни имени, ни почты пользователя

SIGNS = ['Овен', 'Телец', 'Близнецы', 'Рак', 'Лев', 'Дева', 'Весы', 'Скорпион', 'Стрелец', 'Козерог', 'Водолей', 'Рыбы']
SIGN_IN = ['Овне', 'Тельце', 'Близнецах', 'Раке', 'Льве', 'Деве', 'Весах', 'Скорпионе', 'Стрельце', 'Козероге', 'Водолее', 'Рыбах']
PLANET = {'sun': 'Солнце', 'moon': 'Луна', 'mer': 'Меркурий', 'ven': 'Венера', 'mar': 'Марс', 'jup': 'Юпитер',
          'sat': 'Сатурн', 'ura': 'Уран', 'nep': 'Нептун', 'plu': 'Плутон'}
ASPECT = {'conj': 'соединение', 'sext': 'секстиль', 'sq': 'квадрат', 'tri': 'трин', 'opp': 'оппозиция'}
SECTIONS = [('char', 'Характер', 'ХАРАКТЕР'), ('power', 'Сильные стороны', 'СИЛЬНЫЕ СТОРОНЫ'), ('today', 'Сегодня', 'СЕГОДНЯ')]


class AiError(ValueError):
    """Понятная пользователю ошибка во входных данных."""


# ======================================================================
# Факты — единственное, что уходит в интернет
# ======================================================================
def sign_deg(lon):
    lon %= 360
    return int(lon // 30), int(lon % 30)


def planet_line(p, time_known):
    s, d = sign_deg(p['lon'])
    house = f", {p['house']}-й дом" if time_known and p.get('house') else ''
    return f"{PLANET[p['k']]} — {SIGNS[s]} {d}°{', ретроград' if p.get('retro') else ''}{house}"


def build_facts(chart, nums, td):
    """chart — astro.calc_chart, nums — numerology.calc_all, td — today.calc_today. Возвращает список строк-фактов."""
    known = chart['timeKnown']
    facts = ['НАТАЛЬНАЯ КАРТА:']
    facts += [planet_line(p, known) for p in chart['planets']]
    if known and chart.get('asc') is not None:
        s, d = sign_deg(chart['asc'])
        facts.append(f'Асцендент — {SIGNS[s]} {d}°')
        s, d = sign_deg(chart['mc'])
        facts.append(f'Середина неба (MC) — {SIGNS[s]} {d}°')
    else:
        facts.append('Время рождения неизвестно: дома и асцендент не считались')
    tight = sorted((a for a in chart['aspects'] if a['orb'] <= 3), key=lambda a: a['orb'])[:6]
    for a in tight:
        facts.append(f"Аспект: {PLANET[a['a']]} — {ASPECT[a['type']]} — {PLANET[a['b']]}")
    n = nums['numerology']
    facts.append('ЧИСЛА:')
    facts.append(f"Число судьбы — {n['destiny']['v']}")
    if n['soul']:
        facts.append(f"Число души — {n['soul']['v']}")
    if n['personality']:
        facts.append(f"Число личности — {n['personality']['v']}")
    facts.append(f"Личный год — {n['year']['v']}")
    m = nums['matrix']
    facts.append(f"Аркан центра матрицы — {m['center']['v']} ({m['names'][str(m['center']['v'])]}); "
                 f"аркан предназначения — {m['axes']['purpose']['v']} ({m['names'][str(m['axes']['purpose']['v'])]})")
    facts.append('СЕГОДНЯ:')
    mo = td['moon']
    facts.append(f"Луна сейчас в знаке {SIGNS[mo['sign']]}, фаза: {mo['phaseName'].lower()}")
    for a in td['transits']['aspects'][:3]:
        facts.append(f"Транзит: {PLANET[a['tr']]} (сегодня) — {ASPECT[a['type']]} — {PLANET[a['nat']]} в натальной карте")
    for r in td['bio']['rhythms']:
        facts.append(f"Биоритм «{r['name'].lower()}»: " + ('критический день' if r['crit'] else 'рост' if r['up'] else 'спад'))
    z = td['bazi']
    facts.append(f"Ба-Цзы: господин дня — {z['master']['name']} ({z['master']['elName'].lower()}, {'ян' if z['master']['yang'] else 'инь'})"
                 + (f"; не хватает стихий: {', '.join(l['name'].lower() for l in z['lacking'])}" if z['lacking'] else ''))
    return facts


PROMPT = (
    'Ты — тёплый и внимательный рассказчик: пишешь астрологический «паспорт» человека. Пиши по-русски, простым живым языком, '
    'обращайся на «вы». Опирайся ТОЛЬКО на факты ниже, ничего не выдумывай и не называй имён и дат. Без медицинских, финансовых '
    'и юридических советов и без пугающих предсказаний. Говори уважительно.\n'
    'Ответ — ровно три раздела, каждый начинается со строки-заголовка:\n'
    'ХАРАКТЕР:\nСИЛЬНЫЕ СТОРОНЫ:\nСЕГОДНЯ:\n'
    'В каждом разделе один абзац из 3–5 предложений, без списков, без звёздочек и разметки. '
    'Раздел «Сегодня» опирай на строки блока СЕГОДНЯ.\n\nФАКТЫ:\n'
)


def build_prompt(facts):
    return PROMPT + '\n'.join(facts)


# ======================================================================
# Запрос во внешний сервис (дополнить разбор через интернет)
# ======================================================================
def ask_network(prompt, url=None):
    """Запрашивает дополненный текст. Возвращает текст ответа или бросает исключение (нет сети, ошибка сервиса, пустой ответ)."""
    body = json.dumps({'model': AI_MODEL, 'messages': [{'role': 'user', 'content': prompt}], 'temperature': 0.8}).encode('utf-8')
    req = urllib.request.Request(url or AI_URL, body, {'Content-Type': 'application/json', 'User-Agent': CLIENT})
    with urllib.request.urlopen(req, timeout=AI_TIMEOUT) as r:  # системный прокси Windows urllib берёт сам
        raw = r.read(1_000_000).decode('utf-8', 'replace')
    try:
        data = json.loads(raw)
        text = data['choices'][0]['message']['content']
    except (ValueError, KeyError, IndexError, TypeError):
        text = raw  # сервис мог ответить просто текстом
    return text or ''


def parse_answer(text):
    """Режет ответ на три раздела по строкам-заголовкам. Мусор (реклама сервиса, разметка) убирает.
    Возвращает список {'k','title','text'} или None, если ответ не годится."""
    text = str(text or '').replace('\r', '')
    lines = []
    for ln in text.split('\n'):
        if re.search(r'pollinations|\bsupport\b.*\bai\b', ln, re.I) and len(ln) < 300:
            break  # приписка сервиса в конце ответа
        lines.append(ln)
    marks = {head: (k, title) for k, title, head in SECTIONS}
    found, cur = {}, None
    for ln in lines:
        clean = re.sub(r'[*_#`>]+', '', ln).strip()
        m = re.match(r'^(ХАРАКТЕР|СИЛЬНЫЕ СТОРОНЫ|СЕГОДНЯ)\s*:?\s*(.*)$', clean, re.I)
        if m and m.group(1).upper() in marks:
            cur = marks[m.group(1).upper()][0]
            found[cur] = [m.group(2)] if m.group(2) else []
        elif cur and clean:
            found[cur].append(re.sub(r'^[-•·]\s+', '', clean))
    out = []
    for k, title, _ in SECTIONS:
        body = ' '.join(found.get(k, [])).strip()
        if body:
            out.append({'k': k, 'title': title, 'text': body[:1500]})
    joined = ' '.join(s['text'] for s in out)
    letters, cyr = len(re.findall(r'[A-Za-zА-Яа-яЁё]', joined)), len(re.findall(r'[А-Яа-яЁё]', joined))
    if len(out) < 3 or len(joined) < 250 or not letters or cyr / letters < 0.7:
        return None
    return out


# ======================================================================
# Запасные тексты — без интернета
# ======================================================================
PLANET_DO = {'sun': 'Суть и воля', 'moon': 'Чувства и привычки', 'mer': 'Ум и речь', 'ven': 'Любовь и вкус', 'mar': 'Энергия и напор'}
SIGN_MANNER = ['прямо, быстро и с азартом', 'упорно, надёжно и со вкусом', 'любопытно, легко и разнообразно',
               'бережно, чувствительно и по-домашнему', 'ярко, щедро и на виду', 'аккуратно, расчётливо и по делу',
               'дипломатично, красиво и в паре', 'глубоко, страстно и до конца', 'широко, свободно и с оптимизмом',
               'сдержанно, ответственно и всерьёз', 'независимо, нестандартно и по-дружески', 'мягко, интуитивно и мечтательно']
HOUSE_AREA = ['в самовыражении и внешнем образе', 'в деньгах и ценностях', 'в общении, учёбе и поездках', 'в доме, семье и корнях',
              'в творчестве, любви и детях', 'в работе, здоровье и быту', 'в партнёрстве и браке', 'в кризисах и общих ресурсах',
              'в путешествиях и взглядах на жизнь', 'в карьере и призвании', 'в дружбе и планах на будущее', 'во внутреннем мире и уединении']
ASC_TEXT = ['Первое впечатление — напористое и прямое.', 'Первое впечатление — спокойное и надёжное.', 'Первое впечатление — живое и общительное.',
            'Первое впечатление — мягкое и заботливое.', 'Первое впечатление — яркое и уверенное.', 'Первое впечатление — собранное и вдумчивое.',
            'Первое впечатление — приветливое и аккуратное.', 'Первое впечатление — загадочное и сильное.', 'Первое впечатление — открытое и энергичное.',
            'Первое впечатление — серьёзное и сдержанное.', 'Первое впечатление — необычное и дружелюбное.', 'Первое впечатление — нежное и мечтательное.']
ELEMENT_TEXT = [  # огонь, земля, воздух, вода: у кого больше планет
    'Больше всего планет в огненных знаках: вам свойственны инициатива, азарт и умение зажигать других.',
    'Больше всего планет в земных знаках: вы опираетесь на практичность, терпение и привычку доводить дело до результата.',
    'Больше всего планет в воздушных знаках: сильная сторона — общение, любопытство и умение быстро находить общий язык.',
    'Больше всего планет в водных знаках: вы тонко чувствуете людей и настроение, на вас опираются в трудную минуту.',
]
STRENGTH = {
    'ven': 'Венера в {s} — вкус и умение ладить с людьми: вы делаете это {m}.',
    'jup': 'Юпитер в {s} — рост и удача приходят там, где вы действуете {m}.',
    'mer': 'Меркурий в {s} — мышление и речь: вы думаете и говорите {m}.',
}


def fallback_sections(chart, nums, td):
    """Три раздела из готовых текстов программы. Работают без интернета; факты берут из того же расчёта."""
    known = chart['timeKnown']
    P = {p['k']: p for p in chart['planets']}
    n = nums['numerology']

    def where(k):
        p = P[k]
        s = int(p['lon'] % 360 // 30)
        h = f", {HOUSE_AREA[p['house'] - 1]}" if known and p.get('house') else ''
        return s, h

    char = []
    for k in ('sun', 'moon'):
        s, h = where(k)
        char.append(f"{PLANET[k]} в знаке «{SIGNS[s]}»: {PLANET_DO[k].lower()} проявляются {SIGN_MANNER[s]}{h}.")
    if known and chart.get('asc') is not None:
        char.append(ASC_TEXT[int(chart['asc'] % 360 // 30)])
    char.append(f"Число судьбы {n['destiny']['v']} — {n['destiny']['hint'].lower()}")
    if n['soul']:
        char.append(f"Число души {n['soul']['v']}: {n['soul']['hint'].lower()}")

    power = []
    for k in ('ven', 'jup', 'mer'):
        s, _ = where(k)
        power.append(STRENGTH[k].format(s=SIGN_IN[s], m=SIGN_MANNER[s]))
    el = [0, 0, 0, 0]
    for p in chart['planets']:
        el[int(p['lon'] % 360 // 30) % 4] += 1
    power.append(ELEMENT_TEXT[el.index(max(el))])
    soft = sum(1 for a in chart['aspects'] if a['type'] in ('tri', 'sext'))
    hard = sum(1 for a in chart['aspects'] if a['type'] in ('sq', 'opp'))
    if soft > hard:
        power.append('В карте больше мягких связей между планетами — многое получается у вас естественно, без борьбы.')
    elif hard > soft:
        power.append('В карте много напряжённых связей — они дают энергию и упорство: вы растёте там, где нужно преодолевать.')
    if n['personality']:
        power.append(f"Число личности {n['personality']['v']}: {n['personality']['hint'].lower()}")

    day = list(td['advice'])
    day.append(f"Личный год {n['year']['v']}: {n['year']['hint'].lower()}")
    return [{'k': k, 'title': title, 'text': ' '.join(t)} for (k, title, _), t in zip(SECTIONS, (char, power, day))]


# ======================================================================
# Всё вместе
# ======================================================================
_cache = {}
_cache_lock = threading.Lock()


def calc_analysis(data, net=True, refresh=False, on=None, url=None):
    """data — данные рождения (как для /api/chart). net=False — без интернета (сразу запасные тексты).
    Возвращает {'source': 'ai'|'fallback', 'sections', 'facts', 'error'}; в 'facts' — ровно то, что ушло (или ушло бы) в сеть."""
    try:
        birth = astro.parse_input(data)
        nums = numerology.calc_all({'name': birth['name'], 'date': birth['date']})
        chart = astro.calc_chart(birth)
        td = today.calc_today(birth, on)
    except (astro.ChartError, numerology.NumError, today.TodayError) as e:
        raise AiError(str(e)) from None
    facts = build_facts(chart, nums, td)
    out = {'source': 'fallback', 'sections': fallback_sections(chart, nums, td), 'facts': facts, 'error': None, 'net': bool(net)}
    if not net:
        return out
    key = hashlib.sha256('\n'.join(facts).encode('utf-8')).hexdigest()
    with _cache_lock:
        hit = None if refresh else _cache.get(key)
    if hit:
        return {**out, 'source': 'ai', 'sections': hit}
    try:
        sections = parse_answer(ask_network(build_prompt(facts), url))
    except Exception as e:  # noqa: BLE001 — нет сети, сервис недоступен, таймаут: запасные тексты
        out['error'] = f'не удалось связаться с сервисом ({type(e).__name__})'
        return out
    if not sections:
        out['error'] = 'сервис ответил невнятно'
        return out
    with _cache_lock:
        _cache[key] = sections
        if len(_cache) > 20:
            _cache.pop(next(iter(_cache)))
    return {**out, 'source': 'ai', 'sections': sections}
