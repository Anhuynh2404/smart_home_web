
import importlib.util, json, os, pathlib, secrets, socket, subprocess, sys, time, urllib.request
root = pathlib.Path.cwd()
tmp = pathlib.Path(sys.argv[1])
bin_dir = tmp / "broker"
work = tmp / ("integration-" + secrets.token_hex(4))
work.mkdir()
status = root / "reports" / "phase-4" / "evidence"
for k, required in {"FIREBASE_AUTH_EMULATOR_HOST":"127.0.0.1:9099", "FIREBASE_DATABASE_EMULATOR_HOST":"127.0.0.1:9000"}.items():
    if os.environ.get(k) != required:
        raise SystemExit("Use only Firebase emulators:exec in the demo project")
fbase = "http://127.0.0.1:5001/demo-smart-home-iot/us-central1/"
def post(url, data, token=None):
    headers={"Content-Type":"application/json"}
    if token: headers["Authorization"]="Bearer "+token
    req=urllib.request.Request(url, data=json.dumps(data).encode(), headers=headers, method="POST")
    with urllib.request.urlopen(req,timeout=30) as r: return json.load(r)

def db_read(relative, token):
    url=f"http://127.0.0.1:9000/homes/{home}/{relative}.json?ns=demo-smart-home-iot-default-rtdb&auth={token}"
    with urllib.request.urlopen(url,timeout=20) as response:
        return json.load(response)

def wait_until(fn, condition, timeout=45.0):
    stop=time.monotonic()+timeout
    while time.monotonic()<stop:
        value=fn()
        if condition(value): return value
        time.sleep(0.15)
    raise TimeoutError("Emulator state did not reach expected condition")

def api_smoke(admin, after_seed):
    # Ignore demo seed's ONLINE markers: require fresh gateway/node heartbeats.
    qualified=wait_until(
        lambda: db_read("system/gateway",admin),
        lambda g: isinstance(g,dict) and g.get("status")=="ONLINE" and g.get("mqttBrokerUp") is True and g.get("lastSeen",0)>=after_seed,
    )
    wait_until(
        lambda: db_read("system/nodes/"+node,admin),
        lambda n: isinstance(n,dict) and n.get("status")=="ONLINE" and n.get("lastSeen",0)>=after_seed,
    )
    outcomes=[]
    for device in ("lamp-01","fan-01"):
        for power in ("ON","OFF"):
            started=time.monotonic()
            reply=post(fbase+"sendDeviceCommand",{"data":{"deviceId":device,"power":power}},admin)
            cid=reply["result"]["data"]["commandId"]
            cmd=wait_until(
                lambda: db_read("commands/"+cid,admin),
                lambda c: isinstance(c,dict) and c.get("status") in {"SUCCESS","FAILED","TIMEOUT","EXPIRED"},
                timeout=20.0,
            )
            row={"device":device,"power":power,"commandStatus":cmd["status"],"ms":round(1000*(time.monotonic()-started))}
            if cmd["status"]=="SUCCESS":
                confirmed=wait_until(
                    lambda: db_read("devices/"+device+"/reportedState",admin),
                    lambda s: isinstance(s,dict) and s.get("power")==power and s.get("ackCommandId")==cid,
                    timeout=10.0,
                )
                row["matchingDeviceAck"]=True
            outcomes.append(row)
            (status/"api-roundtrip-metrics.json").write_text(json.dumps({"scope":"Callable/API to RTDB with real Mosquitto and simulated ESP32; not browser p95","samples":outcomes},indent=2),encoding="utf-8")
            if not row.get("matchingDeviceAck"): raise RuntimeError("Simulator did not confirm command: "+str(row))
    print("PASS API vertical slice: 4 command status + matching device ACK confirmations")

pws=[secrets.token_hex(22),secrets.token_hex(22)]
passwd=work/"passwd.txt"
for i, who in enumerate(("sim-gateway","sim-node")):
    flags=["-c","-b"] if i==0 else ["-b"]
    result=subprocess.run([str(bin_dir/"mosquitto_passwd.exe"),*flags,str(passwd),who,pws[i]],capture_output=True)
    if result.returncode: raise SystemExit("Mosquitto password setup failed")
with socket.socket() as sock:
    sock.bind(("127.0.0.1",0)); port=sock.getsockname()[1]
spec=importlib.util.spec_from_file_location("loopback",root/"deploy"/"mosquitto"/"prepare_loopback.py")
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
home,node,gateway="home-demo-01","node-esp32c3-01","gw-pi3b-sim-01"
broker_work=work/"broker-config"
m.prepare(broker_work,port,home,node,gateway,passwd)
logs={}
ps={}
def start(name, args, cwd=root, env=None):
    out=(work/(name+".log")).open("wb")
    logs[name]=out
    ps[name]=subprocess.Popen(args,cwd=cwd,env=env,stdout=out,stderr=subprocess.STDOUT,creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0))
def wait_port(port, name):
    for _ in range(60):
        if ps[name].poll() is not None: raise RuntimeError(name+" stopped")
        try:
            with socket.create_connection(("127.0.0.1",port),timeout=.2): return
        except OSError: time.sleep(.2)
    raise RuntimeError(name+" did not bind local port")
env={**os.environ,"SMARTHOME_HOME_ID":home,"SMARTHOME_GATEWAY_ID":gateway,"SIM_NODE_ID":node,"MQTT_BROKER_PORT":str(port),"BRIDGE_SQLITE_PATH":str(work/"bridge.sqlite3")}
ret=1
try:
    subprocess.run(["node",str(root/"node_modules/tsx/dist/cli.mjs"),"tools/emulator/seed.ts"],timeout=80,check=True)
    after_seed=int(time.time()*1000)
    admin=post("http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-emulator-api-key",{"email":"admin@smarthome.test","password":"AdminPass123!","returnSecureToken":True})["idToken"]
    code=post(fbase+"createGatewayProvisioningCode",{"data":{"gatewayId":gateway}},admin)["result"]["data"]["provisioningCode"]
    start("mosquitto",[str(bin_dir/"mosquitto.exe"),"-c","mosquitto.conf"],cwd=broker_work)
    wait_port(port,"mosquitto")
    start("bridge",[sys.executable,"-B","-m","gateway.cloud_bridge.main"],env={**env,"MQTT_USERNAME":"sim-gateway","MQTT_PASSWORD":pws[0],"GATEWAY_PROVISIONING_CODE":code})
    time.sleep(2)
    if ps["bridge"].poll() is not None: raise RuntimeError("bridge stopped during provisioning")
    start("node",[sys.executable,"-B","tools/mqtt-node-simulator/main.py"],env={**env,"SIM_MQTT_USERNAME":"sim-node","SIM_MQTT_PASSWORD":pws[1]})
    api_smoke(admin, after_seed)
    start("vite",["node",str(root/"node_modules/vite/bin/vite.js"),"preview","--outDir","dist-emulator","--host","127.0.0.1","--port","4174","--strictPort"])
    wait_port(4174,"vite")
    proc=subprocess.run(["node",str(pathlib.Path(__file__).with_name("browser-roundtrip.cjs"))],timeout=260,check=False)
    ret=proc.returncode
    print("BROWSER_EXIT",ret)
except Exception as exc:
    print("INTEGRATION_FAILED",type(exc).__name__,str(exc).splitlines()[0])
finally:
    for proc in reversed(list(ps.values())):
        if proc.poll() is None: proc.terminate()
    for proc in reversed(list(ps.values())):
        try: proc.wait(timeout=8)
        except subprocess.TimeoutExpired: proc.kill(); proc.wait(timeout=5)
    for out in logs.values(): out.close()
    for k in logs:
        # Keep diagnostics in local-only directory; only publish vetted summaries.
        p=work/(k+".log")
        print(k.upper()+"_LOG_BYTES="+str(p.stat().st_size))
    print("WORK_NAME="+work.name)
sys.exit(ret)
