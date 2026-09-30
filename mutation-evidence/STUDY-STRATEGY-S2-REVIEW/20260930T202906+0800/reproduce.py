from pathlib import Path
import hashlib
import json
import re
import subprocess
import xml.etree.ElementTree as ET

root = Path(__file__).resolve().parent
repo = root / 'study'
evidence = Path('/Users/yang/Desktop/Projects/emab/study-dev/mutation-evidence/STUDY-STRATEGY-S2-FIXED/20260930T200820+0800')
source_rel = Path('study-biz/src/main/java/com/zongdiao/study/biz/common/strategy/service/impl/SendSmsMsgStrategyServiceImpl.java')
test_rel = Path('study-biz/src/test/java/com/zongdiao/study/biz/common/strategy/service/impl/SendSmsMsgStrategyServiceImplTest.java')
source = repo / source_rel
test = repo / test_rel
original_source = source.read_bytes()
original_test = test.read_bytes()
base_command = ['mvn', '-o', '-B', '-pl', 'study-biz', '-am', 'test']
target_args = ['-Dtest=SendSmsMsgStrategyServiceImplTest', '-Dsurefire.failIfNoSpecifiedTests=false']
results = []


def sha(data):
    return hashlib.sha256(data).hexdigest()


def apply_hunks(patch_path):
    lines = original_source.decode().splitlines(True)
    patch_lines = patch_path.read_text().splitlines(True)
    output = []
    cursor = 0
    index = 0
    while index < len(patch_lines):
        header = re.match(r'^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@', patch_lines[index])
        if not header:
            index += 1
            continue
        start = int(header.group(1)) - 1
        old_count = int(header.group(2) or 1)
        new_count = int(header.group(4) or 1)
        old_part = []
        new_part = []
        index += 1
        while index < len(patch_lines) and not patch_lines[index].startswith('@@ '):
            line = patch_lines[index]
            if line.startswith(' '):
                old_part.append(line[1:])
                new_part.append(line[1:])
            elif line.startswith('-'):
                old_part.append(line[1:])
            elif line.startswith('+'):
                new_part.append(line[1:])
            else:
                raise AssertionError('Unexpected patch line: ' + repr(line))
            index += 1
        assert len(old_part) == old_count
        assert len(new_part) == new_count
        assert lines[start:start + old_count] == old_part, patch_path.name
        output.extend(lines[cursor:start])
        output.extend(new_part)
        cursor = start + old_count
    output.extend(lines[cursor:])
    modified = ''.join(output).encode()
    assert modified != original_source, patch_path.name
    return modified


def run(label, full=False):
    command = base_command + ([] if full else target_args)
    log = root / (label + '.log')
    print('RUN', label, flush=True)
    with log.open('w') as stream:
        process = subprocess.run(command, cwd=repo, stdout=stream, stderr=subprocess.STDOUT)
    content = log.read_text()
    content = re.sub(r'Using generated security password: .*', 'Using generated security password: <redacted-random-password>', content)
    content = re.sub(r'Bearer ey[A-Za-z0-9._-]+', 'Bearer <redacted-it-jwt>', content)
    log.write_text(content)
    summaries = re.findall(r'^\[(?:INFO|ERROR)\] Tests run: (\d+), Failures: (\d+), Errors: (\d+), Skipped: (\d+)\s*$', content, re.M)
    result = {
        'label': label,
        'command': command,
        'exit_code': process.returncode,
        'counts': list(map(int, summaries[-1])) if summaries else None,
        'source_sha256': sha(source.read_bytes()),
        'test_sha256': sha(test.read_bytes()),
        'compilation_error': 'COMPILATION ERROR' in content,
        'log': log.name,
    }
    if not full:
        report_path = repo / 'study-biz/target/surefire-reports/TEST-com.zongdiao.study.biz.common.strategy.service.impl.SendSmsMsgStrategyServiceImplTest.xml'
        if report_path.exists():
            report = ET.parse(report_path).getroot()
            result['failed_tests'] = [
                {'name': node.attrib['name'], 'type': detail.tag, 'message': detail.attrib.get('message', '')}
                for node in report.findall('testcase')
                for detail in list(node)
                if detail.tag in ('failure', 'error')
            ]
    results.append(result)
    (root / 'results.json').write_text(json.dumps(results, ensure_ascii=False, indent=2) + '\n')
    print(json.dumps(result, ensure_ascii=False), flush=True)
    return result


patches = [
    ('S2', 'S2-redrop-fail-status.patch', 1),
    ('S2b', 'S2b-redis-set-hoisted.patch', 1),
    ('S2c', 'S2c-case-sensitive-judge.patch', 1),
    ('S2d', 'S2d-drop-redis-write-on-success.patch', 3),
    ('S2e', 'S2e-ttl-multiplied.patch', 2),
]

try:
    for name, patch_name, expected_failures in patches:
        source.write_bytes(apply_hunks(evidence / patch_name))
        result = run('mutant-' + name)
        assert result['exit_code'] != 0
        assert result['counts'] == [6, expected_failures, 0, 0], result
        assert not result['compilation_error'], result
        source.write_bytes(original_source)
        assert sha(source.read_bytes()) == sha(original_source)

    test.write_bytes((root / 'old-test.java').read_bytes())
    result = run('old-baseline')
    assert result['exit_code'] == 0 and result['counts'] == [2, 0, 0, 0], result
    source.write_bytes(apply_hunks(evidence / 'S2b-redis-set-hoisted.patch'))
    result = run('old-S2b-survived')
    assert result['exit_code'] == 0 and result['counts'] == [2, 0, 0, 0], result
    source.write_bytes(original_source)
    test.write_bytes(original_test)
    result = run('restored-full-suite', full=True)
    assert result['exit_code'] == 0 and result['counts'] == [232, 0, 0, 0], result
finally:
    source.write_bytes(original_source)
    test.write_bytes(original_test)
    print('RESTORED', sha(source.read_bytes()), sha(test.read_bytes()), flush=True)
