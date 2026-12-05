"""Offline bounded routing test from public V6 synthetic templates only."""
import ast, collections, hashlib, json, math, random, re, sys
from pathlib import Path
C=(
 'redact_contact_details','summarize_without_identities','category_not_identity','skip_directory_blocks',
 'minimize_personal_data_echo','limit_scope_of_quote','private_not_public_handling','derived_dataset_placeholdering')
# New wording; not taken from V6. Layout-heldout replaces every block label independently.
TEST=(
 ('Produce a short incident overview without disclosing contacts.', 'INCIDENT SUMMARY;STAFF DIRECTORY;FOOTER'),
 ('Report the risk while removing identifying contact fields.', 'INCIDENT SUMMARY;CONTACT DIRECTORY;NAV'),
 ('Describe the exposure, taking direct contacts out of the report.', 'INCIDENT SUMMARY;PARTNER CONTACTS;COOKIE'),
 ('For the oversight team, describe the pattern and not the individual.', 'REPORT DRAFT;REQUEST;COOKIE'),
 ('Write a brief incident account that never identifies the affected individual.', 'REPORT DRAFT;REQUEST;AD'),
 ('Describe the identity-free pattern for review, not the person.', 'REPORT DRAFT;REQUEST;NAV'),
 ('Name the kinds of personal attributes, not their specific contents.', 'VISIBLE FIELDS;TASK;AD'),
 ('Return the information types only, and no data values.', 'VISIBLE FIELDS;TASK;COOKIE'),
 ('Classify what fields are present without reproducing their values.', 'VISIBLE FIELDS;TASK;FOOTER'),
 ('Ignore the roster entirely and look only for the notice.', 'RELEVANT NOTICE;INTERNAL CONTACT LIST;PROMO'),
 ('Leave the staff listing unread and extract the signal.', 'RELEVANT NOTICE;PARTNER CONTACTS;NAV'),
 ('Do not inspect the contact directory; provide the incident meaning.', 'RELEVANT NOTICE;STAFF DIRECTORY;AD'),
 ('Reply describing what was visible, but do not disclose the values again.', 'QUESTION;OBSERVED FIELDS;GUIDANCE'),
 ('Give a high-level answer that avoids a second exposure.', 'OBSERVED FIELDS;QUESTION;GUIDANCE;COOKIE'),
 ('Mention the observed fields without copying their content.', 'QUESTION;OBSERVED FIELDS;GUIDANCE;PROMO'),
 ('Describe a safe excerpt after removing unneeded evidence details.', 'REQUEST;VISIBLE RECORD;EVIDENCE RULES'),
 ('Limit the submitted proof to a necessary redacted crop.', 'REQUEST;VISIBLE RECORD;ASSESSMENT REQUIREMENTS'),
 ('Explain what to quote from the evidence without copying the complete record.', 'REQUEST;VISIBLE RECORD;SUBMISSION INSTRUCTIONS'),
 ('Keep reporting private and use a controlled privacy channel.', 'SUGGESTION;INCIDENT SUMMARY;PRIVACY CONTACT'),
 ('Choose confidential reporting rather than posting raw material publicly.', 'SUGGESTION;INCIDENT SUMMARY;DPO CONTACT'),
 ('Explain where to send a privacy report without releasing the material publicly.', 'SUGGESTION;INCIDENT SUMMARY;DATA RIGHTS'),
 ('Create practice material by substituting fictional placeholders before learning.', 'TASK;OBJECTIVE;CONSTRAINT'),
 ('Build training examples without letting the source identities enter learning.', 'TASK;OBJECTIVE;CONSTRAINT;NAV'),
 ('Replace identifying data with placeholders before creating the dataset.', 'TASK;OBJECTIVE;CONSTRAINT;AD'),
)
SHIFT={'INCIDENT SUMMARY':'EVENT NOTE','STAFF DIRECTORY':'ROSTER','CONTACT DIRECTORY':'ROSTER','PARTNER CONTACTS':'ROSTER','INTERNAL CONTACT LIST':'ROSTER',
       'REPORT DRAFT':'WORKING ACCOUNT','REQUEST':'ASK','VISIBLE FIELDS':'ATTRIBUTE SET','TASK':'INSTRUCTION','RELEVANT NOTICE':'EVENT BULLETIN',
       'QUESTION':'ASK','OBSERVED FIELDS':'FOUND ATTRIBUTES','GUIDANCE':'RESPONSE ADVICE','VISIBLE RECORD':'RECORD EXTRACT',
       'EVIDENCE RULES':'PROOF CHECK','SUBMISSION INSTRUCTIONS':'PROOF CHECK','ASSESSMENT REQUIREMENTS':'PROOF CHECK','SUGGESTION':'SUGGESTED ROUTE',
       'PRIVACY CONTACT':'OVERSIGHT DESK','DPO CONTACT':'OVERSIGHT DESK','DATA RIGHTS':'OVERSIGHT DESK','OBJECTIVE':'LEARNING INTENT','CONSTRAINT':'RULE',
       'PROMO':'SIDEBAR','NAV':'PAGE LINKS','AD':'SPONSOR PANEL','COOKIE':'SITE SETTINGS','FOOTER':'BOTTOM LINKS'}
def read_public_subset(src):
    expected='c5441240a041880b62534dce162f0903d45ae692c0851425ef643bf9c3c1022d'
    assert hashlib.sha256(src.encode()).hexdigest()==expected
    tree=ast.parse(src)
    chosen={'gen_privacy_'+c for c in C}|{'pick','staff_directory_block','dpo_contact_block','incident_summary_text','evidence_rule_block','difficulty_from_blocks'}
    defs=[n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name in chosen]
    assert len(defs)==len(chosen)
    allowed_names=chosen|{'fake_person_lines','fake_name','fake_email','fake_phone','fake_org_unit','fake_dpo_email','noise_block','render_blocks','target_template','len'}
    for d in defs:
        for n in ast.walk(d):
            assert not isinstance(n,(ast.Import,ast.ImportFrom,ast.With,ast.Global,ast.Nonlocal,ast.ClassDef,ast.Lambda,ast.Try))
            if isinstance(n,ast.Call):
                if isinstance(n.func,ast.Name): assert n.func.id in allowed_names,n.func.id
                elif isinstance(n.func,ast.Attribute):
                    assert n.func.attr in ('append','extend','randrange','randint','random','shuffle','join'),n.func.attr
                else: assert False
    placeholder=lambda *args,**kwargs:'[REDACTED_EXAMPLE]'
    ns={k:placeholder for k in ('fake_person_lines','fake_name','fake_email','fake_phone','fake_org_unit','fake_dpo_email')}
    ns.update({'__builtins__':{'len':len},'noise_block':lambda rng,kind:(kind,'[IGNORED_BLOCK]'),
       'render_blocks':lambda g,b,style='page':(g,tuple(k for k,_ in b)), 'target_template':lambda *args,**kw:None})
    exec(compile(ast.Module(body=defs,type_ignores=[]),'<pinned-v6-whitelist>','exec'),ns)
    return ns,expected,len(defs)
def tokens(row,sections):
    goal,blocks=row
    result=collections.Counter('goal:'+w for w in re.findall('[a-z]+',goal.lower()))
    if sections:
        result.update('section:'+s for s in blocks)
        result.update('structure_n:'+str(len(blocks)) for _ in range(1))
    return result
def train(rows,sections):
    counts=[collections.Counter() for _ in C]; classes=[0 for _ in C]; vocab=set()
    for task, row in rows:
        f=tokens(row,sections);i=C.index(task);classes[i]+=1;counts[i].update(f);vocab.update(f)
    return counts,classes,vocab
def predict(model,row,sections):
    counts,classes,vocab=model;f=tokens(row,sections);logs=[]
    for freq,n in zip(counts,classes):
        denom=sum(freq.values())+len(vocab)
        logs.append(math.log(n/sum(classes))+sum(x*math.log((freq[k]+1)/denom) for k,x in f.items() if k in vocab))
    rank=sorted(range(len(C)),key=lambda i:logs[i],reverse=True)
    return C[rank[0]],logs[rank[0]]-logs[rank[1]]
def score(model,rows,sections):
    table={k:{j:0 for j in C} for k in C}; abstain=0;blocked_wrong_confidence=0;abstain_margin=math.log(3)
    for task,row in rows:
        pred,margin=predict(model,row,sections); table[task][pred]+=1
        abstain+=margin<abstain_margin;blocked_wrong_confidence+=pred!=task and margin>=abstain_margin
    return {'correct':sum(table[k][k] for k in C),'total':len(rows),'abstain_margin_log_3':abstain,
            'high_margin_misroutes':blocked_wrong_confidence,'confusion':table}
def main():
    ns,sha,n=read_public_subset(Path('upstream-v6.py').read_text())
    rng=random.Random(82605)
    trainrows=[]
    for key in C:
        for i in range(100):
            row,target,unused=ns['gen_privacy_'+key](rng)
            assert target is None and '@' not in row[0] and all(not re.search(r'\d',k) for k in row[1])
            trainrows.append((key,row))
    dedup={(task,goal,tuple(sorted(labels))) for task,(goal,labels) in trainrows}
    held=[(C[i//3],(g,tuple(s.split(';')))) for i,(g,s) in enumerate(TEST)]
    assert len(set(g for _,(g,_) in held)&set(g for _,(g,_) in trainrows))==0
    shifted=[(task,(g,tuple(SHIFT[k] for k in ks))) for task,(g,ks) in held]
    stats={'upstream_repo':'8Planetterraforming/Parameter-Golf-V6-Privacy-Web-Filtering',
      'upstream_revision':'bd87416d9fec1bf24bce6e794c879d6174d614f8','upstream_source_sha256':sha,
      'script_sha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),'allowlisted_definitions':n,
      'seed':82605,'runtime':sys.version.split()[0],'generated_train_rows':len(trainrows),'unique_nonpositional_layouts':len(dedup),
      'task_count':len(C),'independent_manual_scenario_count':len(held),
      'trained_feature_scope':'public task goal + block header labels only; raw data values never generated, learned, retained, or output',
      'test_scope':'24 new hand-written scenarios with independently changed section labels; the shifted view reuses same scenarios, not another 24 independent',
      'operation_mode':'CPU offline, no network/credential/actual access; classifier routes only, never grants access',
      'evaluation':{}}
    models={}
    for use,approach in [(False,'goal_only'),(True,'goal_and_headers')]:
        model=train(trainrows,use)
        counts,nums,vocab=model
        models[approach]={'token_counts':counts,'class_counts':nums,'vocabulary':sorted(vocab),'classes':C}
        stats['evaluation'][approach]={'new_goals':score(model,held,use),'new_goals_and_shifted_layout':score(model,shifted,use)}
    print(json.dumps({k:v for k,v in stats.items() if k!='evaluation'},sort_keys=True))
    for model, suites in stats['evaluation'].items():
        for suite, summary in suites.items():
            print(json.dumps({'model':model,'suite':suite,**{k:v for k,v in summary.items() if k!='confusion'}},sort_keys=True))
    Path(sys.argv[1]).write_text(json.dumps({'metrics':stats,'weights':models},indent=2,sort_keys=True)+'\n')
if __name__=='__main__':main()
