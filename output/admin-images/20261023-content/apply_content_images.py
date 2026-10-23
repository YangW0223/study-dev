#!/usr/bin/env python3
"""Replace only the requested local content cover images, with guarded restore."""
import argparse
import collections
import importlib.util
import json
from pathlib import Path
import urllib.request

ROOT = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('local_image_helpers', ROOT.parent / '20261023' / 'apply_images.py')
helpers = importlib.util.module_from_spec(spec)
spec.loader.exec_module(helpers)
PLAN = json.loads((ROOT / 'plan.json').read_text())
MAPPING = {int(key): value for key, value in PLAN['mapping'].items()}
TYPES = {'consultation', 'new', 'teacher', 'student_style', 'review'}


def save(name, value):
    (ROOT / name).write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n')


def snapshot():
    rows = helpers.mysql("SELECT JSON_OBJECT('id',content_id,'type',content_type,'title',title,"
                         "'cover_image',cover_image,'subject',subject,'content',content,'publish_status',publish_status,"
                         "'publish_time',publish_time,'create_by',create_by,'create_time',create_time,"
                         "'update_by',update_by,'update_time',update_time) FROM content_info ORDER BY content_id;")
    ends = helpers.mysql("SELECT JSON_OBJECT('content_id',content_id,'display_end',display_end) "
                         "FROM content_display_end ORDER BY content_id,display_end;")
    return {'contents': [json.loads(line) for line in rows.splitlines()],
            'displayEnds': [json.loads(line) for line in ends.splitlines()]}


def get_public(path, allow_hidden=False):
    with urllib.request.urlopen(helpers.API + path, timeout=30) as response:
        result = json.load(response)
    if (allow_hidden and result.get('code') == 1 and result.get('data') is None
            and result.get('msg') == '内容不存在或未发布'):
        return None
    if result.get('code') != 0:
        raise RuntimeError('Public content API rejected request')
    return result.get('data')


def verify(before, changes, token):
    expected = json.loads(json.dumps(before))
    urls = {change['id']: change['after']['cover_image'] for change in changes}
    for row in expected['contents']:
        if row['id'] in urls:
            row['cover_image'] = urls[row['id']]
    if snapshot() != expected:
        raise RuntimeError('Content changed beyond intended cover-image fields')
    admin_checks = []
    for ident, url in urls.items():
        data = helpers.api_json('/content/' + str(ident), token)['data']
        assert data['coverImage'] == url
        admin_checks.append({'contentId': ident, 'result': 'ok'})
    wx_visible = {int(row['content_id']) for row in before['displayEnds'] if row['display_end'] == 'wx'}
    public_checks = []
    admin_list_checks = []
    for kind in sorted(TYPES):
        rows = [r for r in expected['contents'] if r['type'] == kind and r['id'] in urls]
        expected_public = {r['id']: r['cover_image'] for r in rows
                           if r['publish_status'] == 'publish' and r['id'] in wx_visible}
        data = get_public('/content/wx/page?current=1&size=100&contentType=' + kind)
        seen = {int(r['contentId']): r['coverImage'] for r in data['list']}
        assert seen == expected_public, 'Unexpected public images or publication visibility'
        public_checks.append({'type': kind, 'visibleCount': len(seen), 'result': 'ok'})
        data = helpers.api_json('/content/page?current=1&size=100&contentType=' + kind, token)['data']
        seen = {int(r['contentId']): r['coverImage'] for r in data['list']}
        assert seen == {r['id']: r['cover_image'] for r in rows}
        admin_list_checks.append({'type': kind, 'count': len(seen), 'result': 'ok'})
    hidden = []
    for row in expected['contents']:
        if row['id'] in urls and (row['publish_status'] != 'publish' or row['id'] not in wx_visible):
            assert get_public('/content/wx/' + str(row['id']), allow_hidden=True) is None
            hidden.append(row['id'])
    result = {'database': 'exact full-content match except intended cover_image values',
              'adminDetails': admin_checks, 'adminLists': admin_list_checks, 'wxLists': public_checks,
              'hiddenContentIdsStillHidden': hidden,
              'uploadedImages': 'HTTP 200, image content type and SHA-256 verified on upload',
              'browserPageRegression': 'not performed'}
    save('verification.json', result)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('mode', choices=['prepare', 'apply', 'verify', 'restore'])
    args = parser.parse_args()
    if args.mode == 'prepare':
        if (ROOT / 'before.json').exists():
            raise RuntimeError('Refusing to overwrite existing backup')
        state = snapshot()
        assert {r['id'] for r in state['contents'] if r['type'] in TYPES} == set(MAPPING)
        save('before.json', state)
        print(json.dumps({'selected': len(MAPPING), 'byType': dict(collections.Counter(
            r['type'] for r in state['contents'] if r['id'] in MAPPING))}, ensure_ascii=False))
        return
    before = json.loads((ROOT / 'before.json').read_text())
    if args.mode == 'restore':
        print(helpers.mysql((ROOT / 'restore.sql').read_text()))
        return
    token = helpers.admin_token()
    if args.mode == 'verify':
        result = verify(before, json.loads((ROOT / 'changes.json').read_text()), token)
        print(json.dumps({'verified': len(result['adminDetails']), 'wxLists': result['wxLists']}, ensure_ascii=False))
        return
    if snapshot() != before:
        raise RuntimeError('Content changed since backup; inspect before proceeding')
    assets = json.loads((ROOT / 'uploaded.json').read_text()) if (ROOT / 'uploaded.json').exists() else {}
    for key in dict.fromkeys(MAPPING.values()):
        if key not in assets:
            assets[key] = helpers.upload(ROOT / (key + '.jpg'), 'content-cover', token)
            save('uploaded.json', assets)
            print('Uploaded ' + key, flush=True)
    changes = []
    for row in before['contents']:
        if row['id'] in MAPPING:
            changes.append({'table': 'content_info', 'primary': 'content_id', 'id': row['id'],
                            'before': {'cover_image': row['cover_image']},
                            'after': {'cover_image': assets[MAPPING[row['id']]]['url']}})
    save('changes.json', changes)
    (ROOT / 'apply.sql').write_text(helpers.build_sql(changes))
    (ROOT / 'restore.sql').write_text(helpers.build_sql(changes, reverse=True))
    print(helpers.mysql((ROOT / 'apply.sql').read_text()), flush=True)
    result = verify(before, changes, token)
    print(json.dumps({'updated': len(changes), 'adminDetailChecks': len(result['adminDetails']),
                      'adminListChecks': len(result['adminLists']), 'wxListChecks': len(result['wxLists'])}))


if __name__ == '__main__':
    main()
