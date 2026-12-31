"""Publishes firestore.rules to the class database, putting the instructor's
address in place of INSTRUCTOR_EMAIL (the public file never holds it).
Run by .github/workflows/publish-rules.yml (from the repository's top folder); needs TOKEN (a Google access token
for a service account with the Firebase Rules Admin role), EMAIL and PROJECT.
With --dry-run it only prints what it would send."""
import json, os, re, sys, urllib.error, urllib.request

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

def main():
    project = os.environ.get('PROJECT', 'socsci19-class-tools')
    rules = source(os.environ['EMAIL'].strip())
    ruleset = {'source': {'files': [{'name': 'firestore.rules', 'content': rules}]}}
    release = lambda name: {'release': {'name': f'projects/{project}/releases/cloud.firestore', 'rulesetName': name}}
    if '--dry-run' in sys.argv:
        print(json.dumps({'ruleset': {'source': {'files': [{'name': 'firestore.rules', 'lines': rules.count(chr(10))}]}}, 'release': release('<new ruleset>')}, indent=1))
        return
    token = os.environ['TOKEN']
    # Creating the ruleset checks it: a mistake in the rules stops here, and the live rules stay as they were.
    made = call('POST', f'{API}/projects/{project}/rulesets', token, ruleset)
    call('PATCH', f'{API}/projects/{project}/releases/cloud.firestore', token, release(made['name']))
    print(f"Published {made['name']} to {project}'s Firestore database.")

if __name__ == '__main__':
    main()
