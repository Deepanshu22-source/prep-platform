import os
import shutil
import json
import re

SCRAPER_DIR = '/Users/deepanshugupta/.gemini/antigravity/scratch/auto-scraper-app/pyq_exports'
SCRAPER_DIAGRAMS = '/Users/deepanshugupta/.gemini/antigravity/scratch/auto-scraper-app/static/diagrams'
TARGET_BASE = '/Users/deepanshugupta/Desktop/PrepPlatform/03_Official_PYQ_Archive/Banking'
WEB_DIAGRAMS = '/Users/deepanshugupta/.gemini/antigravity/scratch/prep_platform/public/diagrams'

os.makedirs(TARGET_BASE, exist_ok=True)
os.makedirs(WEB_DIAGRAMS, exist_ok=True)

files = sorted([f for f in os.listdir(SCRAPER_DIR) if 'IBPS PO' in f or 'SBI Clerk' in f])

def clean_name(title, exam_prefix, tier, year):
    t = title.replace('Memory Based Paper', '').replace('Memory Based Test', '').replace('Memory Based', '').replace('Paper', '').strip()
    t = re.sub(r'[\(\):_,\-\[\]]', ' ', t)
    t = re.sub(r'\s+', ' ', t).strip()
    t = re.sub(r'(IBPS|SBI)\s+(PO|Clerk)\s+(Prelims|Mains)', '', t, flags=re.I).strip()
    t = re.sub(r'Held (on|On)', '', t, flags=re.I).strip()
    t = re.sub(r'\s+', '_', t).strip('_')
    return f'{exam_prefix}_{tier}_{year}_{t}.json'

counts = {
    'IBPS_PO_Prelims': 0,
    'IBPS_PO_Mains': 0,
    'SBI_Clerk_Prelims': 0,
    'SBI_Clerk_Mains': 0,
}
diagrams_copied = 0

for f in files:
    src_path = os.path.join(SCRAPER_DIR, f)
    with open(src_path, 'r', encoding='utf-8') as fp:
        data = json.load(fp)
    
    first_q = data[0] if isinstance(data, list) and len(data) > 0 else {}
    exam_prefix = 'IBPS_PO' if 'IBPS PO' in f else 'SBI_Clerk'
    tier = 'Prelims' if 'prelims' in f.lower() else 'Mains'
    year = str(first_q.get('year', 'Unknown'))
    title = first_q.get('test_title', f)
    
    folder_name = f'{exam_prefix}_{tier}'
    dest_dir = os.path.join(TARGET_BASE, folder_name, f'{year}_Paper')
    os.makedirs(dest_dir, exist_ok=True)
    
    dest_filename = clean_name(title, exam_prefix, tier, year)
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
print(f"  • Total Papers Copied: {sum(counts.values())} (Target: 68)")
print(f"  • New Diagrams Mirrored: {diagrams_copied}")
