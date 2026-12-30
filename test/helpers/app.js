// Starts the whole app in jsdom, with the script files inlined in the page so that no network is needed.
const fs = require('fs'), path = require('path');
const { JSDOM } = require('jsdom');
const APP = path.join(__dirname, '..', '..', 'app');

function openApp(saved = {}) {
  let offset = 0;
  const html = fs.readFileSync(path.join(APP, 'index.html'), 'utf8')
    .replace(/<script src="(.+?)"><\/script>/g, (_, file) => '<script>' + fs.readFileSync(path.join(APP, file), 'utf8') + '</script>');
  const dom = new JSDOM(html, {
    runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://club.example/',
    beforeParse(w) {
      const now = w.Date.now;
      w.Date.now = () => now() + offset;
      w.scrollTo = () => {};
      Object.entries(saved).forEach(([k, v]) => w.localStorage.setItem(k, JSON.stringify(v)));
    },
  });
  const w = dom.window, d = w.document;
  // forward advances the app's clock instead of waiting
  return { w, d, $: id => d.getElementById(id), forward: ms => { offset += ms; } };
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
module.exports = { APP, openApp, sleep };
