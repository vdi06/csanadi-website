#!/usr/bin/env python3
"""Lossless coefficient recoding of public SEO JPEGs; dry-run unless --write."""
import argparse, hashlib, json, os, subprocess, tempfile
from pathlib import Path
from PIL import Image
from concurrent.futures import ThreadPoolExecutor

def verify(old,new):
    with Image.open(old) as a, Image.open(new) as b:
        if a.size!=b.size or a.mode!=b.mode or a.quantization!=b.quantization or a.tobytes()!=b.tobytes():return False
        ignored={'progressive','progression'}
        return {k:v for k,v in a.info.items() if k not in ignored}=={k:v for k,v in b.info.items() if k not in ignored}

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('web',type=Path);parser.add_argument('--write',action='store_true');parser.add_argument('--jobs',type=int,default=4);parser.add_argument('--report',type=Path);a=parser.parse_args();assert 1<=a.jobs<=8
    web=a.web.resolve();src=web/'shared/assets/media/seo';assert src.is_dir();files=sorted(src.rglob('*.jpg'))
    with tempfile.TemporaryDirectory() as td:
        binary=Path(td)/'jpeg_opt';subprocess.run(['cc','-O2',str(Path(__file__).with_name('jpeg_opt.c')),'-ljpeg','-o',str(binary)],check=True)
        def process(path):
            original=path.read_bytes();best=original;mode='unchanged'
            with tempfile.TemporaryDirectory(dir=td) as dest:
                for method in ('baseline','progressive'):
                    candidate=Path(dest)/(method+'.jpg');subprocess.run([str(binary),str(path),str(candidate),method],check=True,capture_output=True,timeout=30)
                    if candidate.stat().st_size<len(best) and verify(path,candidate):best=candidate.read_bytes();mode=method
            if a.write and len(best)<len(original):
                with tempfile.NamedTemporaryFile(dir=path.parent,delete=False) as tmp:tmp.write(best);name=tmp.name
                os.chmod(name,path.stat().st_mode & 0o777);os.replace(name,path)
            return {'path':path.relative_to(web).as_posix(),'old':len(original),'new':len(best),'mode':mode,'pixel_and_metadata_equal':True,'old_sha256':hashlib.sha256(original).hexdigest(),'new_sha256':hashlib.sha256(best).hexdigest()}
        with ThreadPoolExecutor(max_workers=a.jobs) as pool:rows=list(pool.map(process,files))
    report={'files':len(rows),'changed':sum(x['mode']!='unchanged' for x in rows),'saved':sum(x['old']-x['new'] for x in rows),'written':a.write,'rows':rows}
    if a.report:a.report.write_text(json.dumps(report,indent=2))
    print({k:v for k,v in report.items() if k!='rows'})
if __name__=='__main__':main()
