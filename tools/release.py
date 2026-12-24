"""Stage Parlour's private GitHub snapshot in the existing Coolify app."""
import argparse
import base64
import json
import subprocess
import urllib.error
import urllib.request

APP = 'jadbg8glytterez3b0pllaa7'
DOMAIN = 'https://parlour.ngnc.net'
def run(*args):
    return subprocess.check_output(args)

parser = argparse.ArgumentParser()
parser.add_argument('revision', nargs='?', default='origin/main')
args = parser.parse_args()
subprocess.run(['git','fetch','origin','main'],check=True)
sha = run('git','rev-parse','--verify',args.revision+'^{commit}').decode().strip()
subprocess.run(['git','merge-base','--is-ancestor',sha,'origin/main'], check=True)
# Only tracked build inputs. Never copy a checkout, credentials or .git.
archive = run('git','archive','--format=tar.gz',sha,'package.json','package-lock.json','tsconfig.json','src','design/theme.css','public','content')
payload = base64.encodebytes(archive).decode()
dockerfile = run('git','show',sha+':Dockerfile').decode()
dockerfile = dockerfile.replace('COPY package*.json ./', "COPY <<'PARLOUR' /tmp/game.b64\n"+payload+"PARLOUR\nRUN base64 -d /tmp/game.b64 | tar -xz && rm /tmp/game.b64").replace('COPY . .\n','').replace('ENV NODE_ENV=production',f'ENV PARLOUR_REVISION={sha} NODE_ENV=production')
context = next(i for i in json.load(open(run('coolify','config').decode().strip()))['instances'] if i['name']=='dev')
url = context['fqdn'].rstrip('/')+'/api/v1/applications/'+APP

def api(data=None):
    req = urllib.request.Request(url,headers={'Authorization':'Bearer '+context['token'],'Content-Type':'application/json','User-Agent':'coolify-cli'}, data=json.dumps(data).encode() if data else None, method='PATCH' if data else 'GET')
    try:
        with urllib.request.urlopen(req, timeout=120) as response:
            return json.load(response)
    except urllib.error.HTTPError as exc:
        raise SystemExit(f'Coolify HTTP {exc.code}. No deployment requested.') from None

app = api()
if app['name']!='parlour' or app['fqdn']!=DOMAIN or app['settings']['is_auto_deploy_enabled']:
    raise SystemExit('Check the application and disable automatic deployment first.')
api({'dockerfile':base64.b64encode(dockerfile.encode()).decode(),'description':'Parlour main '+sha})
if api()['dockerfile'].strip()!=dockerfile.strip():
    raise SystemExit('Coolify did not preserve the build input.')
print('Staged',sha,'for',APP)
