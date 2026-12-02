"""Звёздный паспорт: страница в браузере + значок у часов.

Сервер Flask слушает только 127.0.0.1 (порт 8770, можно сменить «port» в settings.json).
Запуск — Запуск.bat (окно с установкой) или ярлык → launch.vbs (без окна). С ключом --tray программа живёт
значком у часов, без него — в окне консоли (так удобно при разработке: python app.py).
Расчёт карты — astro.py (Swiss Ephemeris), поиск города — places.py, обновление с GitHub — updater.py.
"""
import json
import logging
import os
import queue
import shutil
import socket
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
import webbrowser
from pathlib import Path

BASE = Path(__file__).resolve().parent
WEB = BASE / 'web'
ICON = WEB / 'icon.ico'
SETTINGS = BASE / 'settings.json'
LOG = BASE / 'program.log'
APP_NAME = 'Звёздный паспорт'
APP_ID = 'star-passport'  # по нему /api/status отличает нашу программу от чужой на том же порту
HOST = '127.0.0.1'
DEFAULT_PORT = 8770
TRAY = '--tray' in sys.argv
NO_BROWSER = '--no-browser' in sys.argv
DEFAULT_SETTINGS = {'port': DEFAULT_PORT, 'birth': None, 'partner': None}  # birth — введённые данные рождения (см. /api/chart), partner — второй человек для «Совместимости»


def load_settings():
    try:
        saved = json.loads(SETTINGS.read_text(encoding='utf-8'))
    except (OSError, ValueError):
        saved = {}
    if not isinstance(saved, dict):
        saved = {}
    return {**DEFAULT_SETTINGS, **{k: v for k, v in saved.items() if k in DEFAULT_SETTINGS}}


SETTINGS_LOCK = threading.Lock()


def save_setting(key, value):
    """Меняет один ключ в settings.json, остальное (в том числе чужие ключи) не трогает."""
    with SETTINGS_LOCK:
        try:
            raw = json.loads(SETTINGS.read_text(encoding='utf-8'))
        except (OSError, ValueError):
            raw = {}
        if not isinstance(raw, dict):
            raw = {}
        raw[key] = value
        tmp = SETTINGS.with_suffix('.json.tmp')
        tmp.write_text(json.dumps(raw, ensure_ascii=False, indent=2), encoding='utf-8')
        os.replace(tmp, SETTINGS)


def settings_port():
    """STAR_PASSPORT_PORT (для тестов) или «port» из settings.json."""
    try:
        port = int(os.environ.get('STAR_PASSPORT_PORT') or load_settings()['port'])
    except (TypeError, ValueError):
        return DEFAULT_PORT
    return port if 1024 <= port <= 65535 else DEFAULT_PORT


def read_version():
    """Номер версии — в файле VERSION (= тег релиза на GitHub без «v»; updater.py сверяет их)."""
    try:
        return (BASE / 'VERSION').read_text(encoding='utf-8').strip() or '0'
    except OSError:
        return '0'


def probe_port(port, timeout=15):
    """None — порт свободен, 'ours' — на нём уже наша программа, 'other' — чужая."""
    with socket.socket() as s:
        s.settimeout(3)
        if s.connect_ex((HOST, port)) != 0:
            return None
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))  # системный прокси тут ни к чему
    try:
        with opener.open(f'http://{HOST}:{port}/api/status', timeout=timeout) as r:
            return 'ours' if json.loads(r.read()).get('app') == APP_ID else 'other'
    except Exception:  # noqa: BLE001
        return 'other'


def can_bind(port):
    try:
        with socket.socket() as s:
            s.bind((HOST, port))
        return True
    except OSError:
        return False


def pick_port(preferred):
    """Нужный порт, а если его занимает другая программа, — ближайший свободный выше (до 30 попыток).
    Порт, на котором уже работает наша копия, годится: main() просто покажет её страницу.
    Настройка «port» в settings.json не меняется — когда нужный порт освободится, программа вернётся на него."""
    # Проверка «порт свободен» через bind мгновенна, а connect на закрытый порт в Windows ждёт ~2 с — поэтому
    # подключаемся только к занятым портам. Копия, которая раньше сдвинулась на другой порт, записала его в port.txt.
    last = None
    try:
        last = int((BASE / 'cache' / 'port.txt').read_text(encoding='utf-8').strip())
    except (OSError, ValueError):
        pass
    if last and last != preferred and preferred < last < preferred + 30 and not can_bind(last):
        if probe_port(last, 3) == 'ours':  # наша копия уже работает на сдвинутом порту — вторую не запускаем
            return last
    for port in range(preferred, min(preferred + 30, 65536)):
        if can_bind(port):
            return port
        if probe_port(port, 3) == 'ours':
            return port
    return preferred


WANTED_PORT = settings_port()
PORT = pick_port(WANTED_PORT)
VERSION = read_version()
URL = f'http://{HOST}:{PORT}'

# ---- одна копия программы ----
ERROR_ALREADY_EXISTS = 183
MUTEX = None  # мьютекс Windows «копия на этом порту работает или запускается» — держим, пока живы
kernel32 = None


def take_mutex():
    """True — других копий на этом порту нет (мьютекс наш)."""
    global MUTEX, kernel32
    if os.name != 'nt':
        return True
    import ctypes
    kernel32 = ctypes.WinDLL('kernel32', use_last_error=True)
    kernel32.CreateMutexW.restype = ctypes.c_void_p
    kernel32.WaitForSingleObject.argtypes = (ctypes.c_void_p, ctypes.c_uint32)
    MUTEX = kernel32.CreateMutexW(None, True, f'Local\\{APP_ID}-app-{PORT}')
    return not MUTEX or ctypes.get_last_error() != ERROR_ALREADY_EXISTS


def wait_first_copy():
    """Другая копия ещё запускается (ярлык нажали дважды). Ждём, пока она займёт порт (тогда main() просто
    покажет её страницу) или завершится (тогда запускаемся сами). True — мьютекс наш."""
    deadline = time.monotonic() + 120
    while time.monotonic() < deadline:
        if kernel32.WaitForSingleObject(MUTEX, 500) in (0, 0x80):  # WAIT_OBJECT_0, WAIT_ABANDONED
            return True
        with socket.socket() as s:
            if s.connect_ex((HOST, PORT)) == 0:
                return False
    return False


def open_log():
    """Окна нет — всё, что программа пишет (и ошибки), сохраняем в файл. Только копия с мьютексом."""
    if TRAY:
        sys.stdout = sys.stderr = open(LOG, 'w', encoding='utf-8', buffering=1)


from flask import Flask, Response, jsonify, request, send_from_directory  # noqa: E402

import ai  # noqa: E402
import astro  # noqa: E402
import explain  # noqa: E402
import forecast  # noqa: E402
import numerology  # noqa: E402
import places  # noqa: E402
import reading  # noqa: E402
import synastry  # noqa: E402
import today  # noqa: E402
import updater  # noqa: E402

UPDATE_API = (os.environ.get('STAR_PASSPORT_UPDATE_API')  # для проверки обновления без настоящего релиза
              or f'https://api.github.com/repos/{updater.REPO}/releases/latest')
UPDATE_DIR = BASE / 'update'  # скачанная новая версия и старые файлы на время замены
CACHE = BASE / 'cache'  # служебное программы; при обновлении не трогается (KEEP в updater.py)
UPDATE_CACHE = CACHE / 'app-update.json'  # когда проверяли и что нашли
UPDATE_EVERY = 3 * 24 * 3600
DEV_COPY = (BASE / '.git').exists()  # папка разработки обновляется через git, а не архивом

app = Flask(__name__, static_folder=str(WEB), static_url_path='/static')
app.config['SEND_FILE_MAX_AGE_DEFAULT'] = 0  # после обновления программы браузер сверяет скрипты и шрифты заново (304, если не менялись)

# ---- защита: страница и API — только для своей вкладки ----
LOCAL_HOSTS = {f'127.0.0.1:{PORT}', f'localhost:{PORT}'}
LOCAL_ORIGINS = {f'http://{h}' for h in LOCAL_HOSTS}


@app.before_request
def only_own_page():
    """Сервер слушает только 127.0.0.1, но браузер пускает к нему любую открытую страницу.
    - чужой Host — это DNS rebinding (домен злоумышленника, указывающий на 127.0.0.1): отказ;
    - к /api/* — только со своей страницы: Origin и Sec-Fetch-Site у запросов с чужих сайтов другие;
    - POST — только JSON: такой запрос с чужого сайта браузер не отправит без разрешения (CORS).
    Запросы без Origin/Sec-Fetch-* (curl, проверка «уже запущено») пропускаем."""
    if request.host.lower() not in LOCAL_HOSTS:
        return Response('Forbidden', 403, mimetype='text/plain')
    if not request.path.startswith('/api/'):
        return None
    origin = request.headers.get('Origin')
    if (origin and origin not in LOCAL_ORIGINS) or request.headers.get('Sec-Fetch-Site') in ('cross-site', 'same-site'):
        return jsonify(error='Запрос с чужой страницы.'), 403
    if request.method == 'POST' and not request.is_json:
        return jsonify(error='Нужен JSON.'), 415
    return None


@app.after_request
def safety_headers(resp):
    resp.headers['X-Content-Type-Options'] = 'nosniff'
    resp.headers['X-Frame-Options'] = 'SAMEORIGIN'  # чужой сайт не встроит страницу в рамку
    resp.headers['Content-Security-Policy'] = "frame-ancestors 'self'"
    resp.headers['Referrer-Policy'] = 'no-referrer'
    if request.path.startswith('/api/'):
        resp.headers['Cross-Origin-Resource-Policy'] = 'same-origin'
        resp.headers['Cache-Control'] = 'no-store'
    return resp


def json_body():
    data = request.get_json(silent=True)
    return data if isinstance(data, dict) else {}


# ---- страницы ----
def page(name):
    resp = send_from_directory(WEB, name)
    resp.headers['Cache-Control'] = 'no-cache'  # после обновления программы — сразу новая страница
    return resp


@app.get('/')
def index():
    return page('index.html')


@app.get('/help')
def help_page():
    return page('help.html')


@app.get('/report')
def report_page():
    return page('report.html')


@app.get('/favicon.ico')
def favicon():
    return send_from_directory(WEB, 'icon.ico')


@app.get('/api/status')
def api_status():
    return jsonify(app=APP_ID, version=VERSION)


# ---- данные рождения и расчёт карты ----
def saved_birth():
    """Что вводили в прошлый раз (settings.json). Проверяем заново — файл могли править руками."""
    birth = load_settings().get('birth')
    try:
        return astro.parse_input(birth) if birth else None
    except astro.ChartError:
        return None


def saved_partner():
    partner = load_settings().get('partner')
    try:
        return astro.parse_input(partner) if partner else None
    except astro.ChartError:
        return None


@app.get('/api/profile')
def api_profile():
    return jsonify(birth=saved_birth(), partner=saved_partner())


@app.get('/api/geocode')
def api_geocode():
    """Поиск города: на сервис Open-Meteo уходит только введённое название."""
    try:
        found = places.search(request.args.get('q', ''), f'{APP_ID}/{VERSION}')
    except Exception as e:  # noqa: BLE001
        return jsonify(error=f'Не удалось связаться с сервисом поиска городов: {e}'), 502
    return jsonify(places=found)


@app.post('/api/chart')
def api_chart():
    """Считает карту по введённым данным и запоминает их в settings.json."""
    try:
        birth = astro.parse_input(json_body())
        chart = astro.calc_chart(birth)
    except astro.ChartError as e:
        return jsonify(error=str(e)), 400
    except Exception as e:  # noqa: BLE001
        print('Ошибка расчёта карты:', repr(e))
        return jsonify(error='Не удалось рассчитать карту: ' + str(e)), 500
    try:
        save_setting('birth', birth)
    except OSError as e:
        chart['notes'].append(f'Данные не удалось сохранить в settings.json: {e}')
    return jsonify(birth=birth, chart=chart)


@app.post('/api/numbers')
def api_numbers():
    """Нумерология, квадрат Пифагора и матрица судьбы по имени и дате (то, что введено на вкладке «Карта»)."""
    try:
        return jsonify(numerology.calc_all(json_body()))
    except numerology.NumError as e:
        return jsonify(error=str(e)), 400
    except Exception as e:  # noqa: BLE001
        print('Ошибка расчёта чисел:', repr(e))
        return jsonify(error='Не удалось рассчитать числа: ' + str(e)), 500


@app.post('/api/today')
def api_today():
    """Луна, транзиты, биоритмы, Ба-Цзы и короткий прогноз по данным рождения (то, что введено на вкладке «Карта»).
    Необязательное поле `on` ('ГГГГ-ММ-ДД') — другой день вместо сегодняшнего (для проверок). Ничего не сохраняет."""
    body = json_body()
    try:
        return jsonify(today.calc_today(body, body.get('on')))
    except today.TodayError as e:
        return jsonify(error=str(e)), 400
    except Exception as e:  # noqa: BLE001
        print('Ошибка расчёта «Сегодня»:', repr(e))
        return jsonify(error='Не удалось рассчитать прогноз: ' + str(e)), 500


@app.post('/api/forecast')
def api_forecast():
    """Вкладка «Прогноз»: карта на день и подробный прогноз по данным рождения. `on` ('ГГГГ-ММ-ДД') — выбранный день
    (по умолчанию сегодня). Ничего не сохраняет."""
    body = json_body()
    try:
        return jsonify(forecast.calc_forecast(body, body.get('on')))
    except today.TodayError as e:
        return jsonify(error=str(e)), 400
    except Exception as e:  # noqa: BLE001
        print('Ошибка расчёта прогноза:', repr(e))
        return jsonify(error='Не удалось рассчитать прогноз: ' + str(e)), 500


def day_param():
    """`?on=ГГГГ-ММ-ДД` — выбранный на странице день (пусто — сегодня)."""
    on = (request.args.get('on') or '').strip()[:10]
    return on or None


@app.post('/api/synastry')
def api_synastry():
    """Совместимость: {a: данные рождения вас, b: данные второго человека}. Второго запоминаем в settings.json (partner)."""
    body = json_body()
    try:
        result = synastry.calc_synastry(body.get('a'), body.get('b'))
    except (synastry.SynError, astro.ChartError) as e:
        return jsonify(error=str(e)), 400
    except Exception as e:  # noqa: BLE001
        print('Ошибка расчёта совместимости:', repr(e))
        return jsonify(error='Не удалось рассчитать совместимость: ' + str(e)), 500
    try:
        save_setting('partner', astro.parse_input(body.get('b')))
    except (OSError, astro.ChartError):
        result['notes'].append('Данные второго человека не удалось сохранить в settings.json.')
    return jsonify(result)


@app.post('/api/analysis')
def api_analysis():
    """Разбор по данным рождения. `net: false` — без интернета (сразу готовые тексты);
    `refresh: true` — спросить заново. В интернет уходят только знаки, дома, градусы и числа (список — в ответе, `facts`)."""
    body = json_body()
    try:
        return jsonify(ai.calc_analysis(body, net=body.get('net') is not False, refresh=bool(body.get('refresh')), on=body.get('on')))
    except ai.AiError as e:
        return jsonify(error=str(e)), 400
    except Exception as e:  # noqa: BLE001
        print('Ошибка разбора:', repr(e))
        return jsonify(error='Не удалось составить разбор: ' + str(e)), 500


@app.get('/api/report')
def api_report():
    """Всё для страницы «Полный разбор» по данным из settings.json (то же, что на вкладках): карта, числа, «Сегодня»,
    совместимость (если сохранён второй человек) и готовые тексты разбора. Ничего не сохраняет и в интернет не ходит;
    дополнение разбора страница просит отдельно (`/api/analysis`)."""
    birth = saved_birth()
    if not birth:
        return jsonify(birth=None)
    on = day_param()
    try:
        out = {'birth': birth, 'chart': astro.calc_chart(birth),
               'numbers': numerology.calc_all({'name': birth['name'], 'date': birth['date']}),
               'today': today.calc_today(birth, on), 'forecast': forecast.calc_forecast(birth, on), 'on': on,
               'partner': None, 'synastry': None, 'notes': [],
               'analysis': ai.calc_analysis(birth, net=False, on=on)}
    except Exception as e:  # noqa: BLE001
        print('Ошибка полного разбора:', repr(e))
        return jsonify(error='Не удалось собрать разбор: ' + str(e)), 500
    partner = saved_partner()
    if partner:
        out['partner'] = partner
        try:
            out['synastry'] = synastry.calc_synastry(birth, partner)
        except Exception as e:  # noqa: BLE001
            out['notes'].append('Совместимость не посчитана: ' + str(e))
    try:  # связный текст «простыми словами» — главный раздел страницы
        out['reading'] = reading.build_reading(out['chart'], out['numbers'], out['today'], birth, out['synastry'])
    except Exception as e:  # noqa: BLE001
        print('Ошибка текста разбора:', repr(e))
        out['reading'] = None
        out['notes'].append('Текст разбора не составлен: ' + str(e))
    try:  # карточки-объяснения для схем (по нажатию на элемент)
        out['explain'] = explain.build_explain(out['chart'], out['numbers'], out['today'], birth, out['synastry'], out['forecast'])
    except Exception as e:  # noqa: BLE001
        print('Ошибка карточек схем:', repr(e))
        out['explain'] = {}
    return jsonify(out)


@app.get('/api/explain')
def api_explain():
    """Карточки-объяснения для схем по данным из settings.json: {ключ: {t, s, p, tone}} (ключи — в explain.py).
    Второго человека добавляем, если он сохранён. Ничего не пишет и в интернет не ходит."""
    birth = saved_birth()
    if not birth:
        return jsonify(cards={})
    try:
        chart = astro.calc_chart(birth)
        nums = numerology.calc_all({'name': birth['name'], 'date': birth['date']})
        on = day_param()
        td = today.calc_today(birth, on)
        fc = forecast.calc_forecast(birth, on)
        partner = saved_partner()
        syn = None
        if partner:
            try:
                syn = synastry.calc_synastry(birth, partner)
            except Exception as e:  # noqa: BLE001
                print('Совместимость для карточек не посчитана:', repr(e))
        return jsonify(cards=explain.build_explain(chart, nums, td, birth, syn, fc))
    except Exception as e:  # noqa: BLE001
        print('Ошибка карточек схем:', repr(e))
        return jsonify(error='Не удалось составить объяснения: ' + str(e)), 500


@app.post('/api/forget')
def api_forget():
    """Кнопка «Забыть данные»: стираем сохранённые данные рождения (`what: 'partner'` — только второго человека)."""
    try:
        if json_body().get('what') != 'partner':
            save_setting('birth', None)
        save_setting('partner', None)
    except OSError as e:
        return jsonify(error=f'Не удалось записать settings.json: {e}'), 500
    return jsonify(ok=True)


# ---- связь с открытыми вкладками (SSE): «ты здесь?», «вышло обновление» ----
pages = set()
pages_lock = threading.Lock()
page_answered = threading.Event()
tray_icon = None


@app.get('/api/events')
def api_events():
    q = queue.Queue()
    with pages_lock:
        pages.add(q)

    def stream():
        try:
            yield 'retry: 2000\n\n'
            while True:
                try:
                    yield f'data: {q.get(timeout=15)}\n\n'
                except queue.Empty:
                    yield ': ping\n\n'  # так и узнаём, что вкладку закрыли: запись не пройдёт
        finally:
            with pages_lock:
                pages.discard(q)

    return Response(stream(), mimetype='text/event-stream', headers={'Cache-Control': 'no-store'})


@app.post('/api/here')
def api_here():
    page_answered.set()
    return jsonify(ok=True)


def tell_pages(message):
    with pages_lock:
        for q in pages:
            q.put(message)
        return bool(pages)


def notify(text):
    """Всплывающее сообщение у значка возле часов (без значка — в консоль)."""
    print(text)
    if tray_icon is not None:
        try:
            tray_icon.notify(text, APP_NAME)
        except Exception:  # noqa: BLE001
            pass


def show_page():
    """Открывает страницу, только если её нет ни в одной вкладке. Если есть — вкладка мигает заголовком,
    а у часов всплывает подсказка. True — открыли новую вкладку."""
    page_answered.clear()
    if tell_pages('ping') and page_answered.wait(2):
        tell_pages('here')
        notify('Программа уже открыта — во вкладке браузера «Звёздный паспорт».')
        return False
    webbrowser.open(URL)
    return True


@app.post('/api/show')
def api_show():
    """Программу запустили ещё раз (второй процесс) — показываем страницу."""
    return jsonify(opened=show_page())


# ---- обновление самой программы (подробности — в updater.py) ----
# state: idle → downloading → restarting (программа закрывается) или error
app_update = {'state': 'idle', 'error': '', 'done': 0, 'total': 0, 'latest': None, 'result': None, 'checked': 0}


def github_open(url):
    """Запрос к GitHub. Системный прокси Windows urllib берёт сам."""
    headers = {'User-Agent': f'{APP_ID}/{VERSION}'}
    if '//api.github.com/' in url:
        headers['Accept'] = 'application/vnd.github+json'
    return urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=30)


def read_update_cache():
    try:
        return json.loads(UPDATE_CACHE.read_text(encoding='utf-8'))
    except (OSError, ValueError):
        return {}


def check_app_update(notify_new=False):
    """Спрашивает GitHub о новой версии. Нашлась — помним и в файле: плашка видна и после перезапуска."""
    info = updater.check(VERSION, github_open, UPDATE_API)
    app_update.update(latest=info, checked=time.time())
    cache = read_update_cache()
    cache.update(checked=app_update['checked'], latest=info)
    if info and notify_new and cache.get('notified') != info['version']:
        cache['notified'] = info['version']
        notify(f'Вышла версия {info["version"]}. Обновить можно на странице программы — одной кнопкой.')
    try:
        CACHE.mkdir(exist_ok=True)
        UPDATE_CACHE.write_text(json.dumps(cache, ensure_ascii=False), encoding='utf-8')
    except OSError:
        pass
    tell_pages('update')
    if tray_icon is not None:
        tray_icon.update_menu()  # пункт «Обновить до …»
    return info


def check_app_update_regularly():
    """Раз в три дня. Программа может работать неделями, поэтому проверяем по кругу, а не только при запуске."""
    while True:
        if time.time() - read_update_cache().get('checked', 0) >= UPDATE_EVERY:
            try:
                check_app_update(notify_new=True)
            except Exception as e:  # noqa: BLE001 — нет интернета или релиза ещё нет: попробуем через 6 часов
                print('Не удалось проверить обновление программы:', e)
        time.sleep(6 * 3600)


def load_app_update():
    """При запуске: что нашли в прошлый раз и чем кончилось обновление (итог пишет updater.py)."""
    cache = read_update_cache()
    app_update['checked'] = cache.get('checked', 0)
    latest = cache.get('latest')
    if latest and (updater.parse_version(latest.get('version')) or ()) > (updater.parse_version(VERSION) or ()):
        app_update['latest'] = latest
    result = UPDATE_DIR / 'result.json'
    try:
        app_update['result'] = json.loads(result.read_text(encoding='utf-8'))
        result.unlink()
    except (OSError, ValueError):
        pass


def install_app_update():
    """Качает и проверяет новую версию, запускает updater.py и закрывает программу: файлы он заменит сам."""
    info = app_update['latest']
    try:
        root = updater.download(info, github_open, UPDATE_DIR,
                                lambda done, total: app_update.update(done=done, total=total))
        script = UPDATE_DIR / 'updater.py'  # копия: свой файл updater.py тоже заменится
        shutil.copy2(BASE / 'updater.py', script)
        subprocess.Popen([sys.executable, str(script), '--base', str(BASE), '--work', str(UPDATE_DIR),
                          '--new', str(root), '--version', info['version'], '--old-version', VERSION,
                          '--pid', str(os.getpid()), '--port', str(PORT)],
                         cwd=UPDATE_DIR, creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
    except ValueError as e:
        app_update.update(state='error', error=str(e))
        return
    except Exception as e:  # noqa: BLE001
        app_update.update(state='error', error=f'не удалось скачать обновление: {e}')
        return
    app_update['state'] = 'restarting'
    print(f'Обновление до {info["version"]}: программа перезапускается')
    time.sleep(1.5)  # страница успевает узнать, что программа перезапускается
    if tray_icon is not None:
        tray_icon.stop()  # иначе значок останется у часов до наведения мыши
    os._exit(0)


def app_update_state():
    return {**app_update, 'version': VERSION, 'dev': DEV_COPY}


@app.get('/api/app-update')
def api_app_update():
    return jsonify(app_update_state())


@app.post('/api/app-update/check')
def api_app_update_check():
    try:
        check_app_update()
    except urllib.error.HTTPError as e:
        if e.code == 404:  # репозитория или релиза ещё нет
            return jsonify(error='На GitHub пока нет опубликованных версий.'), 502
        return jsonify(error=f'GitHub ответил ошибкой {e.code}.'), 502
    except Exception as e:  # noqa: BLE001
        return jsonify(error=f'Не удалось связаться с GitHub: {e}'), 502
    return jsonify(app_update_state())


@app.post('/api/app-update')
def api_app_update_install():
    if DEV_COPY:
        return jsonify(error='Это папка разработки (git) — обновляйте её через git pull.'), 409
    if not app_update['latest']:
        return jsonify(error='Новой версии нет.'), 400
    if app_update['state'] in ('downloading', 'restarting'):
        return jsonify(app_update_state())
    app_update.update(state='downloading', error='', done=0, total=app_update['latest'].get('size') or 0)
    threading.Thread(target=install_app_update, daemon=True).start()
    return jsonify(app_update_state())


# ---- запуск ----
def port_owner():
    return probe_port(PORT)


READY = CACHE / 'ready.txt'


def signal_ready(text):
    """Запуск закончен (порт — страница открыта или ошибка): по этому файлу заставка из launch.vbs закрывается."""
    try:
        CACHE.mkdir(exist_ok=True)
        if text.isdigit():
            (CACHE / 'port.txt').write_text(text, encoding='utf-8')  # pick_port ищет нашу копию на этом порту
        READY.write_text(text, encoding='utf-8')
    except OSError:
        pass


def fail(message):
    """Без окна print никто не увидит — показываем окно с ошибкой."""
    print(message)
    if TRAY and os.name == 'nt':
        import ctypes
        ctypes.windll.user32.MessageBoxW(None, message, APP_NAME, 0x10)


def open_page_later():
    """Ждём пару секунд: вкладка, оставшаяся с прошлого раза, сама переподключится — тогда новую не открываем."""
    deadline = time.time() + 2.5
    while time.time() < deadline and not pages:
        time.sleep(0.1)
    show_page()
    signal_ready(str(PORT))


def run_tray():
    global tray_icon
    import pystray
    from PIL import Image

    def open_page():  # в своём потоке: ответа страниц ждём до 2 с, а меню у часов не должно зависать
        threading.Thread(target=show_page, daemon=True).start()

    def update_label(item):
        return f'Обновить до версии {app_update["latest"]["version"]}' if app_update['latest'] else ''

    menu = pystray.Menu(
        pystray.MenuItem('Открыть', open_page, default=True),  # и по щелчку на значке
        pystray.MenuItem(update_label, open_page, visible=lambda item: bool(app_update['latest']) and not DEV_COPY),
        pystray.Menu.SEPARATOR,
        pystray.MenuItem('Выход', lambda icon: icon.stop()),
    )

    def setup(icon):
        icon.visible = True
        if PORT != WANTED_PORT:
            notify(f'Порт {WANTED_PORT} занят другой программой — «{APP_NAME}» работает на порту {PORT}.')
        result = app_update['result']
        if result:
            notify(f'Программа обновлена до версии {result["to"]}.' if result.get('ok')
                   else f'Обновление не установилось: {result.get("error")}')

    tray_icon = pystray.Icon(APP_ID, Image.open(ICON), APP_NAME, menu)
    tray_icon.run(setup)


def main():
    owner = port_owner()
    if owner == 'ours':  # уже запущено — открываем страницу, только если её нет ни в одной вкладке
        if not NO_BROWSER:
            req = urllib.request.Request(f'{URL}/api/show', b'{}', {'Content-Type': 'application/json'})
            try:
                urllib.request.build_opener(urllib.request.ProxyHandler({})).open(req, timeout=10).close()
            except OSError:
                webbrowser.open(URL)
        signal_ready(str(PORT))
        return
    if owner == 'other':  # pick_port не нашёл свободного порта среди 30 подряд
        signal_ready('fail')
        fail(f'Все порты с {WANTED_PORT} по {WANTED_PORT + 29} заняты другими программами, поэтому «{APP_NAME}» '
             f'не запустился. Поменяйте «port» в settings.json на другой и запустите снова.')
        return
    load_app_update()
    shutil.rmtree(UPDATE_DIR / 'new', ignore_errors=True)  # недокачанное обновление с прошлого раза
    if TRAY:
        logging.getLogger('werkzeug').setLevel(logging.ERROR)  # иначе каждый запрос страницы пишется в журнал
    # порт занимаем до открытия браузера; app.run при ошибке завершает только свой поток (без окна — молча)
    from werkzeug.serving import make_server
    try:
        server = make_server(HOST, PORT, app, threaded=True)
    except (OSError, SystemExit):
        signal_ready('fail')
        fail(f'Порт {PORT} занят — программа не запустилась.')
        return
    if PORT != WANTED_PORT:
        print(f'Порт {WANTED_PORT} занят другой программой — работаю на порту {PORT}.')
    if NO_BROWSER:
        signal_ready(str(PORT))
    else:
        threading.Thread(target=open_page_later, daemon=True).start()
    if not DEV_COPY:
        threading.Thread(target=check_app_update_regularly, daemon=True).start()
    print(f'{APP_NAME} {VERSION} запущен: {URL}')
    if not TRAY:
        print('Закрыть — Ctrl+C.')
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
        return
    # Без окна: сервер в фоне, а программа живёт значком у часов, пока не нажмут «Выход»
    threading.Thread(target=server.serve_forever, daemon=True).start()
    run_tray()


if __name__ == '__main__':
    first = take_mutex()
    if not first:
        first = wait_first_copy()
    if first:
        open_log()
    main()
