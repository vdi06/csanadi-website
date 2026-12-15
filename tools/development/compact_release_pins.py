"""Compact the trusted local release-pin JS, preserving order and every digest.
Usage: python compact_release_pins.py [--source release-allowlist.js] [--output ...]
Node is used only for the existing trusted local source, never for imported ZIP content.
"""
from pathlib import Path
import argparse, json, re, subprocess, tempfile

def compact(maps):
    pool, lookup, revisions = [], {}, {}
    for name, mapping in maps.items():
        if not re.fullmatch(r'CsanadiReleaseBaseline[0-9]*', name):
            raise ValueError(f'Unexpected baseline name: {name}')
        indices = []
        for path, digest in mapping.items():
            if not isinstance(path, str) or not re.fullmatch(r'[0-9a-f]{64}', digest):
                raise ValueError(f'Invalid SHA-256 entry: {path}')
            pair = (path, digest)
            if pair not in lookup:
                lookup[pair] = len(pool)
                pool.append(pair)
            indices.append(lookup[pair])
        revisions[name] = indices
    dump = lambda value: json.dumps(value, ensure_ascii=False, separators=(',', ':'))
    return ('/* 140: interned immutable release pins. Historical key order and exact SHA-256 values preserved. */\n'
        '(function(root){\nconst pairs='+dump(pool)+';\nconst revisions='+dump(revisions)+';\n'
        'function materialize(indices){return Object.freeze(Object.fromEntries(indices.map(i=>pairs[i])));}\n'
        'for(const [name,indices] of Object.entries(revisions)){Object.defineProperty(root,name,{configurable:true,enumerable:true,get(){const value=materialize(indices);Object.defineProperty(root,name,{value,writable:true,configurable:true,enumerable:true});return value;},set(value){Object.defineProperty(root,name,{value,writable:true,configurable:true,enumerable:true});}});}\n})(globalThis);\n')

def read(source):
    js = "require(process.argv[1]);process.stdout.write(JSON.stringify(Object.fromEntries(Object.keys(globalThis).filter(k=>/^CsanadiReleaseBaseline[0-9]*$/.test(k)).map(k=>[k,globalThis[k]]))))"
    return json.loads(subprocess.check_output(['node','-e',js,str(source.resolve())], text=True))

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source',type=Path,default=Path(__file__).resolve().parents[1]/'release-allowlist.js')
    parser.add_argument('--output',type=Path)
    args=parser.parse_args(); target=args.output or args.source
    maps=read(args.source); content=compact(maps)
    # Verify a temporary output before replacing the original.
    with tempfile.NamedTemporaryFile(suffix='.js',dir=target.parent,delete=False) as tmp:
        candidate=Path(tmp.name);tmp.write(content.encode('utf-8'))
    try:
        restored=read(candidate)
        if json.dumps(maps,ensure_ascii=False)!=json.dumps(restored,ensure_ascii=False):
            raise ValueError('Round-trip mismatch: output rejected')
        candidate.replace(target)
    finally:
        candidate.unlink(missing_ok=True)
    print(f'{len(maps)} baseline maps, {sum(map(len,maps.values()))} entries, {target.stat().st_size} bytes')
if __name__=='__main__':main()
