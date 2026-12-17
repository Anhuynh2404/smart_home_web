
import importlib.util, os, pathlib, secrets, socket, subprocess, sys, threading, time
import paho.mqtt.client as mqtt

rt = pathlib.Path(sys.argv[1]).resolve()
bdir = rt / "broker"
s = importlib.util.spec_from_file_location("loopback", pathlib.Path("deploy/mosquitto/prepare_loopback.py"))
m = importlib.util.module_from_spec(s)
s.loader.exec_module(m)
secret_gw, secret_node = secrets.token_hex(20), secrets.token_hex(20)
passwd = rt / "smoke.passwd"
for who, password, create in [("sim-gateway", secret_gw, True), ("sim-node", secret_node, False)]:
    result = subprocess.run([str(bdir/"mosquitto_passwd.exe"), "-c" if create else "-b", *(["-b"] if create else []), str(passwd), who, password], capture_output=True, check=False)
    if result.returncode: raise RuntimeError("Could not create temporary password file")
with socket.socket() as sock:
    sock.bind(("127.0.0.1", 0))
    port = sock.getsockname()[1]
wd = rt/"smoke-broker"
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
with (rt/"broker.stdout").open("wb") as log:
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
        acked, received = threading.Event(), threading.Event()
        command = "sh/v1/demo-home/node/esp32-01/cmd"
        node.on_subscribe = lambda *_: acked.set()
        node.on_message = lambda _, _u, msg: received.set() if msg.topic == command and msg.payload == b'{}' and not msg.retain else None
        node.subscribe(command, qos=1)
        assert acked.wait(3)
        gw.publish(command,b"{}",qos=1,retain=False).wait_for_publish(timeout=3)
        assert received.wait(3)
        received.clear()
        node.publish(command,b"{}",qos=1,retain=False).wait_for_publish(timeout=3)
        assert not received.wait(.5), "Node was able to publish to the gateway-only command topic"
        print("PASS: local Mosquitto initializes, anonymous denied, gateway/node auth, command delivered without retain, node write to gateway-only command blocked")
    finally:
        for c in clients:
            c.disconnect(); c.loop_stop()
        if broker.poll() is None: broker.terminate()
        broker.wait(timeout=5)
