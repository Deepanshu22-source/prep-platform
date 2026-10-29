import os
import shutil
import glob
import json
import re

EXPORTS_DIR = "/Users/deepanshugupta/.gemini/antigravity/scratch/auto-scraper-app/pyq_exports"
FINDER_TARGET = "/Users/deepanshugupta/Desktop/PrepPlatform/03_Official_PYQ_Archive/SSC/SSC_MTS"
SCRAPER_STATIC_DIR = "/Users/deepanshugupta/.gemini/antigravity/scratch/auto-scraper-app/static/diagrams"
WEBAPP_DIAGRAMS_DIR = "/Users/deepanshugupta/.gemini/antigravity/scratch/prep_platform/public/diagrams"

def parse_paper(test_title, filename):
    m = re.search(r'Held\s+On:?\s*([0-9]{1,2}[a-zA-Z]*\s+[A-Za-z]+,?\s*([0-9]{4}))(?:\s*Shift\s*([0-9]))?', test_title, re.IGNORECASE)
    if m:
        held_date = m.group(1).replace(',', '').strip()
        held_year = m.group(2)
        shift_num = m.group(3)
        folder_year = "2025" if held_year == "2026" else held_year
        date_clean = re.sub(r'\s+', '_', held_date)
        shift_str = f"_Shift{shift_num}" if shift_num else ""
        clean_name = f"SSC_MTS_{folder_year}_Held_{date_clean}{shift_str}.json"
        return folder_year, clean_name
    
    # Fallback
    safe_name = re.sub(r'[^a-zA-Z0-9_\-]', '_', os.path.splitext(filename)[0])
    return "2024", f"{safe_name}.json"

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
    print("📂 ARRANGING SSC MTS CBT PAPERS IN FINDER WORKSPACE")
    print("==================================================")

    os.makedirs(FINDER_TARGET, exist_ok=True)
    for y in ["2022", "2023", "2024", "2025"]:
        os.makedirs(os.path.join(FINDER_TARGET, f"{y}_Paper"), exist_ok=True)

    all_files = glob.glob(os.path.join(EXPORTS_DIR, "*MTS*")) + \
                glob.glob(os.path.join(EXPORTS_DIR, "*mts*")) + \
                glob.glob(os.path.join(EXPORTS_DIR, "*Multi*Tasking*"))
    
    all_files = sorted(list(set(all_files)))

    if not all_files:
        print(f"⚠️  No MTS export files found in {EXPORTS_DIR} yet.")
        return

    print(f"🔍 Scanned {len(all_files)} raw export files. Deduplicating & organizing...")
    
    seen_destinations = set()
    arranged_stats = {"2022": 0, "2023": 0, "2024": 0, "2025": 0}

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

            folder_year, clean_name = parse_paper(test_title, filename)
            dst_folder = os.path.join(FINDER_TARGET, f"{folder_year}_Paper")
            os.makedirs(dst_folder, exist_ok=True)

            dst_file = os.path.join(dst_folder, clean_name)

            # Copy latest version
            shutil.copy2(src_file, dst_file)
            
            if dst_file not in seen_destinations:
                seen_destinations.add(dst_file)
                arranged_stats[folder_year] = arranged_stats.get(folder_year, 0) + 1
                print(f"  ✅ {folder_year}_Paper/{clean_name}")

        except Exception as e:
            print(f"  ❌ Error processing {filename}: {e}")

    # Mirror diagrams
    copied_diagrams = mirror_diagrams()
    print(f"\n🖼️  Mirrored {copied_diagrams} new diagram images to Next.js public directory.")

    print("\n" + "=" * 50)
    print("🎉 ARRANGEMENT SUMMARY IN FINDER WORKSPACE")
    print("=" * 50)
    for y, count in sorted(arranged_stats.items()):
        print(f" • SSC MTS {y}_Paper : {count:3} unique official CBT papers")
    print("-" * 50)
    print(f"👉 Total Unique Papers Arranged: {len(seen_destinations)}")
    print(f"👉 Target Location: {FINDER_TARGET}")

if __name__ == "__main__":
    main()
