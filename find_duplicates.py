import os
import re

def find_duplicate_react_imports(start_dir):
    results = []
    # Match "import ... from 'react'" or "import ... from \"react\""
    # Handling possible multiline or other variations
    react_import_pattern = re.compile(r"import\s+.*?\s+from\s+['\"]react['\"]", re.DOTALL)
    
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
                        content = f.read()
                        matches = react_import_pattern.findall(content)
                        if len(matches) > 1:
                            # Re-run to get line numbers
                            f.seek(0)
                            lines = f.readlines()
                            line_nums = []
                            for i, line in enumerate(lines):
                                if "from 'react'" in line or 'from "react"' in line:
                                    line_nums.append(i + 1)
                            results.append((path, line_nums))
                except Exception:
                    pass
    return results

if __name__ == "__main__":
    base_dir = r"c:\Users\Windows-10\OneDrive\Desktop\IMS SAAS\ims-platform\frontend"
    duplicates = find_duplicate_react_imports(base_dir)
    if duplicates:
        print("Files with multiple React imports:")
        for path, lines in duplicates:
            print(f"{path}: lines {lines}")
    else:
        print("No files with duplicate React imports found.")
