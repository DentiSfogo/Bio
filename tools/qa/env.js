/* QA environment: finds playwright-core and makes Chromium launchable on machines without root.
   Nothing here is part of the game; it only serves the browser tests in tools/qa and sim/test. */
const fs=require('fs'),path=require('path'),os=require('os');
/* Chromium system libraries unpacked in user space (see tools/qa/README.md) */
const LIBS=path.join(os.homedir(),'.local/chromium-libs/root/usr/lib/x86_64-linux-gnu');
if(fs.existsSync(LIBS)&&!(process.env.LD_LIBRARY_PATH||'').includes(LIBS))
  process.env.LD_LIBRARY_PATH=LIBS+(process.env.LD_LIBRARY_PATH?':'+process.env.LD_LIBRARY_PATH:'');
function loadPlaywright(){
  const cands=[process.env.PLAYWRIGHT_CORE,'playwright-core','playwright',
    path.join(path.dirname(process.execPath),'../lib/node_modules/@playwright/cli/node_modules/playwright-core'),
    path.join(path.dirname(process.execPath),'../lib/node_modules/playwright-core')].filter(Boolean);
  for(const c of cands){try{return require(c)}catch(e){}}
  throw new Error('playwright-core not found: npm i -g @playwright/cli, or set PLAYWRIGHT_CORE=/path/to/playwright-core');
}
/* Software WebGL for GPU-less machines. On a machine with a GPU set BIO_GL=gpu to use it. */
const GL=process.env.BIO_GL==='gpu'?['--ignore-gpu-blocklist']:['--use-angle=swiftshader','--enable-unsafe-swiftshader'];
const ARGS=[...GL,'--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required'];
const ROOT=path.resolve(__dirname,'../..');
/* BIO_BROWSER=webkit: Playwright WebKit (WPE, headless; NOT Safari) through the user-local launcher with the missing noble libs
   (~/.local/webkit-libs/bin/wk_run.sh, override BIO_WEBKIT_RUN). Default Chromium with ARGS. */
function launchBrowser(){const pw=loadPlaywright();if(process.env.BIO_BROWSER==='webkit')return pw.webkit.launch({headless:true,executablePath:process.env.BIO_WEBKIT_RUN||path.join(os.homedir(),'.local/webkit-libs/bin/wk_run.sh')});return pw.chromium.launch({headless:true,args:ARGS})}
module.exports={loadPlaywright,launchBrowser,ARGS,ROOT,LIBS};
