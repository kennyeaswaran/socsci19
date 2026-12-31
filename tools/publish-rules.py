"""Publishes firestore.rules to the class database, putting the instructor's
address in place of INSTRUCTOR_EMAIL (the public file never holds it).
Run by .github/workflows/publish-rules.yml from the repository's top folder.
Needs EMAIL, PROJECT and FIREBASE_RULES_KEY: the JSON key of a service account
with a role holding the firebaserules.* permissions. The key is turned into a
short-lived access token here, with openssl, so the account needs no other role.
With --dry-run it only prints what it would send."""
import base64, json, os, re, subprocess, sys, tempfile, time, urllib.error, urllib.parse, urllib.request

API = os.environ.get('RULES_API', 'https://firebaserules.googleapis.com/v1')  # RULES_API: tests only

def source(email):
    text = open('firestore.rules', encoding='utf-8').read()
    if text.count("'INSTRUCTOR_EMAIL'") != 1:
        sys.exit("firestore.rules should hold 'INSTRUCTOR_EMAIL' exactly once.")
    if not re.fullmatch(r"[^\s'\"\\]+@[^\s'\"\\]+\.[^\s'\"\\]+", email):
        sys.exit('The INSTRUCTOR_EMAIL secret should be just an email address.')
    return text.replace("'INSTRUCTOR_EMAIL'", f"'{email}'")

def call(method, url, token, body):
    req = urllib.request.Request(url, method=method, data=json.dumps(body).encode(),
                                 headers={'Authorization': f'Bearer {token}', 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        sys.exit(f'{method} {url} failed ({e.code}):\n{e.read().decode(errors="replace")}')

def b64(data):
    return base64.urlsafe_b64encode(data).rstrip(b'=').decode()

def access_token(key):
    """A service account's JSON key -> an access token (Google's OAuth JWT-bearer flow)."""
    now = int(time.time())
    head = {'alg': 'RS256', 'typ': 'JWT', 'kid': key['private_key_id']}
    claims = {'iss': key['client_email'], 'scope': 'https://www.googleapis.com/auth/cloud-platform',
              'aud': key.get('token_uri', 'https://oauth2.googleapis.com/token'), 'iat': now, 'exp': now + 600}
    unsigned = f"{b64(json.dumps(head).encode())}.{b64(json.dumps(claims).encode())}"
    with tempfile.NamedTemporaryFile('w', suffix='.pem', delete=False) as f:  # readable by this user only
        f.write(key['private_key']); pem = f.name
    try:
        sig = subprocess.run(['openssl', 'dgst', '-sha256', '-sign', pem], input=unsigned.encode(), capture_output=True, check=True).stdout
    finally:
        os.remove(pem)
    form = urllib.parse.urlencode({'grant_type': 'urn:ietf:params:oauth:grant-type:jwt-bearer', 'assertion': f'{unsigned}.{b64(sig)}'}).encode()
    try:
        with urllib.request.urlopen(urllib.request.Request(claims['aud'], data=form)) as r:
            return json.load(r)['access_token']
    except urllib.error.HTTPError as e:
        sys.exit(f'Signing in with the key failed ({e.code}):\n{e.read().decode(errors="replace")}')

def main():
    project = os.environ.get('PROJECT', 'socsci19-class-tools')
    rules = source(os.environ['EMAIL'].strip())
    ruleset = {'source': {'files': [{'name': 'firestore.rules', 'content': rules}]}}
    release = lambda name: {'release': {'name': f'projects/{project}/releases/cloud.firestore', 'rulesetName': name}}
    if '--dry-run' in sys.argv:
        print(json.dumps({'ruleset': {'source': {'files': [{'name': 'firestore.rules', 'lines': rules.count(chr(10))}]}}, 'release': release('<new ruleset>')}, indent=1))
        return
    token = os.environ.get('TOKEN') or access_token(json.loads(os.environ['FIREBASE_RULES_KEY']))
    # Creating the ruleset checks it: a mistake in the rules stops here, and the live rules stay as they were.
    made = call('POST', f'{API}/projects/{project}/rulesets', token, ruleset)
    call('PATCH', f'{API}/projects/{project}/releases/cloud.firestore', token, release(made['name']))
    print(f"Published {made['name']} to {project}'s Firestore database.")

if __name__ == '__main__':
    main()
