// The offline cache must contain every file in app/, otherwise the app will not start offline.
// The public results page (resultat/) needs the network anyway and is not cached.
const assert = require('assert'), fs = require('fs'), path = require('path');
const { APP } = require('./helpers/app.js');
const listed = [...fs.readFileSync(path.join(APP, 'sw.js'), 'utf8').match(/FILES = \[([\s\S]*?)\]/)[1].matchAll(/'(.+?)'/g)].map(m => m[1]);
const files = fs.readdirSync(APP).filter(f => f !== 'sw.js' && f !== 'resultat');
assert.deepStrictEqual(listed.filter(f => f !== './').sort(), files.sort());
