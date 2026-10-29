import os
import shutil
import json
import re
import glob

SCRAPER_DIR = '/Users/deepanshugupta/.gemini/antigravity/scratch/auto-scraper-app/pyq_exports'
SCRAPER_DIAGRAMS = '/Users/deepanshugupta/.gemini/antigravity/scratch/auto-scraper-app/static/diagrams'
TARGET_BASE = '/Users/deepanshugupta/Desktop/PrepPlatform/03_Official_PYQ_Archive/Banking'
WEB_DIAGRAMS = '/Users/deepanshugupta/.gemini/antigravity/scratch/prep_platform/public/diagrams'

os.makedirs(TARGET_BASE, exist_ok=True)
os.makedirs(WEB_DIAGRAMS, exist_ok=True)

files = sorted(glob.glob(os.path.join(SCRAPER_DIR, '*RRB*.json')))

def clean_name(title, tier, year):
    t = title.replace('Memory Based Paper', '').replace('Memory Based Test', '').replace('Memory Based', '').replace('Paper', '').strip()
    t = re.sub(r'[\(\):_,\-\[\]]', ' ', t)
    t = re.sub(r'\s+', ' ', t).strip()
    t = re.sub(r'RRB (PO|Officer Scale-I|Officer Scale - 1|Officer Scale - 7|Officer Scale)', '', t, flags=re.I).strip()
    t = re.sub(r'IBPS RRB Officer Scale - 1', '', t, flags=re.I).strip()
    t = re.sub(r'IBPS RRB Officer Scale - 7', '', t, flags=re.I).strip()
    t = re.sub(r'Held (on|On)', '', t, flags=re.I).strip()
    t = re.sub(r'\b(Prelims|Mains)\b', '', t, flags=re.I).strip()
    t = re.sub(r'\s+', '_', t).strip('_')
    return f'RRB_PO_{tier}_{year}_{t}.json'

counts = {
    'RRB_PO_Prelims': 0,
    'RRB_PO_Mains': 0,
}
diagrams_copied = 0

for src_path in files:
    f = os.path.basename(src_path)
    with open(src_path, 'r', encoding='utf-8') as fp:
        data = json.load(fp)
    
    first_q = data[0] if isinstance(data, list) and len(data) > 0 else {}
    tier = 'Mains' if 'mains' in f.lower() else 'Prelims'
    year = str(first_q.get('year', 'Unknown'))
    title = first_q.get('test_title', f)
    
    folder_name = f'RRB_PO_{tier}'
    dest_dir = os.path.join(TARGET_BASE, folder_name, f'{year}_Paper')
    os.makedirs(dest_dir, exist_ok=True)
    
    dest_filename = clean_name(title, tier, year)
    dest_path = os.path.join(dest_dir, dest_filename)
    
    shutil.copy2(src_path, dest_path)
    counts[folder_name] += 1
        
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
            fname = os.path.basename(img)
            diag_src = os.path.join(SCRAPER_DIAGRAMS, fname)
            diag_dest = os.path.join(WEB_DIAGRAMS, fname)
            if os.path.exists(diag_src) and not os.path.exists(diag_dest):
                shutil.copy2(diag_src, diag_dest)
                diagrams_copied += 1

print("✅ Finder Organization Complete:")
for k, v in counts.items():
    print(f"  • {k.ljust(20)}: {v} papers")
print(f"  • Total Papers Copied: {sum(counts.values())} (Target: 35)")
print(f"  • New Diagrams Mirrored: {diagrams_copied}")
