"""Best-effort recovery on cache eviction. The planner verifies every restored pack."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

FILES = ('bake.json', 'pack0.bin.gz', 'pack1.bin.gz', 'landscape-outline.bin.gz')


def restore(root, catalog):
    count = 0
    for site in catalog:
        if not site['id'].startswith('L'):
            continue
        folder = Path(site['path']) / 'view'
        src = root / folder
        if not all((src / name).is_file() for name in FILES):
            continue
        folder.mkdir(parents=True, exist_ok=True)
        for name in FILES:
            shutil.copyfile(src / name, folder / name)
        count += 1
    return count


def recover():
    repo = os.environ['GITHUB_REPOSITORY']
    runs = json.loads(subprocess.check_output([
        'gh', 'api', f'repos/{repo}/actions/workflows/preview.yml/runs'
        '?branch=main&event=workflow_dispatch&status=success&per_page=5',
    ]))['workflow_runs']
    for run in runs:
        if ((run.get('head_repository') or {}).get('full_name') != repo or
                run['head_branch'] != 'main' or run['conclusion'] != 'success'):
            continue
        with tempfile.TemporaryDirectory() as folder:
            result = subprocess.run(['gh', 'run', 'download', str(run['id']), '--repo', repo,
                                     '-n', 'landscape-preview', '-D', folder])
            if result.returncode:
                continue
            count = restore(Path(folder), json.loads(Path('asset/catalog.json').read_text()))
            print(f"Recovered {count} candidates from run {run['id']}")
            return
    print('No previous preview available.')


if __name__ == '__main__':
    try:
        recover()
    except (subprocess.CalledProcessError, OSError, ValueError, KeyError) as error:
        print(f'Preview recovery unavailable, continuing with validation: {error}')
