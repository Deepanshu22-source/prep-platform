import os
import shutil
import json
import re
import glob

SCRAPER_DIR = '/Users/deepanshugupta/.gemini/antigravity/scratch/auto-scraper-app/pyq_exports'
SCRAPER_DIAGRAMS = '/Users/deepanshugupta/.gemini/antigravity/scratch/auto-scraper-app/static/diagrams'
TARGET_BASE = '/Users/deepanshugupta/Desktop/PrepPlatform/03_Official_PYQ_Archive'
WEB_DIAGRAMS = '/Users/deepanshugupta/.gemini/antigravity/scratch/prep_platform/public/diagrams'

os.makedirs(WEB_DIAGRAMS, exist_ok=True)

def clean_title(title):
    t = title
    for word in ['Official Paper', 'Official paper', 'Memory Based Paper', 'Memory Based Test',
                 'Memory Based', 'Previous Year Paper', 'Paper', 'Held on', 'Held On', 'Held']:
        t = re.sub(rf'\b{word}\b', '', t, flags=re.I)
    t = re.sub(r'[\(\):_,\-\[\]]', ' ', t)
    t = re.sub(r'\bRRB\b', '', t, flags=re.I)
    t = re.sub(r'\bNTPC\b', '', t, flags=re.I)
    t = re.sub(r'\bCBT[\s\-_]?[I1]\b', '', t, flags=re.I)
    t = re.sub(r'\bCBT[\s\-_]?[2II]\b', '', t, flags=re.I)
    t = re.sub(r'\b(UG|Undergraduate)\b', '', t, flags=re.I)
    t = re.sub(r'\b(Graduate Level|Graduate)\b', '', t, flags=re.I)
    t = re.sub(r'\bLevel[\s\-_]?\d\b', '', t, flags=re.I)
    t = re.sub(r'\bClerk\b', '', t, flags=re.I)
    t = re.sub(r'\bMains\b', '', t, flags=re.I)
    t = re.sub(r'\bPrelims\b', '', t, flags=re.I)
    t = re.sub(r'\bOffice Assistant\b', '', t, flags=re.I)
    t = re.sub(r'\bIBPS\b', '', t, flags=re.I)
    t = re.sub(r'\s+', '_', t).strip('_')
    return t

def mirror_diagrams(data):
    count = 0
    for q in data:
        imgs = []
        if q.get('image'): imgs.append(q['image'])
        if q.get('images'): imgs.extend(q['images'])
        for img in imgs:
            if not img: continue
            fname = os.path.basename(img)
            src = os.path.join(SCRAPER_DIAGRAMS, fname)
            dest = os.path.join(WEB_DIAGRAMS, fname)
            if os.path.exists(src) and not os.path.exists(dest):
                shutil.copy2(src, dest)
                count += 1
    return count

# ============================================================
# PART 1: RRB NTPC — Re-run the full arrange (handles new CBT 1 + brand new CBT 2 Level files)
# ============================================================
print('='*70)
print('🚆 PART 1: RRB NTPC — FULL FINDER ORGANIZATION')
print('='*70)

# Wipe existing NTPC Finder folders to rebuild cleanly with all 305 files
for folder in ['RRB_NTPC_Graduate', 'RRB_NTPC_Undergraduate']:
    target = os.path.join(TARGET_BASE, 'Railways', folder)
    if os.path.exists(target):
        shutil.rmtree(target)

ntpc_files = sorted(glob.glob(os.path.join(SCRAPER_DIR, '*NTPC*.json')))
ntpc_counts = {
    'Graduate_CBT1': 0, 'Graduate_CBT2': 0,
    'Undergraduate_CBT1': 0, 'Undergraduate_CBT2': 0,
}
total_diagrams = 0

for src_path in ntpc_files:
    fname = os.path.basename(src_path)
    with open(src_path, 'r', encoding='utf-8') as fp:
        data = json.load(fp)
    
    first_q = data[0] if isinstance(data, list) and len(data) > 0 else {}
    year = str(first_q.get('year', 'Unknown'))
    title = first_q.get('test_title', fname)
    cleaned = clean_title(title)
    
    # Determine level/type
    level_match = re.search(r'Level[\s_\-]?(\d+)', fname, re.I)
    is_ug = '_UG_' in fname or 'Undergraduate' in fname
    is_grad = '_Graduate_' in fname or 'Graduate Level' in fname
    
    targets = []  # list of (folder_path, dest_prefix, count_key)
    
    if level_match:
        lvl = int(level_match.group(1))
        if lvl in [2, 3]:
            # Undergraduate CBT 2
            dest_dir = os.path.join(TARGET_BASE, 'Railways', 'RRB_NTPC_Undergraduate', 'CBT_2', f'Level_{lvl}', f'{year}_Paper')
            targets.append((dest_dir, f'RRB_NTPC_UG_CBT2_Level{lvl}_{year}_{cleaned}.json', 'Undergraduate_CBT2'))
        elif lvl in [4, 5, 6]:
            # Graduate CBT 2
            dest_dir = os.path.join(TARGET_BASE, 'Railways', 'RRB_NTPC_Graduate', 'CBT_2', f'Level_{lvl}', f'{year}_Paper')
            targets.append((dest_dir, f'RRB_NTPC_Grad_CBT2_Level{lvl}_{year}_{cleaned}.json', 'Graduate_CBT2'))
    elif is_ug:
        dest_dir = os.path.join(TARGET_BASE, 'Railways', 'RRB_NTPC_Undergraduate', 'CBT_1', f'{year}_Paper')
        targets.append((dest_dir, f'RRB_NTPC_UG_CBT1_{year}_{cleaned}.json', 'Undergraduate_CBT1'))
    elif is_grad:
        dest_dir = os.path.join(TARGET_BASE, 'Railways', 'RRB_NTPC_Graduate', 'CBT_1', f'{year}_Paper')
        targets.append((dest_dir, f'RRB_NTPC_Grad_CBT1_{year}_{cleaned}.json', 'Graduate_CBT1'))
    else:
        # Common CEN 01/2019 — goes to BOTH
        dest_dir_g = os.path.join(TARGET_BASE, 'Railways', 'RRB_NTPC_Graduate', 'CBT_1', f'{year}_Paper')
        targets.append((dest_dir_g, f'RRB_NTPC_Grad_CBT1_{year}_{cleaned}.json', 'Graduate_CBT1'))
        dest_dir_u = os.path.join(TARGET_BASE, 'Railways', 'RRB_NTPC_Undergraduate', 'CBT_1', f'{year}_Paper')
        targets.append((dest_dir_u, f'RRB_NTPC_UG_CBT1_{year}_{cleaned}.json', 'Undergraduate_CBT1'))
    
    for dest_dir, dest_filename, count_key in targets:
        os.makedirs(dest_dir, exist_ok=True)
        dest_path = os.path.join(dest_dir, dest_filename)
        shutil.copy2(src_path, dest_path)
        ntpc_counts[count_key] += 1
    
    total_diagrams += mirror_diagrams(data)

print('\n✅ RRB NTPC Finder Organization Complete:')
for k, v in ntpc_counts.items():
    print(f'  • {k.ljust(25)}: {v} papers')
print(f'  • Total Paper Files       : {sum(ntpc_counts.values())}')
print(f'  • Diagrams Mirrored       : {total_diagrams}')

# ============================================================
# PART 2: RRB CLERK — Organize 37 papers into Finder
# ============================================================
print('\n' + '='*70)
print('🏦 PART 2: RRB CLERK (OFFICE ASSISTANT) — FINDER ORGANIZATION')
print('='*70)

rrb_clerk_files = sorted(
    glob.glob(os.path.join(SCRAPER_DIR, '*RRB Clerk*.json')) +
    glob.glob(os.path.join(SCRAPER_DIR, '*RRB Office Assistant*.json'))
)

clerk_counts = {'RRB_Clerk_Prelims': 0, 'RRB_Clerk_Mains': 0}

for src_path in rrb_clerk_files:
    fname = os.path.basename(src_path)
    with open(src_path, 'r', encoding='utf-8') as fp:
        data = json.load(fp)
    
    first_q = data[0] if isinstance(data, list) and len(data) > 0 else {}
    year = str(first_q.get('year', 'Unknown'))
    title = first_q.get('test_title', fname)
    tier = 'Mains' if 'mains' in fname.lower() else 'Prelims'
    
    # Clean title for RRB Clerk
    t = title
    for word in ['Memory Based Paper', 'Memory Based Test', 'Memory Based', 'Paper',
                 'Official Paper', 'Held on', 'Held On', 'Held']:
        t = re.sub(rf'\b{word}\b', '', t, flags=re.I)
    t = re.sub(r'[\(\):_,\-\[\]]', ' ', t)
    t = re.sub(r'RRB (Clerk|Office Assistant)\s*(Prelims|Mains)?', '', t, flags=re.I)
    t = re.sub(r'IBPS RRB (Clerk|Office Assistant)', '', t, flags=re.I)
    t = re.sub(r'\s+', '_', t).strip('_')
    
    folder_name = f'RRB_Clerk_{tier}'
    dest_dir = os.path.join(TARGET_BASE, 'Banking', folder_name, f'{year}_Paper')
    os.makedirs(dest_dir, exist_ok=True)
    
    dest_filename = f'RRB_Clerk_{tier}_{year}_{t}.json'
    dest_path = os.path.join(dest_dir, dest_filename)
    
    shutil.copy2(src_path, dest_path)
    clerk_counts[folder_name] += 1
    
    total_diagrams += mirror_diagrams(data)

print('\n✅ RRB Clerk Finder Organization Complete:')
for k, v in clerk_counts.items():
    print(f'  • {k.ljust(25)}: {v} papers')
print(f'  • Total Paper Files       : {sum(clerk_counts.values())}')

# ============================================================
# FINAL SUMMARY
# ============================================================
grand_total = sum(ntpc_counts.values()) + sum(clerk_counts.values())
print('\n' + '='*70)
print(f'🎉 GRAND TOTAL: {grand_total} paper files organized in Finder')
print(f'   Total diagrams mirrored: {total_diagrams}')
print('='*70)
