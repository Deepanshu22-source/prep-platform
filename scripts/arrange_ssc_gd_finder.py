import os
import shutil
import glob
import json
import re

EXPORTS_DIR = "/Users/deepanshugupta/.gemini/antigravity/scratch/auto-scraper-app/pyq_exports"
FINDER_TARGET = "/Users/deepanshugupta/Desktop/PrepPlatform/03_Official_PYQ_Archive/SSC/SSC_GD"
SCRAPER_STATIC_DIR = "/Users/deepanshugupta/.gemini/antigravity/scratch/auto-scraper-app/static/diagrams"
WEBAPP_DIAGRAMS_DIR = "/Users/deepanshugupta/.gemini/antigravity/scratch/prep_platform/public/diagrams"

def parse_gd_paper(test_title, filename):
    m = re.search(r'Held\s+On\s*:?\s*([0-9]{1,2}[a-zA-Z]*\s+[A-Za-z]+,?\s*([0-9]{4}))(?:\s*Shift\s*([0-9]))?', test_title, re.IGNORECASE)
    if m:
        held_date = m.group(1).replace(',', '').strip()
        held_year = m.group(2)
        shift_num = m.group(3)
        date_clean = re.sub(r'\s+', '_', held_date)
        shift_str = f"_Shift{shift_num}" if shift_num else ""
        
        if held_year in ["2022", "2023"]:
            folder = "2022-23_Paper"
        else:
            folder = f"{held_year}_Paper"
            
        clean_name = f"SSC_GD_{held_year}_Held_{date_clean}{shift_str}.json"
        return folder, clean_name
        
    safe_name = re.sub(r'[^a-zA-Z0-9_\-]', '_', os.path.splitext(filename)[0])
    return "2024_Paper", f"{safe_name}.json"

def mirror_diagrams():
    if not os.path.exists(SCRAPER_STATIC_DIR):
        return 0
    os.makedirs(WEBAPP_DIAGRAMS_DIR, exist_ok=True)
    count = 0
    for img_file in os.listdir(SCRAPER_STATIC_DIR):
        if img_file.lower().endswith(('.png', '.jpg', '.jpeg', '.svg', '.webp')):
            src = os.path.join(SCRAPER_STATIC_DIR, img_file)
            dst = os.path.join(WEBAPP_DIAGRAMS_DIR, img_file)
            if not os.path.exists(dst):
                shutil.copy2(src, dst)
                count += 1
    return count

def main():
    print("==================================================")
    print("📂 ARRANGING SSC GD CONSTABLE IN FINDER WORKSPACE")
    print("==================================================")

    os.makedirs(FINDER_TARGET, exist_ok=True)
    folders = ["2019_Paper", "2021_Paper", "2022-23_Paper", "2024_Paper", "2025_Paper", "2026_Paper"]
    for fldr in folders:
        os.makedirs(os.path.join(FINDER_TARGET, fldr), exist_ok=True)

    all_files = glob.glob(os.path.join(EXPORTS_DIR, "*GD*")) + \
                glob.glob(os.path.join(EXPORTS_DIR, "*gd*"))
    
    all_files = sorted(list(set(all_files)))

    if not all_files:
        print(f"⚠️  No SSC GD export files found in {EXPORTS_DIR}.")
        return

    print(f"🔍 Found {len(all_files)} raw SSC GD export files to organize.\n")
    
    seen_destinations = set()
    arranged_stats = {f: 0 for f in folders}

    for src_file in all_files:
        filename = os.path.basename(src_file)
        try:
            with open(src_file, "r", encoding="utf-8") as f:
                data = json.load(f)
            
            test_title = filename
            if isinstance(data, list) and len(data) > 0:
                test_title = data[0].get("test_title", filename)
            elif isinstance(data, dict):
                test_title = data.get("test_title", filename)

            folder, clean_name = parse_gd_paper(test_title, filename)
            dst_folder = os.path.join(FINDER_TARGET, folder)
            os.makedirs(dst_folder, exist_ok=True)

            dst_file = os.path.join(dst_folder, clean_name)
            shutil.copy2(src_file, dst_file)
            
            if dst_file not in seen_destinations:
                seen_destinations.add(dst_file)
                arranged_stats[folder] = arranged_stats.get(folder, 0) + 1
                print(f"  ✅ {folder}/{clean_name}")

        except Exception as e:
            print(f"  ❌ Error processing {filename}: {e}")

    # Mirror diagrams
    copied_diagrams = mirror_diagrams()
    print(f"\n🖼️  Mirrored {copied_diagrams} new diagram images to Next.js public directory.")

    print("\n" + "=" * 50)
    print("🎉 ARRANGEMENT SUMMARY IN FINDER WORKSPACE")
    print("=" * 50)
    for folder, count in sorted(arranged_stats.items()):
        print(f" • SSC GD {folder.ljust(16)} : {count:3} unique official CBT papers")
    print("-" * 50)
    print(f"👉 Total Unique Papers Arranged: {len(seen_destinations)}")
    print(f"👉 Target Location: {FINDER_TARGET}")

if __name__ == "__main__":
    main()
