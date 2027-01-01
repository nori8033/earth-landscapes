"""Best-effort recovery on cache eviction. The planner verifies every restored pack."""
from http.client import HTTPException
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
from urllib.parse import quote
from urllib.request import Request, urlopen

FILES = ('bake.json', 'pack0.bin.gz', 'pack1.bin.gz', 'landscape-outline.bin.gz')


def complete(folder):
    return all((folder / name).is_file() for name in FILES)


def fetch(base, folders):
    """The published demo holds the same files, and they do not expire."""
    count = 0
    for folder in folders:
        try:
            bodies = []
            for name in FILES:
                url = f'{base}/{quote(folder.as_posix())}/{name}'
                # The demo's host turns away urllib's default agent.
                with urlopen(Request(url, headers={'User-Agent': 'earth-landscapes'}), timeout=30) as response:
                    bodies.append(response.read())
        except (OSError, HTTPException) as error:
            print(f'Not on the demo: {folder.as_posix()} ({error})')
            continue
        folder.mkdir(parents=True, exist_ok=True)
        for name, body in zip(FILES, bodies):
            (folder / name).write_bytes(body)
        count += 1
    return count


def restore(root, folders):
    count = 0
    for folder in folders:
        src = root / folder
        if not complete(src):
            continue
        folder.mkdir(parents=True, exist_ok=True)
        for name in FILES:
            shutil.copyfile(src / name, folder / name)
        count += 1
    return count


def from_preview(folders):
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
            count = restore(Path(folder), folders)
            print(f"Recovered {count} candidates from run {run['id']}")
            return
    print('No previous preview available.')


def recover():
    catalog = json.loads(Path('asset/catalog.json').read_text(encoding='utf-8'))
    folders = [Path(site['path']) / 'view' for site in catalog if site['id'].startswith('L')]
    # The demo first: a preview can be older than what was last published.
    demo = os.environ.get('DEMO_SITE')
    if demo:
        print(f'Recovered {fetch(demo, folders)} candidates from {demo}')
    rest = [folder for folder in folders if not complete(folder)]
    if rest:
        from_preview(rest)


if __name__ == '__main__':
    try:
        recover()
    except (subprocess.CalledProcessError, OSError, ValueError, KeyError) as error:
        print(f'Recovery unavailable, continuing with validation: {error}')
