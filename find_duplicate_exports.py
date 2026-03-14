import os
import re

def find_duplicate_exports(start_dir):
    results = []
    # Match "export default function" or "export default class"
    export_pattern = re.compile(r"export\s+default\s+(?:function|class|const|let|var|{)")
    
    for root, dirs, files in os.walk(start_dir):
        if 'node_modules' in dirs:
            dirs.remove('node_modules')
        if '.next' in dirs:
            dirs.remove('.next')
            
        for file in files:
            if file.endswith(('.tsx', '.ts', '.js', '.jsx')):
                path = os.path.join(root, file)
                try:
                    with open(path, 'r', encoding='utf-8') as f:
                        lines = f.readlines()
                        line_nums = []
                        for i, line in enumerate(lines):
                            if export_pattern.search(line):
                                line_nums.append(i + 1)
                        if len(line_nums) > 1:
                            results.append((path, line_nums))
                except Exception:
                    pass
    return results

if __name__ == "__main__":
    base_dir = r"c:\Users\Windows-10\OneDrive\Desktop\IMS SAAS\ims-platform\frontend"
    duplicates = find_duplicate_exports(base_dir)
    if duplicates:
        print("Files with multiple export defaults:")
        for path, lines in duplicates:
            print(f"{path}: lines {lines}")
    else:
        print("No files with duplicate export defaults found.")
