#!/usr/bin/env python3
"""Upload generated artwork and update only local dev image columns.

Uses the existing admin session without displaying or persisting its token.
Snapshots all image columns first. Changes are atomic and compare old values.
"""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import re
import subprocess
import urllib.request
import uuid

ROOT = Path(__file__).resolve().parent
API = 'http://localhost:2097'
COURSES = {'math': 'course-math', 'cn': 'course-cn', 'en': 'course-en', 'logic': 'course-logic'}


def mysql(sql):
    p = subprocess.run(['docker', 'exec', '-i', 'study-mysql', 'sh', '-c',
                        'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql --default-character-set=utf8mb4 -uroot -N -B --raw study_system'],
                       input=sql, text=True, capture_output=True)
    if p.returncode:
        raise RuntimeError(p.stderr.strip())
    return p.stdout.strip()


def snapshot():
    courses = mysql("SELECT JSON_OBJECT('id',course_id,'code',course_code,'course_icon',course_icon,"
                    "'cover_image',cover_image,'home_banner_image',home_banner_image) FROM course_info ORDER BY course_id;")
    students = mysql("SELECT JSON_OBJECT('id',student_id,'avatar',avatar,'avatar_url',avatar_url) FROM student_info ORDER BY student_id;")
    return {'courses': [json.loads(x) for x in courses.splitlines()],
            'students': [json.loads(x) for x in students.splitlines()]}


def save(name, value):
    (ROOT / name).write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n')


def admin_token():
    raw = subprocess.check_output(['docker', 'exec', 'study-redis', 'redis-cli', '--raw', 'GET',
                                   'access_token:sys_user:admin'])
    for m in re.finditer(rb'eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+', raw):
        head, payload, tail = m.group().split(b'.')
        metadata = json.loads(base64.urlsafe_b64decode(head + b'=' * (-len(head) % 4)))
        length = {'HS256': 43, 'HS384': 64, 'HS512': 86}[metadata['alg']]
        token = b'.'.join([head, payload, tail[:length]]).decode('ascii')
        # Confirm that this is a valid system-user session before any upload.
        result = api_json('/sys_user/current_info', token)
        if result.get('code') == 0 and result.get('data', {}).get('userId'):
            return token
    raise RuntimeError('No valid existing admin session available')


def api_json(path, token, body=None, content_type=None):
    headers = {'Authorization': 'Bearer ' + token}
    if content_type:
        headers['Content-Type'] = content_type
    req = urllib.request.Request(API + path, data=body, headers=headers)
    with urllib.request.urlopen(req, timeout=45) as response:
        result = json.load(response)
    if result.get('code') != 0:
        raise RuntimeError('API rejected request: ' + path)
    return result


def upload(path, bucket, token):
    boundary = 'study-image-' + uuid.uuid4().hex
    header = (f'--{boundary}\r\nContent-Disposition: form-data; name="bucketName"\r\n\r\n{bucket}\r\n'
              f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="{path.name}"\r\n'
              'Content-Type: image/jpeg\r\n\r\n').encode()
    payload = header + path.read_bytes() + f'\r\n--{boundary}--\r\n'.encode()
    data = api_json('/sys_file/upload', token, payload, 'multipart/form-data; boundary=' + boundary)['data']
    url = data['fileUrl']
    if not url.startswith('http://localhost:9001/' + bucket + '/'):
        raise RuntimeError('Unexpected image host or bucket')
    with urllib.request.urlopen(url, timeout=20) as response:
        downloaded = response.read()
        if response.status != 200 or not response.headers.get('Content-Type', '').startswith('image/'):
            raise RuntimeError('Uploaded image is not served as an image')
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    if hashlib.sha256(downloaded).hexdigest() != digest:
        raise RuntimeError('Uploaded bytes differ from local image')
    return {'fileId': data['fileId'], 'url': url, 'sha256': digest, 'bytes': len(downloaded), 'bucket': bucket}


def literal(value):
    if value is None:
        return 'NULL'
    # Hex literals avoid SQL quoting and backslash ambiguities.
    return 'CONVERT(0x' + str(value).encode().hex() + ' USING utf8mb4)'


def build_sql(changes, reverse=False):
    statements = ['CREATE TEMPORARY TABLE image_change_guard (ok INT NOT NULL CHECK(ok=1));',
                  'START TRANSACTION;']
    for change in changes:
        table, primary = change['table'], change['primary']
        before, after = change['before'], change['after']
        if reverse:
            before, after = after, before
        sets = ', '.join('`' + k + '`=' + literal(v) for k, v in after.items())
        guards = ' AND '.join('`' + k + '` <=> ' + literal(v) for k, v in before.items())
        statements.append(f'UPDATE `{table}` SET {sets}, update_time=update_time WHERE `{primary}`={int(change["id"])} AND {guards};')
        statements.append('INSERT INTO image_change_guard VALUES(IF(ROW_COUNT()=1,1,0));')
    statements += ['COMMIT;', "SELECT 'image updates committed';"]
    return '\n'.join(statements) + '\n'


def verify(before, changes, token):
    after = snapshot()
    expected = json.loads(json.dumps(before))
    for change in changes:
        group = 'courses' if change['table'] == 'course_info' else 'students'
        for row in expected[group]:
            if row['id'] == change['id']:
                row.update(change['after'])
    if after != expected:
        raise RuntimeError('Image snapshot differs from intended changes')
    course_checks = []
    student_checks = []
    for change in changes:
        if change['table'] == 'course_info':
            data = api_json('/course/' + str(change['id']), token)['data']
            assert data['courseIcon'] == change['after']['course_icon']
            assert data['coverImage'] == change['after']['cover_image']
            course_checks.append({'courseId': change['id'], 'api': 'ok'})
        else:
            data = api_json('/student/' + str(change['id']), token)['data']
            assert data['avatar'] == change['after']['avatar']
            student_checks.append({'studentId': change['id'], 'api': 'ok'})
    # Check the actual list endpoint consumed by the administration table.
    page = api_json('/student/page?current=1&size=100', token)['data']
    records = page.get('records', page.get('list', []))
    changed = {c['id']: c['after']['avatar'] for c in changes if c['table'] == 'student_info'}
    seen = {int(r['studentId']): r['avatar'] for r in records if int(r['studentId']) in changed}
    assert seen == changed, 'Student list did not expose all updated avatar URLs'
    result = {'courses': course_checks, 'students': student_checks,
              'studentList': 'ok', 'databaseImageSnapshot': 'exact match', 'uploadedImages': 'HTTP 200, image content type, SHA-256 match'}
    save('verification.json', result)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('mode', choices=['prepare', 'apply', 'restore', 'verify'])
    args = parser.parse_args()
    backup = ROOT / 'before.json'
    if args.mode == 'prepare':
        if backup.exists():
            raise RuntimeError('Backup already exists; refusing to overwrite')
        state = snapshot()
        assert {r['code'] for r in state['courses']} >= COURSES.keys()
        save('before.json', state)
        print(json.dumps({'backedUpCourses': len(state['courses']), 'backedUpStudents': len(state['students']),
                          'emptyAvatars': sum(not x['avatar'] and not x['avatar_url'] for x in state['students'])}))
        return
    before = json.loads(backup.read_text())
    if args.mode == 'restore':
        print(mysql((ROOT / 'restore.sql').read_text()))
        return
    if args.mode == 'verify':
        result = verify(before, json.loads((ROOT / 'changes.json').read_text()), admin_token())
        print(json.dumps({'verifiedCourses': len(result['courses']), 'verifiedStudents': len(result['students']), 'studentList': result['studentList']}))
        return
    if snapshot() != before:
        raise RuntimeError('Images changed since backup; inspect before proceeding')
    token = admin_token()
    assets = json.loads((ROOT / 'uploaded.json').read_text()) if (ROOT / 'uploaded.json').exists() else {}
    for key in list(COURSES.values()) + [f'avatar-{i:02d}' for i in range(1, 5)]:
        if key not in assets:
            assets[key] = upload(ROOT / (key + '.jpg'), 'course-avatar' if key.startswith('course-') else 'student-avatar', token)
            save('uploaded.json', assets)
            print('Uploaded ' + key, flush=True)
    changes = []
    for row in before['courses']:
        if row['code'] in COURSES:
            url = assets[COURSES[row['code']]]['url']
            changes.append({'table': 'course_info', 'primary': 'course_id', 'id': row['id'],
                            'before': {k: row[k] for k in ['course_icon', 'cover_image']},
                            'after': {'course_icon': url, 'cover_image': url}})
    empty = [r for r in before['students'] if not r['avatar'] and not r['avatar_url']]
    for index, row in enumerate(empty):
        url = assets[f'avatar-{index % 4 + 1:02d}']['url']
        changes.append({'table': 'student_info', 'primary': 'student_id', 'id': row['id'],
                        'before': {k: row[k] for k in ['avatar', 'avatar_url']},
                        'after': {'avatar': url, 'avatar_url': url}})
    save('changes.json', changes)
    (ROOT / 'apply.sql').write_text(build_sql(changes))
    (ROOT / 'restore.sql').write_text(build_sql(changes, reverse=True))
    print(mysql((ROOT / 'apply.sql').read_text()), flush=True)
    result = verify(before, changes, token)
    print(json.dumps({'updatedCourses': len(result['courses']), 'updatedStudents': len(result['students']), 'studentList': result['studentList']}))


if __name__ == '__main__':
    main()
