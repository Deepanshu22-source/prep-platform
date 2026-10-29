import os
import shutil
import json
import re
import glob

SCRAPER_DIR = '/Users/deepanshugupta/.gemini/antigravity/scratch/auto-scraper-app/pyq_exports'
SCRAPER_DIAGRAMS = '/Users/deepanshugupta/.gemini/antigravity/scratch/auto-scraper-app/static/diagrams'
TARGET_BASE = '/Users/deepanshugupta/Desktop/PrepPlatform/03_Official_PYQ_Archive/Railways'
WEB_DIAGRAMS = '/Users/deepanshugupta/.gemini/antigravity/scratch/prep_platform/public/diagrams'

os.makedirs(TARGET_BASE, exist_ok=True)
os.makedirs(WEB_DIAGRAMS, exist_ok=True)

files = sorted(glob.glob(os.path.join(SCRAPER_DIR, '*NTPC*.json')))

def clean_title(title, year):
    t = title
    for word in ['Official Paper', 'Memory Based Paper', 'Memory Based Test', 'Memory Based', 'Paper', 'Held on', 'Held On', 'Held']:
        t = re.sub(rf'\b{word}\b', '', t, flags=re.I)
    t = re.sub(r'[\(\):_,\-\[\]]', ' ', t)
    t = re.sub(r'\bRRB\b', '', t, flags=re.I)
    t = re.sub(r'\bNTPC\b', '', t, flags=re.I)
    t = re.sub(r'\bCBT[\s\-_]?[I1]\b', '', t, flags=re.I)
    t = re.sub(r'\b(UG|Undergraduate)\b', '', t, flags=re.I)
    t = re.sub(r'\b(Graduate Level|Graduate)\b', '', t, flags=re.I)
    t = re.sub(r'\s+', '_', t).strip('_')
    return t

counts = {
    'Graduate_CBT1': 0,
    'Undergraduate_CBT1': 0,
}
diagrams_copied = 0

for src_path in files:
    fname = os.path.basename(src_path)
    with open(src_path, 'r', encoding='utf-8') as fp:
        data = json.load(fp)
    
    first_q = data[0] if isinstance(data, list) and len(data) > 0 else {}
    year = str(first_q.get('year', 'Unknown'))
    title = first_q.get('test_title', fname)
    cleaned = clean_title(title, year)
    
    is_ug = '_UG_' in fname or 'Undergraduate' in fname
    is_grad = '_Graduate_' in fname or 'Graduate Level' in fname
    is_common = not is_ug and not is_grad
    
    targets = []
    if is_common:
        # Common 2020-2021 CEN 01/2019 goes to both
        targets.append(('RRB_NTPC_Graduate', 'Graduate', 'Graduate_CBT1'))
        targets.append(('RRB_NTPC_Undergraduate', 'UG', 'Undergraduate_CBT1'))
    elif is_grad:
        targets.append(('RRB_NTPC_Graduate', 'Graduate', 'Graduate_CBT1'))
    elif is_ug:
        targets.append(('RRB_NTPC_Undergraduate', 'UG', 'Undergraduate_CBT1'))
        
    for folder_prefix, label, count_key in targets:
        dest_dir = os.path.join(TARGET_BASE, folder_prefix, 'CBT_1', f'{year}_Paper')
        os.makedirs(dest_dir, exist_ok=True)
        
        dest_filename = f'RRB_NTPC_{label}_CBT1_{year}_{cleaned}.json'
        dest_path = os.path.join(dest_dir, dest_filename)
        shutil.copy2(src_path, dest_path)
        counts[count_key] += 1
        
    # Check for diagrams
    for q in data:
        img_candidates = []
        if q.get('image'):
            img_candidates.append(q['image'])
        if q.get('images'):
            img_candidates.extend(q['images'])
            
        for img in img_candidates:
            if not img:
                continue
            diag_fname = os.path.basename(img)
            diag_src = os.path.join(SCRAPER_DIAGRAMS, diag_fname)
            diag_dest = os.path.join(WEB_DIAGRAMS, diag_fname)
            if os.path.exists(diag_src) and not os.path.exists(diag_dest):
                shutil.copy2(diag_src, diag_dest)
                diagrams_copied += 1

print("✅ RRB NTPC Finder Organization Complete:")
print(f"  • Graduate CBT 1 Papers      : {counts['Graduate_CBT1']} papers (119 Common + 66 Graduate)")
print(f"  • Undergraduate CBT 1 Papers : {counts['Undergraduate_CBT1']} papers (119 Common + 89 UG)")
print(f"  • Total Paper Files Created  : {sum(counts.values())}")
print(f"  • New Diagrams Mirrored      : {diagrams_copied}")
