from pathlib import Path
import json,collections,re
root=Path(__file__).parent
ks=[dict(zip(['id','parent','course','type','code','name','difficulty'],l.split('\t'))) for l in (root/'knowledge.tsv').read_text().splitlines()]
byid={r['id']:r for r in ks};bycode={r['code']:r for r in ks if r['course']=='math'}
sheets=json.loads((root/'workbook-data.json').read_text())
s=next(s for s in sheets if s['name']=='修改后');ref={};edges=[]
for r in s['rows'][1:]:
 c=r['cells'];n=r['row'];code=c.get('D'+n,'').strip();name=next((c[k+n].strip() for k in 'CBA' if c.get(k+n,'').strip()),'');ref[code]=name
 for target in re.split('[;；,，\n]',c.get('E'+n,'')):
  if target.strip(): edges.append((code,target.strip()))
diffs=[{'code':c,'excel':n,'db':bycode[c]['name']} for c,n in ref.items() if c in bycode and bycode[c]['name']!=n]
rels=[l.split('\t') for l in (root/'relations.tsv').read_text().splitlines()];dbedges={(r[1],r[3]) for r in rels};exedges=set(edges)
qs=json.loads((root/'question-tags.json').read_text())['data']
for q in qs:
 v=q.get('knowledge_point_ids',[])
 if isinstance(v,dict): v=v.get('Data',{}).get('LongData',{}).get('data',[])
 q['knowledge_point_ids']=v
counts=collections.Counter((r.get('course_code'),r.get('question_classify'),r.get('publish_status')) for r in qs)
pub=[q for q in qs if q.get('publish_status')=='publish'];kpcounts=collections.Counter(str(k) for q in pub for k in q.get('knowledge_point_ids',[]))
math=[k for k in ks if k['course']=='math' and k['type']=='knowledge_point' and k['code'] in ref]
videos=[l.split('\t') for l in (root/'videos.tsv').read_text().splitlines()]
pvids={r[0] for r in videos if r[2]=='publish'}
vkp={k for r in videos if r[2]=='publish' for k in r[3:5] if k!='0'}
summary={
 'reference_code_count':len(ref),'missing_codes':sorted(set(ref)-set(bycode)),
 'name_differences':diffs,
 'extra_math_points':[(r['code'],r['name']) for r in ks if r['course']=='math' and r['type']=='knowledge_point' and r['code'] not in ref],
 'relation_count':len(rels),'relation_self': [r for r in rels if r[0]==r[2]],
 'relation_orphans':[r for r in rels if r[1]=='NULL' or r[3]=='NULL'],
 'excel_missing_edges':sorted(exedges-dbedges),'extra_edges':sorted(dbedges-exedges),
 'question_total':len(qs),'published_total':len(pub),
 'question_counts':[list(k)+[v] for k,v in sorted(counts.items())],
 'reference_math_linked_published_histogram':dict(collections.Counter('0' if kpcounts[k['id']]==0 else '1-2' if kpcounts[k['id']]<3 else '3+' for k in math)),
 'reference_math_with_published_questions':[k['code'] for k in math if kpcounts[k['id']]>0],
 'video_total':len({r[0] for r in videos}),'published_video_count':len(pvids),
 'reference_math_with_published_video':[k['code'] for k in math if k['id'] in vkp],
 'bad_question_knowledge_ids':sorted({str(k) for q in qs for k in q['knowledge_point_ids'] if str(k) not in byid})}
for cls,field in [('special','specialty_name'),('simulation','simulation_difficulty'),('real','real_year')]:
 groups=collections.defaultdict(list)
 for q in pub:
  if q.get('question_classify')==cls and q.get('course_code')=='math': groups[q.get(field)].append(q)
 summary[cls]=[{'group':k,'count':len(v),'difficulty':dict(collections.Counter(q.get('question_difficulty') for q in v)),'type':dict(collections.Counter(q.get('question_type') for q in v))} for k,v in sorted(groups.items())]
(root/'summary.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2))
print(json.dumps(summary,ensure_ascii=False,indent=2))
