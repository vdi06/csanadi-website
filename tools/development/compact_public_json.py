#!/usr/bin/env python3
"""Lossless, opt-in JSON compaction for the current public data tree.
Run before rebuilding integrity pins. No historical or editor data is altered.
Default is dry-run; --write writes smaller files atomically.
"""
import argparse
import json
from pathlib import Path
from tempfile import NamedTemporaryFile

def unique(pairs):
    out = {}
    for key, value in pairs:
        if key in out:
            raise ValueError(f'Duplicate JSON key: {key}')
        out[key] = value
    return out

def invalid(value):
    raise ValueError(f'Non-finite JSON number: {value}')

def compact(raw):
    obj = json.loads(raw, object_pairs_hook=unique, parse_constant=invalid)
    result = (json.dumps(obj, ensure_ascii=False, separators=(',', ':'), allow_nan=False) + '\n').encode('utf-8')
    if json.loads(result, object_pairs_hook=unique, parse_constant=invalid) != obj:
        raise ValueError('JSON round-trip mismatch')
    return result

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', type=Path, default=Path(__file__).resolve().parents[2])
    parser.add_argument('--write', action='store_true')
    args = parser.parse_args()
    root = args.root.resolve()
    paths = sorted([*(root / 'shared/data').rglob('*.json'), *(root / 'json').glob('*.json')])
    count = before = after = 0
    for path in paths:
        if 'history' in path.relative_to(root).parts or path.is_symlink() or not path.resolve().is_relative_to(root):
            continue
        raw = path.read_bytes()
        packed = compact(raw)
        if len(packed) >= len(raw):
            continue
        count += 1
        before += len(raw)
        after += len(packed)
        if args.write:
            with NamedTemporaryFile(dir=path.parent, delete=False) as file:
                file.write(packed)
                candidate = Path(file.name)
            try:
                candidate.chmod(path.stat().st_mode & 0o777)
                candidate.replace(path)
            finally:
                candidate.unlink(missing_ok=True)
    print(json.dumps({'files': count, 'before': before, 'after': after, 'saved': before-after, 'write': args.write}))

if __name__ == '__main__':
    main()
