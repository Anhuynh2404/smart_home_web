
import importlib.util, os, pathlib, secrets, socket, subprocess, sys, threading, time
import paho.mqtt.client as mqtt

rt = pathlib.Path(sys.argv[1]).resolve()
bdir = rt / "broker"
s = importlib.util.spec_from_file_location("loopback", pathlib.Path("deploy/mosquitto/prepare_loopback.py"))
m = importlib.util.module_from_spec(s)
s.loader.exec_module(m)
secret_gw, secret_node = secrets.token_hex(20), secrets.token_hex(20)
passwd = rt / "sim.passwd"
for who, password, create in [("sim-gateway", secret_gw, True), ("sim-node", secret_node, False)]:
    result = subprocess.run([str(bdir/"mosquitto_passwd.exe"), "-c" if create else "-b", *(["-b"] if create else []), str(passwd), who, password], capture_output=True, check=False)
    if result.returncode: raise RuntimeError("Could not create temporary password file")
with socket.socket() as sock:
    sock.bind(("127.0.0.1", 0))
    port = sock.getsockname()[1]
wd = rt/"sim-broker"
m.prepare(wd, port, "demo-home", "esp32-01", "bridge-01", passwd)
clients = []
def client(who, password, ident):
    ready = threading.Event()
    result = []
    c = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id=ident, protocol=mqtt.MQTTv311)
    c.on_connect = lambda _, _u, _f, reason, _p: (result.append(reason.is_failure), ready.set())
    if who: c.username_pw_set(who, password)
    c.connect("127.0.0.1", port, 10)
    c.loop_start()
    clients.append(c)
    if not ready.wait(4): raise TimeoutError("Connection status unavailable")
    return c, result[0]
with (rt/"sim-broker.stdout").open("wb") as log:
    broker = subprocess.Popen([str(bdir/"mosquitto.exe"), "-c", "mosquitto.conf"], cwd=wd, stdout=log, stderr=subprocess.STDOUT, creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0))
    try:
        for _ in range(40):
            if broker.poll() is not None: raise RuntimeError("Broker stopped: inspect local log")
            try:
                with socket.create_connection(("127.0.0.1",port),timeout=.2): break
            except OSError: time.sleep(.1)
        else: raise RuntimeError("Broker did not accept loopback connections")
        _, denied = client(None,None,"smoke-anonymous")
        assert denied, "Anonymous connection accepted"
        gw, gw_failed = client("sim-gateway",secret_gw,"smoke-gw")
        node, node_failed = client("sim-node",secret_node,"smoke-node")
        assert not gw_failed and not node_failed
        from simulator import Esp32MqttSimulator, SimulatorConfig
        import json, queue
        inbox=queue.Queue()
        gw.on_message=lambda _c,_u,msg: inbox.put((msg.topic,json.loads(msg.payload)))
        gw.subscribe([("sh/v1/demo-home/node/esp32-01/status",1),("sh/v1/demo-home/node/esp32-01/state",1),("sh/v1/demo-home/node/esp32-01/ack",1),("sh/v1/demo-home/node/esp32-01/telemetry",0),("sh/v1/demo-home/node/esp32-01/motion",1)])
        node.disconnect()
        node.loop_stop()
        sim=Esp32MqttSimulator(SimulatorConfig(home_id="demo-home", node_id="esp32-01", mqtt_port=port, mqtt_username="sim-node", mqtt_password=secret_node))
        try:
            sim.start()
            def receive(kind, pred):
                left=time.monotonic()+10
                while time.monotonic()<left:
                    try: topic,payload=inbox.get(timeout=max(.1,left-time.monotonic()))
                    except queue.Empty: break
                    if topic.endswith("/"+kind) and pred(payload): return payload
                raise AssertionError("Missing simulator message "+kind)
            receive("status",lambda p:p.get("online") is True)
            receive("state",lambda p:p.get("devices",{}).get("lamp-01",{}).get("power")=="OFF")
            sim.publish_telemetry()
            receive("telemetry",lambda p:p.get("quality")=="VALID")
            now=int(time.time()*1000)
            for seq,target,power in [(1,"lamp-01","ON"),(2,"fan-01","ON"),(3,"lamp-01","OFF"),(4,"fan-01","OFF")]:
                cmd={"schemaVersion":1,"commandId":"01J"+"0"*22+str(seq),"deviceId":target,"action":"SET_POWER","params":{"power":power},"expiresAt":now+14000,"ttlMs":14000,"seq":seq}
                gw.publish("sh/v1/demo-home/node/esp32-01/cmd",json.dumps(cmd),qos=1,retain=False).wait_for_publish(timeout=3)
                receive("ack",lambda p:p.get("commandId")==cmd["commandId"] and p.get("result")=="OK" and p.get("state",{}).get("power")==power)
            print("PASS: real Mosquitto + ESP32-C3 simulator: birth, boot OFF, DHT22 telemetry and 4 lamp/fan ON/OFF ACK exchanges")
        finally:
            sim.stop()
    finally:
        for c in clients:
            c.disconnect(); c.loop_stop()
        if broker.poll() is None: broker.terminate()
        broker.wait(timeout=5)
