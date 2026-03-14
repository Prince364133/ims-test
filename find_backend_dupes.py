import os
import re

def find_duplicate_declarations(start_dir):
    results = []
    # Match "const X =" or "let X =" or "var X =" or "function X("
    # This is a bit noisy, but we can look for high-count names in the same file.
    decl_pattern = re.compile(r"(?:const|let|var|function)\s+([a-zA-Z0-9_$]+)")
    
    for root, dirs, files in os.walk(start_dir):
        if 'node_modules' in dirs:
            dirs.remove('node_modules')
            
        for file in files:
            if file.endswith('.js'):
                path = os.path.join(root, file)
                try:
                    with open(path, 'r', encoding='utf-8') as f:
                        lines = f.readlines()
                        decls = {}
                        for i, line in enumerate(lines):
                            matches = decl_pattern.findall(line)
                            for m in matches:
                                if m not in decls: decls[m] = []
                                decls[m].append(i + 1)
                        
                        dupes = {name: nums for name, nums in decls.items() if len(nums) > 1}
                        if dupes:
                            # Filter out common names that might be shadowed legitimately or exported/imported separately
                            # But in one file, multiple top-level consts with same name is an error.
                            # For now, let's just report ones with many hits or obvious duplicates.
                            results.append((path, dupes))
                except Exception:
                    pass
    return results

if __name__ == "__main__":
    base_dir = r"c:\Users\Windows-10\OneDrive\Desktop\IMS SAAS\ims-platform\backend"
    duplicates = find_duplicate_declarations(base_dir)
    if duplicates:
        print("Potential duplicate declarations in backend:")
        for path, dupes in duplicates:
            print(f"{path}: {dupes}")
    else:
        print("No duplicate declarations found in backend.")
