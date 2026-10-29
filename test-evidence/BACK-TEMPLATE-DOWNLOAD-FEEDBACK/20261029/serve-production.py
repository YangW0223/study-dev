from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlsplit, unquote
from pathlib import Path
from io import BytesIO
import hashlib, json, mimetypes, os, zipfile
archive=Path('/Users/yang/Desktop/Projects/emab/back/dist.zip')
snapshot=archive.read_bytes()
with zipfile.ZipFile(BytesIO(snapshot)) as z:
    assets={name:z.read(name) for name in z.namelist() if not name.endswith('/')}
metadata={'source':str(archive),'sha256':hashlib.sha256(snapshot).hexdigest(),'bytes':len(snapshot),'files':len(assets),'mode':'immutable in-memory assets, sequential ZIP decoding before HTTP threads'}
Path(__file__).with_name('artifact-snapshot.json').write_text(json.dumps(metadata,ensure_ascii=False,indent=2)+'\n')
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  if urlsplit(self.path).path == '/fixture-template.xlsx':
   body=Path(__file__).with_name('fixture-template.xlsx').read_bytes()
   self.send_response(200);self.send_header('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');self.send_header('Content-Disposition','attachment; filename="fixture-template.xlsx"');self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body);return
  name='dist/'+unquote(urlsplit(self.path).path).lstrip('/')
  if name not in assets:
   if '.' in name.rsplit('/',1)[-1]:self.send_error(404);return
   name='dist/index.html'
  body=assets[name]
  self.send_response(200);self.send_header('Content-Type',mimetypes.guess_type(name)[0] or 'application/octet-stream');self.send_header('Content-Length',str(len(body)));self.send_header('X-Fixture-Artifact',metadata['sha256']);self.end_headers();self.wfile.write(body)
 def log_message(self,*args):pass
print('immutable production fixture PID',os.getpid(),flush=True)
ThreadingHTTPServer(('127.0.0.1',8912),Handler).serve_forever()
