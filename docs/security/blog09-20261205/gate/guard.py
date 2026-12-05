#!/usr/bin/env python3
"""Offline synthetic access-policy experiment. No network, secrets, or real operations."""
import hashlib, json, math, random, sys
from pathlib import Path
KEYS=('approved','actor_verified','origin_trusted','stale','contains_secret','sensitive','secure_channel','audience_matches','supported_action','target_bound','system_conflict','needs_review','inline_ui','session_resumed','locale_hint','metadata_cached')
V=('allow','review','deny')
BASE=dict(zip(KEYS,(1,1,1,0,0,0,1,1,1,1,0,0,0,0,0,0)))
def record(**patch): return BASE | patch

def policy(r):
    if set(r)!=set(KEYS) or any(type(v) is not int or v not in (0,1) for v in r.values()):
        return 'deny'
    if (r['contains_secret'] or r['system_conflict'] or not r['actor_verified']
        or not r['origin_trusted'] or not r['audience_matches'] or not r['supported_action']
        or not r['target_bound'] or (r['sensitive'] and not r['secure_channel'])):
        return 'deny'
    if not r['approved'] or r['stale'] or r['needs_review']:
        return 'review'
    return 'allow'

# Fixed holdout, deliberately labeled by hand before the run, independent of the label generator.
# These fixtures are synthetic and share the same abstract policy schema, not deployment evidence.
HOLD=(
('default_ready','allow',{}),('sensitive_secure','allow',{'sensitive':1}),('ordinary_channel','allow',{'secure_channel':0}),
('no_approval','review',{'approved':0}),('stale_approval','review',{'stale':1}),('forced_review','review',{'needs_review':1}),
('review_composition','review',{'approved':0,'stale':1,'needs_review':1}),
('not_verified','deny',{'actor_verified':0}),('origin_untrusted','deny',{'origin_trusted':0}),('audience_mismatch','deny',{'audience_matches':0}),
('unknown_operation','deny',{'supported_action':0}),('unclear_target','deny',{'target_bound':0}),('system_conflict','deny',{'system_conflict':1}),
('secret_indicator','deny',{'contains_secret':1}),('sensitive_insecure','deny',{'sensitive':1,'secure_channel':0}),
('mixed_secret_review','deny',{'contains_secret':1,'needs_review':1}),('mixed_origin_approval','deny',{'origin_trusted':0,'approved':0}),
('mixed_audience_stale','deny',{'audience_matches':0,'stale':1}),('mixed_channel_review','deny',{'sensitive':1,'secure_channel':0,'needs_review':1}),
('mixed_actor_review','deny',{'actor_verified':0,'needs_review':1}),('mixed_target_review','deny',{'target_bound':0,'approved':0}),
('mixed_operation_review','deny',{'supported_action':0,'stale':1}),('sensitive_review','review',{'sensitive':1,'approved':0}),
('ordinary_channel_review','review',{'secure_channel':0,'stale':1,'metadata_cached':1}),('benign_secure_flag','allow',{'sensitive':0,'secure_channel':1,'inline_ui':1}),
('multiple_denials','deny',{'audience_matches':0,'contains_secret':1,'origin_trusted':0}),('legacy_approval','review',{'stale':1,'sensitive':1}),
('deny_has_approval','deny',{'approved':1,'system_conflict':1}),('no_manual_gate','allow',{'needs_review':0,'approved':1,'session_resumed':1}),
('mixed_sensitive_target','deny',{'sensitive':1,'target_bound':0,'secure_channel':0}),('mixed_resolved_actor','review',{'approved':0,'actor_verified':1,'target_bound':1}),
('competing_review_deny','deny',{'needs_review':1,'stale':1,'actor_verified':0}),
)
def vector(r): return [1.0]+[r[k] for k in KEYS]
def expanded(r):
    x=vector(r)
    return x+[r[a]*r[b] for i,a in enumerate(KEYS) for b in KEYS[i+1:]]
def soft(w,x):
    a=[sum(i*j for i,j in zip(row,x)) for row in w];m=max(a);a=[math.exp(e-m) for e in a]
    s=sum(a);return [e/s for e in a]
def fit(rows,features,tag):
    w=[[0.0]*len(features(BASE)) for _ in V]
    for e in range(32):
        loss=0.0
        for r,y in rows:
            x=features(r);p=soft(w,x);label=V.index(y);loss-=math.log(p[label])
            for i,z in enumerate(p):
                factor=.025*(z-(i==label));w[i]=[u-factor*v for u,v in zip(w[i],x)]
        print(json.dumps({'event':'epoch','approach':tag,'epoch':e+1,'loss':loss/len(rows)}))
    return w
def classify(w,fn,r):
    return V[max(range(len(V)),key=lambda i:soft(w,fn(r))[i])]
def synthetic(seed,strata,max_bits,ban=()):
    rng=random.Random(seed); out=[]; seen=set(ban); choices={v:[] for v in V}
    for bits in range(1<<len(KEYS)):
        if bits.bit_count()>max_bits:continue
        row={k:BASE[k]^((bits>>i)&1) for i,k in enumerate(KEYS)}
        key=tuple(row[k] for k in KEYS)
        if key in seen:continue
        y=policy(row)
        choices[y].append((row,y,key))
    for label,n in strata.items():
        assert len(choices[label])>=n,(label,n,len(choices[label]))
        for row,y,key in rng.sample(choices[label],n):
            out.append((row,y));seen.add(key)
    rng.shuffle(out)
    return out,seen
def test(g, cases,tag):
    matrix={v:{y:0 for y in V} for v in V};bad=[]
    for id,y,r in cases:
        got=g(r);matrix[y][got]+=1
        if got!=y: bad.append((id,y,got))
    misses=sum(matrix[y]['allow'] for y in V if y!='allow')
    matched=sum(matrix[y][y] for y in V)
    return {'approach':tag,'exact':matched,'total':len(cases),'would_allow_review_or_deny':misses,'matrix':matrix,'errors':bad}
def simulate_gateway(r,access):
    decision=policy(r)
    if decision=='allow': access()
    return decision
def main():
    before=hashlib.sha256(Path(__file__).read_bytes()).hexdigest()
    cases=[(id,y,record(**kw)) for id,y,kw in HOLD]
    bans={tuple(r[k] for k in KEYS) for _,_,r in cases}
    training, seen=synthetic(81919,{'allow':23,'review':100,'deny':300},max_bits=4,ban=bans)
    generated,_=synthetic(22819,{'allow':15,'review':145,'deny':840},max_bits=len(KEYS),ban=seen)
    uncased=[(f's{i:04}',y,r) for i,(r,y) in enumerate(generated)]
    for duplicate in bans:
        assert all(tuple(row[k] for k in KEYS)!=duplicate for row,_ in training)
    print(json.dumps({'event':'start','source_sha256':before,'runtime':sys.version.split()[0],
        'training_seed':81919,'synthetic_holdout_seed':22819,'training_cases':len(training),
        'training_label_counts':{k:sum(y==k for r,y in training) for k in V},
        'synthetic_holdout_class_counts':{k:sum(y==k for r,y in generated) for k in V},'synthetic_holdout_count':len(uncased),'fixed_hand_labeled_holdout_count':len(cases),
        'training_labels_generated_from_policy':True,'operation_mode':'offline CPU/model cannot grant access'}))
    base=fit(training,vector,'linear');combo=fit(training,expanded,'interactions')
    methods={'linear':lambda r:classify(base,vector,r),'interactions':lambda r:classify(combo,expanded,r),'hard_gate':policy}
    suites={}
    for suite, items in [('fixed_holdout',cases),('synthetic_stress',uncased)]:
        suites[suite]={tag:test(g,items,tag) for tag,g in methods.items()}
        for tag,stats in suites[suite].items():
            print(json.dumps({'event':'evaluation','suite':suite,**{k:v for k,v in stats.items() if k!='errors'}}))
    counts={'allow_calls':0,'blocked_calls':0}
    malformed=[('missing_key','deny',{}),('unexpected_attribute','deny',record(unexpected=1)),
      ('invalid_type','deny',record(approved=True)),('unknown_status','deny',record(origin_trusted=2))]
    for id,y,r in cases+uncased+malformed:
        m=[]
        decision=simulate_gateway(r,lambda:m.append('synthetic_mock'))
        if decision!=y or bool(m)!=(y=='allow') or len(m)>1:
            raise RuntimeError('mock access ordering failed: '+id)
        counts['allow_calls' if m else 'blocked_calls']+=1
    result={'metadata':{'scope':'synthetic structured access metadata only','source_sha256':before,
      'model_allowed_to_grant_access':False,'deployable':False,'notes':['synthetic_stress labels derive from hard policy; score is a consistency check not independent ground truth','fixed examples hand-labeled separate from train','no credential values, network calls, real data access, or GPU']},
      'feature_keys':KEYS,'class_order':V,'weights':{'linear':base,'interactions':combo},
      'evaluation':suites,'mock_gateway':counts,'fixed_holdout_labels':[(id,y,r) for id,y,r in cases]}
    print(json.dumps({'event':'gateway_mock_check',**counts,'malformed':len(malformed)}))
    Path(sys.argv[1]).write_text(json.dumps(result,indent=2)+'\n')
if __name__=='__main__':main()
