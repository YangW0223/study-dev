from pathlib import Path
import hashlib
import json
import re
import shutil
import subprocess

root = Path(__file__).resolve().parent
repo = Path('/private/tmp/study-s2-review.j1Z0MG/study')
original_repo = Path('/Users/yang/Desktop/Projects/emab/study')
source_rel = Path('study-biz/src/main/java/com/zongdiao/study/biz/common/strategy/service/impl/SendSmsMsgStrategyServiceImpl.java')
test_rel = Path('study-biz/src/test/java/com/zongdiao/study/biz/common/strategy/service/impl/SendSmsMsgStrategyServiceImplTest.java')
source = repo / source_rel
test = repo / test_rel
original_source = source.read_bytes()
current_test = (original_repo / test_rel).read_bytes()
assert hashlib.sha256(original_source).hexdigest() == 'd810522a89a86034c008a4259d86e6c036785f33abd61fbd6965d256ee264e71'
assert hashlib.sha256(current_test).hexdigest() == 'd53fd3dc9455138fb77d9afa2a73826c76b55877064b542bf8d6b102b4065c8e'
test.write_bytes(current_test)
command = ['mvn', '-o', '-B', '-pl', 'study-biz', '-am', 'test', '-Dtest=SendSmsMsgStrategyServiceImplTest', '-Dsurefire.failIfNoSpecifiedTests=false']
results = []


def run(name):
    log = root / (name + '.log')
    with log.open('w') as stream:
        result = subprocess.run(command, cwd=repo, stdout=stream, stderr=subprocess.STDOUT)
    text = log.read_text()
    text = re.sub(r'Using generated security password: .*', 'Using generated security password: <redacted-random-password>', text)
    text = re.sub(r'Bearer ey[A-Za-z0-9._-]+', 'Bearer <redacted-it-jwt>', text)
    log.write_text(text)
    summaries = re.findall(r'^\[(?:INFO|ERROR)\] Tests run: (\d+), Failures: (\d+), Errors: (\d+), Skipped: (\d+)\s*$', text, re.M)
    record = {
        'label': name,
        'exit_code': result.returncode,
        'counts': list(map(int, summaries[-1])) if summaries else None,
        'compilation_error': 'COMPILATION ERROR' in text,
        'source_sha256': hashlib.sha256(source.read_bytes()).hexdigest(),
        'test_sha256': hashlib.sha256(test.read_bytes()).hexdigest(),
        'command': command,
    }
    results.append(record)
    (root / 'results.json').write_text(json.dumps(results, ensure_ascii=False, indent=2) + '\n')
    print(json.dumps(record, ensure_ascii=False), flush=True)
    return record


try:
    result = run('delivery-baseline')
    assert result['exit_code'] == 0 and result['counts'] == [6, 0, 0, 0]
    mutated = original_source.replace(b'code, CODE_VALID, TimeUnit.MINUTES', b'code, CODE_VALID * 6, TimeUnit.MINUTES')
    assert mutated != original_source
    source.write_bytes(mutated)
    result = run('delivery-S2e')
    assert result['exit_code'] == 1 and result['counts'] == [6, 2, 0, 0] and not result['compilation_error']
finally:
    source.write_bytes(original_source)
    test.write_bytes(current_test)

result = run('delivery-restored')
assert result['exit_code'] == 0 and result['counts'] == [6, 0, 0, 0]
print('SHARED_SOURCE_UNCHANGED', (original_repo / source_rel).read_bytes() == original_source, flush=True)
print('SHARED_TEST_UNCHANGED', (original_repo / test_rel).read_bytes() == current_test, flush=True)
