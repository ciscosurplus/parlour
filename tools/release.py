"""Operate only the dedicated Parlour inline Dockerfile application."""
import argparse
import base64
import hashlib
import json
import subprocess
import urllib.error
import urllib.request

APP = 'jadbg8glytterez3b0pllaa7'
DOMAIN = 'https://parlour.ngnc.net'
def run(*args):
    return subprocess.check_output(args)

parser = argparse.ArgumentParser()
parser.add_argument('action',choices=['media-stage','media-send','deploy','restart'])
parser.add_argument('revision', nargs='?', default='origin/main')
args = parser.parse_args()
context = next(i for i in json.load(open(run('coolify','config').decode().strip().splitlines()[-1]))['instances'] if i['name']=='dev')
url = context['fqdn'].rstrip('/')+'/api/v1/'
path = 'applications/'+APP

def request(endpoint,data=None,method='GET'):
    req = urllib.request.Request(url+endpoint,headers={'Authorization':'Bearer '+context['token'],'Content-Type':'application/json','User-Agent':'coolify-cli'}, data=json.dumps(data).encode() if data else None, method=method)
    try:
        with urllib.request.urlopen(req, timeout=120) as response:
            return json.load(response)
    except urllib.error.HTTPError as exc:
        raise SystemExit(f'Coolify HTTP {exc.code}. Check application status before retrying.') from None

app = request(path)
if app['name']!='parlour' or app['fqdn']!=DOMAIN or app['settings']['is_auto_deploy_enabled']:
    raise SystemExit('Check the application and disable automatic deployment first.')
if args.action=='restart':
    request(path+'/restart',{},'POST')
    print('Restart requested');raise SystemExit()
subprocess.run(['git','fetch','origin','main'],check=True)
sha = run('git','rev-parse','--verify',args.revision+'^{commit}').decode().strip()
subprocess.run(['git','merge-base','--is-ancestor',sha,'origin/main'], check=True)
# Only tracked inputs, never a checkout, credentials or .git.
media = run('git','archive','--format=tar.gz','--mtime=2026-01-01T00:00:00Z',sha+':public')
digest = hashlib.sha256(media).hexdigest()
asset = DOMAIN+'/film/'+digest+'.tgz'
if args.action=='media-send':
    req=urllib.request.Request(asset,data=media,method='PUT',headers={'Content-Type':'application/octet-stream','User-Agent':'Parlour-release'})
    with urllib.request.urlopen(req,timeout=120) as reply:
        print("Media receipt",reply.status)
    raise SystemExit()
if args.action=='media-stage':
    js=base64.b64encode(open('tools/media-stage.mjs','rb').read()).decode()
    dockerfile=f"""FROM node:24-alpine
WORKDIR /app
RUN echo {js} | base64 -d > stage.mjs
ENV HASH={digest} SIZE={len(media)}
USER node
EXPOSE 3000
CMD ["node","stage.mjs"]
"""
else:
    with urllib.request.urlopen(urllib.request.Request(asset,headers={'User-Agent':'Parlour-release'}),timeout=90) as reply:
        if hashlib.sha256(reply.read()).hexdigest()!=digest:
            raise SystemExit("Unexpected media. No changes made.")
    archive=run('git','archive','--format=tar.gz',sha,'package.json','package-lock.json','tsconfig.json','src','design/theme.css','content')
    payload=base64.b64encode(archive).decode()
    steps=[f'RUN echo {payload[i:i+24000]} >> /tmp/code' for i in range(0,len(payload),24000)]
    steps.extend(['RUN base64 -d /tmp/code | tar -xz && rm /tmp/code',
                  f'ADD {asset} /tmp/media',
                  f'RUN echo "{digest}  /tmp/media" | sha256sum -c - && mkdir public && tar -xzf /tmp/media -C public && mv /tmp/media public/film/{digest}.tgz && chmod 644 public/film/{digest}.tgz'])
    dockerfile=run('git','show',sha+':Dockerfile').decode()
    dockerfile=dockerfile.replace('COPY package*.json ./','\n'.join(steps)).replace('COPY . .\n','').replace('ENV NODE_ENV=production',f'ENV PARLOUR_REVISION={sha} NODE_ENV=production')
request(path,{'dockerfile':base64.b64encode(dockerfile.encode()).decode(),'description':'Parlour '+args.action+' '+sha},'PATCH')
if request(path)['dockerfile'].strip()!=dockerfile.strip():
    raise SystemExit('Coolify did not preserve the build input.')
result=request('deploy',{'uuid':APP},'POST')
print('Requested',args.action,sha,result['deployments'][0]['deployment_uuid'])
