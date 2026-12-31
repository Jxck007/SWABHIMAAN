"""Exercise real Android review package screens through UIAutomator and ADB.
Only synthetic fixture addresses and local payment adapter. No network.
"""
import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ET
from pathlib import Path

OUT = Path(sys.argv[1])
ADB = ['adb', '-s', 'emulator-5554']
APP = 'dev.jxcks.swabhimaan.review'


def adb(*args):
    return subprocess.check_output([*ADB, *args])


def dump():
    adb('shell', 'uiautomator', 'dump', '/sdcard/client-smoke.xml')
    return ET.fromstring(adb('shell', 'cat', '/sdcard/client-smoke.xml'))


def screen(name):
    root = dump()
    ET.ElementTree(root).write(OUT / f'{name}.xml', encoding='utf-8')
    (OUT / f'{name}.png').write_bytes(adb('exec-out', 'screencap', '-p'))


def bounds(node):
    a = list(map(int, re.findall(r'\d+', node.attrib.get('bounds', ''))))
    return a if len(a) == 4 and a[2] > a[0] and a[3] > a[1] else None


def locate(*keys, scroll=False, attempts=12):
    for i in range(attempts):
        root = dump()
        for key in keys:
            for node in root.iter('node'):
                rid = node.get('resource-id', '')
                if bounds(node) and (rid == key or rid.endswith('/' + key) or
                                     node.get('text') == key or node.get('content-desc') == key):
                    return node
        if scroll and i % 2:
            w, h = bounds(root.find('node'))[2:]
            adb('shell', 'input', 'swipe', str(w // 2), str(h * 3 // 4),
                str(w // 2), str(h // 3), '400')
        time.sleep(1)
    raise RuntimeError('Native control not found: ' + repr(keys))


def tap(*keys, scroll=False):
    node = locate(*keys, scroll=scroll)
    if node.get('enabled') != 'true':
        raise RuntimeError('Native control is disabled: ' + repr(keys))
    x1, y1, x2, y2 = bounds(node)
    adb('shell', 'input', 'tap', str((x1 + x2) // 2), str((y1 + y2) // 2))
    time.sleep(.5)


def value(key, text):
    tap(key, scroll=True)
    adb('shell', 'input', 'text', text.replace(' ', '%s'))
    adb('shell', 'input', 'keyevent', '4')
    time.sleep(.3)


def reset_buyer():
    adb('shell', 'am', 'force-stop', APP)
    adb('shell', 'pm', 'clear', APP)
    adb('shell', 'am', 'start', '-W', '-a', 'android.intent.action.VIEW',
        '-d', 'swabhimaan-review://review-smoke?role=buyer', APP)
    locate('market-profile', 'Profile')


if sys.argv[2] == 'buyer':
    # Real synthetic review wallet flow, not a direct injection of ledger state.
    tap('market-profile', 'Profile')
    tap('profile-wallet', 'Wallet', scroll=True)
    tap('billing-entry', 'View recharge options', scroll=True)
    locate('wallet-recharge', 'Contact credits')
    screen('native-wallet-recharge')
    tap('billing-preset-2500', '₹25, 25 coins', scroll=True)
    tap('billing-continue', 'Continue')
    locate('billing-review-disclosure', 'Demo payment · no money charged')
    screen('native-wallet-review')
    tap('billing-pay', 'Confirm payment', scroll=True)
    locate('billing-done', 'Done', scroll=True)
    screen('native-wallet-outcome')
    tap('billing-done', 'Done')
    locate('wallet-balance', '25 coins', scroll=True)
    screen('native-wallet-balance')

    # Return to a separate fresh synthetic account for the map path.
    reset_buyer()
    tap('market-profile', 'Profile')
    tap('profile-verification-status', 'Business verification', scroll=True)
    tap('profile-business-verification-action', 'Verify business', scroll=True)
    value('business-full-name', 'Review Person')
    value('business-market-name', 'Fictional Orchard')
    tap('business-map-expand', 'Choose on map', scroll=True)
    locate('business-map-offline-scope', 'Offline · Major cities only. No GPS or street lookup.')
    tap('business-map-zoom-in', 'Zoom in')
    screen('native-map-zoomed')
    tap('business-map-pan', 'Map')
    locate('business-location-preview-address', 'Selected pin')
    screen('native-map-center-selected')
    tap('business-location-search', 'Search a major city')
    adb('shell', 'input', 'text', 'Chennai')
    tap('business-location-search-submit', 'Search')
    tap('business-location-result', 'Chennai Tamil Nadu', 'Chennai', scroll=True)
    locate('business-location-preview-address', 'Chennai')
    screen('native-map-pin')
    tap('Continue with this location', scroll=True)
    # Known city/state prefill, no invented street/zip; complete manually.
    city = locate('business-location-city', 'City or town')
    assert city.get('text') == 'Chennai', city.attrib
    state = locate('business-location-state', 'State', scroll=True)
    assert state.get('text') == 'Tamil Nadu', state.attrib
    value('business-location-address', 'Fictional Market Road')
    value('business-location-postcode', '600001')
    screen('native-map-completed-fields')
    tap('Save address', scroll=True)
    locate('business-location-summary', 'Edit: Fictional Market Road, Chennai, Tamil Nadu, 600001', scroll=True)
    screen('native-map-address-saved')
    print('Native buyer wallet payment fixture and map selection/address save confirmed.')
elif sys.argv[2] == 'grower':
    tap('Stock', 'Inventory')
    locate('Your lots', scroll=True)
    locate('Fresh Shimla Apples', scroll=True)
    screen('native-grower-stock')
    print('Native grower inventory route and first seeded produce confirmed; inspect the screenshot for image pixels.')
else:
    raise RuntimeError('Unexpected role')
