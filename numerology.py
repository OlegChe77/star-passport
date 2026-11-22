"""Числа по дате и имени: нумерология, квадрат Пифагора, матрица судьбы.

Чистая арифметика, без внешних библиотек. Каждое число приходит с пометкой `how` — как оно получено
(в схемах и под ними программа подписывает расчёт: методики авторские, источники расходятся в деталях).
Рисуют схемы web/numbers.js; расчёт карты неба — astro.py.
"""
import datetime as dt

YEAR_MIN, YEAR_MAX = 1600, 2100
MASTER = (11, 22)  # не сокращаются (кроме личного года: он всегда 1–9, ведь цикл из девяти лет)


class NumError(ValueError):
    """Понятная пользователю ошибка во входных данных."""


# ---------- ввод ----------
def parse(data):
    """Имя (может быть пустым), дата и необязательный год для личного года (по умолчанию — текущий)."""
    if not isinstance(data, dict):
        raise NumError('Нет данных рождения.')
    name = ' '.join(str(data.get('name') or '').split())[:60]
    try:
        date = dt.date.fromisoformat(str(data.get('date') or ''))
    except ValueError:
        raise NumError('Дата рождения введена неверно.') from None
    if not YEAR_MIN <= date.year <= YEAR_MAX:
        raise NumError(f'Год рождения должен быть между {YEAR_MIN} и {YEAR_MAX}.')
    try:
        year = int(data.get('year') or dt.date.today().year)
    except (TypeError, ValueError):
        raise NumError('Год для личного года введён неверно.') from None
    if not YEAR_MIN <= year <= YEAR_MAX + 20:
        year = dt.date.today().year
    return name, date, year


# ---------- общие приёмы ----------
def digsum(n):
    return sum(int(c) for c in str(abs(int(n))))


def reduce_num(n, keep=MASTER):
    """Сводит число к одной цифре; числа из keep не трогает."""
    while n > 9 and n not in keep:
        n = digsum(n)
    return n


def sum_how(parts, total, keep=MASTER):
    """'1+4+0 = 5' и, если надо сокращать дальше, '→ 3+1 = 4'; для мастер-чисел — пометка."""
    text = '+'.join(str(p) for p in parts) + f' = {total}'
    n = total
    while n > 9 and n not in keep:
        text += f' → {"+".join(str(n))} = {digsum(n)}'
        n = digsum(n)
    if n in keep and n > 9:
        text += ' (мастер-число, не сокращается)'
    return text


# ---------- 1. нумерология ----------
RU = {c: n for n, letters in enumerate(['АИСЪ', 'БЙТЫ', 'ВКУЬ', 'ГЛФЭ', 'ДМХЮ', 'ЕНЦЯ', 'ЁОЧ', 'ЖПШ', 'ЗРЩ'], 1) for c in letters}
LAT = {c: n for n, letters in enumerate(['AJS', 'BKT', 'CLU', 'DMV', 'ENW', 'FOX', 'GPY', 'HQZ', 'IR'], 1) for c in letters}
RU_VOWELS, LAT_VOWELS = set('АЕЁИОУЫЭЮЯ'), set('AEIOU')  # Ъ и Ь — не звуки, ни в гласных, ни в согласных

KW = {
    1: 'Начало, воля, лидерство', 2: 'Союз, такт, терпение', 3: 'Творчество, слово, радость',
    4: 'Основа, порядок, труд', 5: 'Перемены, свобода, опыт', 6: 'Семья, забота, гармония',
    7: 'Тишина, анализ, поиск смысла', 8: 'Сила, деньги, результат', 9: 'Широта, сострадание, итоги',
    11: 'Вдохновение, интуиция, свет', 22: 'Большие дела, мастер-строитель',
}
HINT = {
    'destiny': {
        1: 'Путь лидера: начинать самому.', 2: 'Путь миротворца: союзы.', 3: 'Путь творца: слово и образ.',
        4: 'Строить надёжно и по шагам.', 5: 'Путь перемен: свобода и опыт.', 6: 'Путь заботы: семья и дом.',
        7: 'Путь искателя: знание и смысл.', 8: 'Путь результата: дело и деньги.', 9: 'Путь служения: отдавать миру.',
        11: 'Путь вдохновителя других.', 22: 'Путь большого строителя.',
    },
    'soul': {
        1: 'Хочется самому решать.', 2: 'Хочется близости и мира.', 3: 'Хочется творить и делиться.',
        4: 'Хочется опоры и порядка.', 5: 'Хочется свободы и новизны.', 6: 'Хочется заботы и уюта.',
        7: 'Внутренний мир важнее шума.', 8: 'Хочется силы и признания.', 9: 'Хочется помогать и отдавать.',
        11: 'Хочется вдохновлять людей.', 22: 'Хочется строить на века.',
    },
    'personality': {
        1: 'Вы выглядите уверенным лидером.', 2: 'Мягкий, располагающий человек.', 3: 'Яркий, остроумный собеседник.',
        4: 'Надёжный, сдержанный человек.', 5: 'Живой и непредсказуемый.', 6: 'Тёплый, заботливый человек.',
        7: 'Загадочный, немногословный.', 8: 'Солидный, деловой человек.', 9: 'Щедрый, душевный человек.',
        11: 'Необычный, «светящийся» человек.', 22: 'Масштабный, серьёзный человек.',
    },
    'year': {
        1: 'Время начинать новое.', 2: 'Тонкая настройка вместо рывка.', 3: 'Больше общения и радости.',
        4: 'Закладка фундамента, труд.', 5: 'Поездки, свобода, новый опыт.', 6: 'Семья и ответственность.',
        7: 'Осмысление, учёба, отдых.', 8: 'Деньги, карьера, результаты.', 9: 'Завершение, освобождение.',
    },
}
YEAR_KW = {
    1: 'Начало', 2: 'Партнёрство и терпение', 3: 'Творчество и общение', 4: 'Труд и фундамент', 5: 'Перемены',
    6: 'Семья и ответственность', 7: 'Осмысление', 8: 'Деньги и результаты', 9: 'Завершение',
}


def entry(role, total, how, keep=MASTER):
    v = reduce_num(total, keep)
    return {
        'v': v, 'raw': total, 'master': v in MASTER and v > 9, 'how': how,
        'kw': YEAR_KW[v] if role == 'year' else KW[v], 'hint': HINT[role][v],
    }


def name_parts(name):
    """Гласные и согласные имени как списки (буква, цифра). Буквы кириллицы и латиницы, остальное пропускается."""
    vow, con = [], []
    for ch in name.upper():
        if ch in RU:
            if ch not in 'ЪЬ':
                (vow if ch in RU_VOWELS else con).append((ch, RU[ch]))
        elif ch in LAT:
            (vow if ch in LAT_VOWELS else con).append((ch, LAT[ch]))
    return vow, con


def name_entry(role, pairs, label):
    if not pairs:
        return None
    letters = '+'.join(c for c, _ in pairs)
    nums = [n for _, n in pairs]
    return entry(role, sum(nums), f'{label} {letters} = ' + sum_how(nums, sum(nums)))


def personal_year(date, year):
    parts = [int(c) for c in f'{date.day:02d}{date.month:02d}{year}']
    return reduce_num(sum(parts), ()), parts


def calc_numerology(name, date, year):
    digits = [int(c) for c in f'{date.day:02d}{date.month:02d}{date.year}']
    destiny = entry('destiny', sum(digits), 'цифры даты ' + sum_how(digits, sum(digits)))
    vow, con = name_parts(name)
    soul = name_entry('soul', vow, 'гласные')
    pers = name_entry('personality', con, 'согласные')
    py, py_parts = personal_year(date, year)
    ytotal = sum(py_parts)
    yhow = f'день, месяц и {year} год: ' + sum_how(py_parts, ytotal, ())
    year_e = entry('year', ytotal, yhow, ())
    start = year - (py - 1)  # личный год идёт по кругу 1…9: год, когда он был равен 1, — начало цикла
    cycle = [{'year': start + i, 'v': personal_year(date, start + i)[0]} for i in range(9)]
    return {
        'destiny': destiny, 'soul': soul, 'personality': pers, 'year': year_e, 'yearOf': year,
        'cycle': cycle, 'cur': py - 1, 'hasName': bool(name),
    }


# ---------- 2. квадрат Пифагора ----------
CELL_NAME = {1: 'Характер', 2: 'Энергия', 3: 'Познание', 4: 'Здоровье', 5: 'Логика', 6: 'Труд', 7: 'Удача', 8: 'Долг', 9: 'Память'}


def calc_pythagoras(date):
    ds = f'{date.day:02d}{date.month:02d}{date.year}'
    digits = [int(c) for c in ds]
    w1 = sum(digits)
    w2 = digsum(w1)
    late = date.year >= 2000
    if late:
        w3 = w1 + 19
        h3 = f'{w1} + 19 = {w3}'
        variant = 'Вариант для рождённых в 2000 году и позже: 3-е число = 1-е + 19.'
    else:
        first = int(str(date.day)[0])  # день 05 → первая значащая цифра 5; 14 → 1
        w3 = max(w1 - 2 * first, 0)
        h3 = f'{w1} − 2×{first} = {w3}'
        variant = 'Вариант для рождённых до 2000 года: 3-е число = 1-е − 2 × первая цифра дня.'
    w4 = digsum(w3)
    work = [w1, w2, w3, w4]
    how = [
        f'1-е: сумма цифр даты {"+".join(map(str, digits))} = {w1}',
        f'2-е: сумма цифр первого {"+".join(str(w1))} = {w2}',
        f'3-е: {h3}',
        f'4-е: сумма цифр третьего {"+".join(str(w3))} = {w4}',
    ]
    counts = {d: 0 for d in range(1, 10)}
    for ch in ds + ''.join(map(str, work)):
        if ch != '0':
            counts[int(ch)] += 1
    n = counts
    return {
        'work': work, 'how': how, 'variant': variant, 'late': late,
        'cells': [n[d] for d in range(1, 10)],
        'cols': [n[1] + n[2] + n[3], n[4] + n[5] + n[6], n[7] + n[8] + n[9]],   # 1-2-3 · 4-5-6 · 7-8-9
        'rows': [n[1] + n[4] + n[7], n[2] + n[5] + n[8], n[3] + n[6] + n[9]],   # 1-4-7 · 2-5-8 · 3-6-9
        'temper': n[1] + n[5] + n[9], 'spirit': n[3] + n[5] + n[7],
        'missing': [d for d in range(1, 10) if not n[d]],
    }


# ---------- 3. матрица судьбы ----------
ARCANA = {
    1: ('Маг', 'Воля, инициатива, умение начинать и превращать замысел в дело.'),
    2: ('Жрица', 'Интуиция, скрытое знание, умение слушать и ждать.'),
    3: ('Императрица', 'Творческая сила, изобилие, забота, красота.'),
    4: ('Император', 'Порядок, структура, власть и ответственность за других.'),
    5: ('Иерофант', 'Учитель, традиция, наставничество, нравственные ориентиры.'),
    6: ('Влюблённые', 'Выбор, любовь, притяжение, согласие ценностей.'),
    7: ('Колесница', 'Движение к цели, победа через самоконтроль.'),
    8: ('Справедливость', 'Баланс, закон, честность; всё сделанное возвращается.'),
    9: ('Отшельник', 'Уединение, мудрость, поиск внутренней опоры.'),
    10: ('Колесо Фортуны', 'Циклы, повороты судьбы, шанс и умение им воспользоваться.'),
    11: ('Сила', 'Внутренняя сила, мужество, мягкая власть над страстями.'),
    12: ('Повешенный', 'Иной взгляд, жертва, пауза перед прорывом.'),
    13: ('Смерть', 'Завершение и обновление, умение отпускать старое.'),
    14: ('Умеренность', 'Гармония, равновесие, терпение, исцеление.'),
    15: ('Дьявол', 'Искушения, привязанности, сильные страсти и тяга к материальному.'),
    16: ('Башня', 'Внезапные перемены, крушение иллюзий, освобождение.'),
    17: ('Звезда', 'Надежда, вдохновение, талант, вера в будущее.'),
    18: ('Луна', 'Чувствительность, сны, страхи и иллюзии.'),
    19: ('Солнце', 'Радость, успех, ясность, жизненная энергия.'),
    20: ('Суд', 'Пробуждение, призвание, прощение, новые начала.'),
    21: ('Мир', 'Целостность, завершённость, успех в большом масштабе.'),
    22: ('Шут', 'Свобода, лёгкость, начало пути, доверие к жизни и риск.'),
}
# порядок обхода по часовой стрелке от левой точки: сторона личного квадрата (А, Б, В, Г) и углы родового (Д, Е, Ж, З)
ORDER = ['А', 'Д', 'Б', 'Е', 'В', 'Ж', 'Г', 'З']
ROLE = {
    'А': 'день рождения — внешний образ, как вас воспринимают', 'Б': 'месяц — таланты и опора',
    'В': 'год — что важно проработать', 'Г': 'сумма А+Б+В — главная задача',
    'Д': 'род отца (верхний левый угол): А+Б', 'Е': 'род матери (верхний правый угол): Б+В',
    'Ж': 'род отца (нижний правый угол): В+Г', 'З': 'род матери (нижний левый угол): Г+А',
    'Ц': 'сумма А+Б+В+Г — зона комфорта, суть личности',
}


def rd(n):
    """Аркан 1–22: что больше 22 — вычитаем 22 (самая распространённая схема)."""
    while n > 22:
        n -= 22
    return n


def rd_how(parts, total):
    text = '+'.join(map(str, parts)) + f' = {total}' if len(parts) > 1 else f'{total}'
    return text + (f' → {total} − 22 = {rd(total)}' if total > 22 else '')


def calc_matrix(date):
    A = rd(date.day)
    B = rd(date.month)
    ys = digsum(date.year)
    V = rd(ys)
    G = rd(A + B + V)
    Ctr = rd(A + B + V + G)
    base = {'А': A, 'Б': B, 'В': V, 'Г': G}
    corner = {'Д': rd(A + B), 'Е': rd(B + V), 'Ж': rd(V + G), 'З': rd(G + A)}
    vals = {**base, **corner}
    how = {
        'А': f'день {date.day}' + (f' → {date.day} − 22 = {A}' if date.day > 22 else ''),
        'Б': f'месяц {date.month}',
        'В': f'год {date.year}: ' + '+'.join(str(date.year)) + f' = {ys}' + (f' → {ys} − 22 = {V}' if ys > 22 else ''),
        'Г': 'А+Б+В: ' + rd_how([A, B, V], A + B + V),
        'Д': 'А+Б: ' + rd_how([A, B], A + B), 'Е': 'Б+В: ' + rd_how([B, V], B + V),
        'Ж': 'В+Г: ' + rd_how([V, G], V + G), 'З': 'Г+А: ' + rd_how([G, A], G + A),
        'Ц': 'А+Б+В+Г: ' + rd_how([A, B, V, G], A + B + V + G),
    }
    outer = [{'k': k, 'v': vals[k], 'how': how[k], 'role': ROLE[k]} for k in ORDER]
    mids = [{'k': k, 'v': rd(vals[k] + Ctr), 'how': f'{k} + центр: ' + rd_how([vals[k], Ctr], vals[k] + Ctr)} for k in ORDER]
    inner = []
    for k in 'АБВГ':
        mid = rd(vals[k] + Ctr)
        inner.append({'k': k, 'v': rd(mid + Ctr), 'how': f'узел {k}–центр + центр: ' + rd_how([mid, Ctr], mid + Ctr)})
    sky, earth = rd(B + G), rd(A + V)
    purpose = rd(sky + earth)
    axes = {
        'sky': {'v': sky, 'how': 'небо = Б+Г: ' + rd_how([B, G], B + G)},
        'earth': {'v': earth, 'how': 'земля = А+В: ' + rd_how([A, V], A + V)},
        'purpose': {'v': purpose, 'how': 'небо + земля: ' + rd_how([sky, earth], sky + earth)},
    }
    where = {}  # аркан → где встретился (точки по порядку, потом узлы и оси)

    def note(v, label):
        lst = where.setdefault(v, [])
        if label not in lst:
            lst.append(label)
    for o in outer:
        note(o['v'], o['k'])
    note(Ctr, 'центр')
    for k, v in (('небо', sky), ('земля', earth), ('предназначение', purpose)):
        note(v, k)
    for o in mids + inner:
        note(o['v'], 'узлы')
    arcana = {str(v): {'name': ARCANA[v][0], 'text': ARCANA[v][1], 'at': at} for v, at in sorted(where.items())}
    names = {str(v): ARCANA[v][0] for v in range(1, 23)}
    return {
        'outer': outer, 'center': {'v': Ctr, 'how': how['Ц'], 'role': ROLE['Ц']}, 'mids': mids, 'inner': inner,
        'axes': axes, 'arcana': arcana, 'names': names,
        'rule': 'Если при сложении выходит больше 22, вычитаем 22: 31 → 9.',
    }


def calc_all(data):
    name, date, year = parse(data)
    return {
        'numerology': calc_numerology(name, date, year),
        'pythagoras': calc_pythagoras(date),
        'matrix': calc_matrix(date),
    }
