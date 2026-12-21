#!/usr/bin/env node
import assert from "node:assert";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "herdr-agent-test-"));
const bin = path.join(tmp, "bin"); fs.mkdirSync(bin);
const logFile = path.join(tmp, "calls.log");
const promptFile = path.join(tmp, "prompt.txt");
fs.writeFileSync(promptFile, "hello prompt");
const script = path.join(here, "herdr-agent.mjs");

// fake bins that log and respond
const mkFake = (name, body) => {
  const p = path.join(bin, name);
  fs.writeFileSync(p, `#!/usr/bin/env node\n${body}\n`);
  fs.chmodSync(p, 0o755);
};
mkFake("herdr-app", `
import fs from "node:fs";
fs.appendFileSync(process.env.LOG, JSON.stringify({bin:"herdr-app",args:process.argv.slice(2)})+"\\n");
const a=process.argv.slice(2);
if(a.includes("pane.focus")){ if(process.env.FAIL_FOCUS==="1"){console.error("focus fail");process.exit(1);} console.log("{}"); process.exit(0); }
if(a.includes("terminal.open")){ console.log(JSON.stringify({pane:"p1",terminal:"t1"})); process.exit(0); }
if(a.includes("pane.close")){ console.log(JSON.stringify({ok:true})); process.exit(0); }
console.error("unknown herdr-app");process.exit(1);
`);
mkFake("hc", `
import fs from "node:fs";
fs.appendFileSync(process.env.LOG, JSON.stringify({bin:"hc",args:process.argv.slice(2)})+"\\n");
const a=process.argv.slice(2);
if(a[0]==="label"){ console.log("{}"); process.exit(0); }
if(a[0]==="send"){ console.log(JSON.stringify({ok:true})); process.exit(0); }
if(a[0]==="wait"){ console.log(JSON.stringify({done:true})); process.exit(0); }
if(a[0]==="read"){ console.log("screen content"); process.exit(0); }
if(a[0]==="get"){ console.log(JSON.stringify({state:"running"})); process.exit(0); }
if(a[0]==="kill"){ console.log(JSON.stringify({killed:true})); process.exit(0); }
if(a[0]==="rm"){ process.exit(0); }
console.error("unknown hc "+a.join(" "));process.exit(1);
`);

const failures=[];
function run(args, extraEnv={}){
  return spawnSync(process.execPath,[script,...args],{encoding:"utf8",env:{...process.env,PATH:bin+path.delimiter+process.env.PATH,LOG:logFile,...extraEnv}});
}
function calls(){ return fs.readFileSync(logFile,"utf8").trim().split("\n").filter(Boolean).map(l=>JSON.parse(l)); }
function clearLog(){ fs.writeFileSync(logFile,""); }

try{
  // 1 launch without --pane
  clearLog();
  let r=run(["launch","--name","a1","--cwd",tmp,"--prompt-file",promptFile,"--","fake-agent","--model","test"]);
  try{
    assert.equal(r.status,0, r.stderr);
    const j=JSON.parse(r.stdout);
    assert.equal(j.pane,"p1"); assert.equal(j.terminal,"t1"); assert.equal(j.promptSent,true);
    const c=calls();
    assert(c.some(x=>x.bin==="herdr-app"&&x.args.includes("terminal.open")));
    const open=c.find(x=>x.args.includes("terminal.open"));
    assert(open.args.includes(JSON.stringify(["fake-agent","--model","test"])));
    assert(c.some(x=>x.bin==="hc"&&x.args[0]==="send"));
  }catch(e){ failures.push("launch without --pane: "+e.message+"\n"+r.stdout+r.stderr); }

  // 2 launch with --pane precedes terminal.open
  clearLog();
  r=run(["launch","--name","a2","--cwd",tmp,"--prompt-file",promptFile,"--pane","px","--","fake-agent","--model","test"]);
  try{
    assert.equal(r.status,0, r.stderr);
    const c=calls();
    const focusIdx=c.findIndex(x=>x.bin==="herdr-app"&&x.args.includes("pane.focus"));
    const openIdx=c.findIndex(x=>x.bin==="herdr-app"&&x.args.includes("terminal.open"));
    assert(focusIdx>=0 && openIdx>focusIdx, "pane.focus must precede terminal.open");
    assert(!c.find(x=>x.args.includes("terminal.open")&&x.args.includes("--pane")), "terminal.open must not have --pane");
  }catch(e){ failures.push("launch with --pane: "+e.message+"\n"+r.stdout+r.stderr); }

  // 3 wait, read, status
  for(const [cmd,args] of [["wait",["wait","--terminal","t1"]],["read",["read","--terminal","t1"]],["status",["status","--terminal","t1"]]]){
    clearLog(); r=run(args);
    try{ assert.equal(r.status,0, cmd+" failed "+r.stderr); }catch(e){ failures.push(cmd+": "+e.message); }
  }

  // 4 close with pane removes record via hc rm
  clearLog(); r=run(["close","--terminal","t1","--pane","p1"]);
  try{ assert.equal(r.status,0); assert(calls().some(x=>x.bin==="hc"&&x.args[0]==="rm"), "close should rm"); }catch(e){ failures.push("close: "+e.message); }

  // 5 missing prompt file failure
  r=run(["launch","--name","a3","--cwd",tmp,"--prompt-file",path.join(tmp,"missing"),"--","fake-agent"]);
  try{ assert.notEqual(r.status,0); }catch(e){ failures.push("missing prompt should fail: "+r.stdout+r.stderr); }

  // acceptance: no terminal.open --pane in source
  const src=fs.readFileSync(script,"utf8");
  assert(!src.includes('openArgs.push("--pane"'), "source still has --pane on terminal.open");

}finally{
  // cleanup handled but keep on failure diagnostics
}

if(failures.length){ console.error(failures.join("\n\n")); process.exitCode = 1; }
if (!failures.length) fs.rmSync(tmp,{recursive:true,force:true});
