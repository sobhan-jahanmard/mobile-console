package com.mobileconsole.host;

import org.json.JSONObject;

import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Both local servers: HTTP (the files of the pages) and the WebSocket relay.
 * If a port is already taken by another app (e.g. 8080 by an SMS-gateway app), the next candidate is used.
 * The pages learn the real ports from /api/info.
 */
public class ConsoleServer {
    private static final int[] HTTP_PORTS = {8080, 8088, 8090, 8888, 9080, 18080, 28080};
    private static final int[] WS_PORTS = {8081, 8089, 8091, 8889, 9081, 18081, 28081};

    private final ContentStore content;
    private HttpServer http;
    private RelayServer relay;
    private String lastHttpError = null;
    private String lastWsError = null;

    public ConsoleServer(ContentStore content) {
        this.content = content;
    }

    public synchronized void start() {
        if (http == null || !http.isRunning()) {
            http = null;
            for (int p : HTTP_PORTS) {
                HttpServer h = new HttpServer(p, content, this::infoJson);
                h.upgrader = (sock, head) -> {
                    RelayServer r = relay;
                    if (r != null) r.adopt(sock, head);
                    else try { sock.close(); } catch (Exception ignored) { }
                };
                h.start();
                if (h.isRunning()) { http = h; break; }
                lastHttpError = h.lastError;
            }
        }
        if (relay == null || !relay.isRunning()) {
            relay = null;
            for (int p : WS_PORTS) {
                if (http != null && p == http.port()) continue;
                RelayServer r = new RelayServer(p);
                r.start();
                if (r.isRunning()) { relay = r; break; }
                lastWsError = r.lastError;
            }
        }
    }

    public synchronized void stop() {
        if (http != null) http.stop();
        if (relay != null) relay.stop();
        http = null;
        relay = null;
    }

    public synchronized boolean isRunning() {
        return http != null && http.isRunning() && relay != null && relay.isRunning();
    }

    public synchronized int httpPort() {
        return http != null ? http.port() : HTTP_PORTS[0];
    }

    public synchronized int wsPort() {
        return relay != null ? relay.port() : WS_PORTS[0];
    }

    /** Short status for the on-screen diagnostics. */
    public synchronized String status() {
        return "HTTP: " + (http != null && http.isRunning() ? "ok, port " + http.port() : "FAILED " + lastHttpError) + "\n"
                + "WS: " + (relay != null && relay.isRunning() ? "ok, port " + relay.port() : "FAILED " + lastWsError) + "\n"
                + "IP: " + lanIPv4();
    }

    String infoJson() {
        try {
            JSONObject o = new JSONObject();
            String ip = lanIPv4();
            o.put("ip", ip != null ? ip : "127.0.0.1");
            o.put("httpPort", httpPort());
            o.put("wsPort", wsPort());
            o.put("platform", "android");
            // A TV or a pad with pages from before an update sees here that it has to load them again (web/shared/net.js)
            o.put("batch", content.batch());
            return o.toString();
        } catch (Exception e) {
            return "{}";
        }
    }

    /** The phone's IPv4 on Wi-Fi (wlan0), or on its own hotspot (ap0/swlan0/wlan1). */
    static String lanIPv4() {
        Map<String, String> found = new LinkedHashMap<>();
        try {
            for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!ni.isUp() || ni.isLoopback()) continue;
                String name = ni.getName();
                if (name.startsWith("rmnet") || name.startsWith("tun") || name.startsWith("dummy")
                        || name.startsWith("ccmni") || name.startsWith("p2p")) continue;
                for (InetAddress a : Collections.list(ni.getInetAddresses())) {
                    if (a instanceof Inet4Address && !a.isLoopbackAddress() && !a.isLinkLocalAddress()) {
                        found.put(name, a.getHostAddress());
                    }
                }
            }
        } catch (Exception ignored) {
        }
        for (String n : new String[]{"wlan0", "ap0", "swlan0", "wlan1", "wlan2", "eth0"}) {
            if (found.containsKey(n)) return found.get(n);
        }
        for (String ip : found.values()) {
            if (ip.startsWith("192.168.") || ip.startsWith("10.") || ip.startsWith("172.")) return ip;
        }
        return found.isEmpty() ? null : found.values().iterator().next();
    }
}
