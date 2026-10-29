import os
import shutil
import glob

EXPORTS_DIR = "/Users/deepanshugupta/.gemini/antigravity/scratch/auto-scraper-app/pyq_exports"
FINDER_TARGET = "/Users/deepanshugupta/Desktop/PrepPlatform/03_Official_PYQ_Archive/SSC/SSC_CPO_Paper_2"
LEGACY_TARGET = "/Users/deepanshugupta/Downloads/pyqs /ssc cpo pper 2 "

PAPERS_MAP = [
    {
        "pattern": "*CPO 2024 Official Paper-II*",
        "year": "2024",
        "clean_name": "SSC_CPO_2024_Paper2_Held_08_Mar_2025.json"
    },
    {
        "pattern": "*CPO 2023 Official Paper-II*",
        "year": "2023",
        "clean_name": "SSC_CPO_2023_Paper2_Held_08_Jan_2024.json"
    },
    {
        "pattern": "*CPO 2022 Tier-II Official Paper*",
        "year": "2022",
        "clean_name": "SSC_CPO_2022_Paper2_Held_02_May_2023_Shift2.json"
    },
    {
        "pattern": "*CPO Tier-II Previous Year Paper _Held On_ 8th November 2021*",
        "year": "2020",
        "clean_name": "SSC_CPO_2020_Paper2_Held_08_Nov_2021.json"
    },
    {
        "pattern": "*CPO Tier-II Previous Year Paper _Held On_ 26th July 2021*",
        "year": "2019",
        "clean_name": "SSC_CPO_2019_Paper2_Held_26_Jul_2021.json"
    },
    {
        "pattern": "*CPO Tier-II Previous Year Paper _Held On_ 27th September 2019*",
        "year": "2018",
        "clean_name": "SSC_CPO_2018_Paper2_Held_27_Sep_2019.json"
    },
    {
        "pattern": "*CPO Tier-II Previous Year Paper _Held On_ 15th December 2017*",
        "year": "2017",
        "clean_name": "SSC_CPO_2017_Paper2_Held_15_Dec_2017.json"
    }
]

def main():
    print("==================================================")
    print("📂 ARRANGING SSC CPO PAPER 2 IN FINDER WORKSPACE")
    print("==================================================")

    os.makedirs(FINDER_TARGET, exist_ok=True)
    if os.path.exists(LEGACY_TARGET):
        os.makedirs(LEGACY_TARGET, exist_ok=True)

    for p in PAPERS_MAP:
        matches = glob.glob(os.path.join(EXPORTS_DIR, p["pattern"]))
        if not matches:
            print(f"⚠️  No match for pattern: {p['pattern']}")
            continue
        
        src_file = matches[0]
        year_folder = f"{p['year']}_Paper"
        dst_folder = os.path.join(FINDER_TARGET, year_folder)
        os.makedirs(dst_folder, exist_ok=True)

        target_file = os.path.join(dst_folder, p["clean_name"])
        shutil.copy2(src_file, target_file)
        print(f"✅ Arranged: {year_folder}/{p['clean_name']}")

        # Also copy to legacy Downloads folder
        if os.path.exists(LEGACY_TARGET):
            legacy_sub = os.path.join(LEGACY_TARGET, year_folder)
            os.makedirs(legacy_sub, exist_ok=True)
            shutil.copy2(src_file, os.path.join(legacy_sub, p["clean_name"]))

    print("\n🎉 All 7 SSC CPO Paper 2 tests arranged in Finder!")
    print(f"👉 Location: {FINDER_TARGET}")

if __name__ == "__main__":
    main()
