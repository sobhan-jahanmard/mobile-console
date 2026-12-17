package com.mobileconsole.host;

import android.util.Base64;
import android.util.Log;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * WebSocket relay between the host page (inside the app's WebView) and the TV/controllers.
 * The protocol matches scripts/dev-host.mjs and the iOS version:
 *   client → server:  {t:'hello', role:'host'|'tv'|'ctrl', name, deviceId}
 *   server → client:  {t:'welcome', id, hasHost}
 *   server → host:    {t:'join', id, role, name, deviceId} / {t:'leave', id}
 *   non-host → host:  any message, wrapped as {t:'from', from:id, msg}
 *   host → server:    {t:'to', to: id | 'tv' | 'ctrl' | 'all', msg}
 *   when the host leaves: {t:'hostgone'} to everyone
 */
public class RelayServer {
    private static final String TAG = "Relay";
    private static final String WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
    private static final Pattern KEY = Pattern.compile("(?im)^Sec-WebSocket-Key:\\s*(.+?)\\s*$");
    private static final int MAX_QUEUE = 240; // ~4s of frames; a client that falls further behind is dropped

    private final int port;
    private volatile ServerSocket server;
    volatile String lastError = null;
    private final Map<Integer, Client> clients = new LinkedHashMap<>();
    private int nextId = 1;
    private Integer hostId = null;

    public RelayServer(int port) {
        this.port = port;
    }

    public int port() {
        return port;
    }

    public boolean isRunning() {
        ServerSocket s = server;
        return s != null && !s.isClosed();
    }

    public synchronized void start() {
        if (isRunning()) return;
        try {
            ServerSocket s = new ServerSocket();
            s.setReuseAddress(true);
            s.bind(new InetSocketAddress(port));
            server = s;
            lastError = null;
        } catch (IOException e) {
            lastError = "port " + port + ": " + e;
            Log.e(TAG, "bind failed", e);
            return;
        }
        Thread t = new Thread(this::acceptLoop, "ws-accept");
        t.setDaemon(true);
        t.start();
    }

    public void stop() {
        try {
            if (server != null) server.close();
        } catch (IOException ignored) {
        }
        server = null;
        List<Client> all;
        synchronized (this) {
            all = new ArrayList<>(clients.values());
            clients.clear();
            hostId = null;
        }
        for (Client c : all) c.close();
    }

    private void acceptLoop() {
        ServerSocket s = server;
        while (s != null && !s.isClosed()) {
            try {
                Socket sock = s.accept();
                Thread t = new Thread(() -> serve(sock), "ws-client");
                t.setDaemon(true);
                t.start();
            } catch (IOException e) {
                break;
            }
        }
    }

    // ---------------- Connection ----------------

    /** A WebSocket upgrade that arrived on the HTTP port; head is the already-read request head. */
    public void adopt(Socket sock, String head) {
        Thread t = new Thread(() -> serve(sock, head), "ws-client");
        t.setDaemon(true);
        t.start();
    }

    private void serve(Socket sock) {
        serve(sock, null);
    }

    private void serve(Socket sock, String preHead) {
        Client c = null;
        try {
            sock.setTcpNoDelay(true); // send small messages immediately
            InputStream in = sock.getInputStream();
            OutputStream out = sock.getOutputStream();
            if (!handshake(in, out, preHead)) {
                sock.close();
                return;
            }
            synchronized (this) {
                c = new Client(nextId++, sock, out, sock.getInetAddress().isLoopbackAddress());
                clients.put(c.id, c);
            }
            c.startWriter();
            readLoop(c, new DataInputStream(in));
        } catch (IOException ignored) {
        } finally {
            if (c != null) drop(c);
            try {
                sock.close();
            } catch (IOException ignored) {
            }
        }
    }

    private static boolean handshake(InputStream in, OutputStream out, String preHead) throws IOException {
        ByteArrayOutputStream buf = new ByteArrayOutputStream();
        int state = preHead != null ? 4 : 0;
        if (preHead != null) buf.write(preHead.getBytes(StandardCharsets.UTF_8));
        while (state < 4) {
            int b = in.read();
            if (b < 0 || buf.size() > 16384) return false;
            buf.write(b);
            if ((state == 0 || state == 2) && b == '\r') state++;
            else if ((state == 1 || state == 3) && b == '\n') state++;
            else state = (b == '\r') ? 1 : 0;
        }
        String head = buf.toString("UTF-8");
        Matcher m = KEY.matcher(head);
        if (!m.find()) {
            out.write("HTTP/1.1 400 Bad Request\r\nContent-Length: 0\r\n\r\n".getBytes(StandardCharsets.UTF_8));
            return false;
        }
        String accept;
        try {
            MessageDigest sha1 = MessageDigest.getInstance("SHA-1");
            byte[] digest = sha1.digest((m.group(1) + WS_GUID).getBytes(StandardCharsets.UTF_8));
            accept = Base64.encodeToString(digest, Base64.NO_WRAP);
        } catch (Exception e) {
            return false;
        }
        String resp = "HTTP/1.1 101 Switching Protocols\r\n"
                + "Upgrade: websocket\r\n"
                + "Connection: Upgrade\r\n"
                + "Sec-WebSocket-Accept: " + accept + "\r\n\r\n";
        out.write(resp.getBytes(StandardCharsets.UTF_8));
        out.flush();
        return true;
    }

    private void readLoop(Client c, DataInputStream in) throws IOException {
        ByteArrayOutputStream fragments = new ByteArrayOutputStream();
        int fragOpcode = 0;
        while (true) {
            int b0 = in.readUnsignedByte();
            int b1 = in.readUnsignedByte();
            boolean fin = (b0 & 0x80) != 0;
            int opcode = b0 & 0x0F;
            boolean masked = (b1 & 0x80) != 0;
            long len = b1 & 0x7F;
            if (len == 126) len = in.readUnsignedShort();
            else if (len == 127) len = in.readLong();
            if (len < 0 || len > 1_000_000) throw new IOException("frame too large");
            byte[] mask = new byte[4];
            if (masked) in.readFully(mask);
            byte[] payload = new byte[(int) len];
            in.readFully(payload);
            if (masked) for (int i = 0; i < payload.length; i++) payload[i] ^= mask[i & 3];

            switch (opcode) {
                case 0x8: // close
                    c.sendControl(0x8, payload);
                    return;
                case 0x9: // ping
                    c.sendControl(0xA, payload);
                    break;
                case 0xA: // pong
                    break;
                case 0x0: // continuation
                    fragments.write(payload);
                    if (fin) {
                        if (fragOpcode == 0x1) onText(c, fragments.toString("UTF-8"));
                        fragments.reset();
                    }
                    break;
                case 0x1: // text
                    if (fin) {
                        onText(c, new String(payload, StandardCharsets.UTF_8));
                    } else {
                        fragOpcode = 0x1;
                        fragments.reset();
                        fragments.write(payload);
                    }
                    break;
                default: // binary/other: ignored
                    if (!fin) fragOpcode = opcode;
                    break;
            }
        }
    }

    // ---------------- Messages ----------------

    private synchronized void onText(Client c, String text) {
        JSONObject obj;
        try {
            obj = new JSONObject(text);
        } catch (Exception e) {
            return;
        }
        String t = obj.optString("t", "");
        try {
            if (c.role.isEmpty()) {
                if (!t.equals("hello")) return;
                c.name = obj.optString("name", "");
                c.deviceId = obj.optString("deviceId", "");
                String role = obj.optString("role", "ctrl");
                if (role.equals("host")) {
                    // Only the app's own WebView (127.0.0.1) may be the host
                    if (!c.isLocal) {
                        c.send(new JSONObject().put("t", "error").put("reason", "host-must-be-local").toString());
                        c.close();
                        return;
                    }
                    if (hostId != null) {
                        Client old = clients.remove(hostId);
                        if (old != null) old.close();
                    }
                    c.role = "host";
                    hostId = c.id;
                    c.send(new JSONObject().put("t", "welcome").put("id", c.id).toString());
                    for (Client o : clients.values()) {
                        if (o.id != c.id && !o.role.isEmpty()) c.send(joinMessage(o));
                    }
                } else {
                    c.role = role.equals("tv") ? "tv" : "ctrl";
                    c.send(new JSONObject().put("t", "welcome").put("id", c.id).put("hasHost", hostId != null).toString());
                    Client h = host();
                    if (h != null) h.send(joinMessage(c));
                }
                return;
            }

            if (c.role.equals("host")) {
                if (!t.equals("to") || !obj.has("msg")) return;
                String payload = String.valueOf(obj.get("msg"));
                Object to = obj.opt("to");
                for (Client o : clients.values()) {
                    if (o.role.isEmpty() || o.role.equals("host")) continue;
                    boolean match;
                    if (to instanceof String) {
                        match = to.equals("all") || to.equals(o.role);
                    } else if (to instanceof Number) {
                        match = ((Number) to).intValue() == o.id;
                    } else {
                        match = false;
                    }
                    if (match) o.send(payload);
                }
            } else {
                Client h = host();
                if (h != null) {
                    h.send(new JSONObject().put("t", "from").put("from", c.id).put("msg", obj).toString());
                }
            }
        } catch (Exception e) {
            Log.w(TAG, "message error", e);
        }
    }

    private synchronized void drop(Client c) {
        if (clients.remove(c.id) == null) return;
        c.close();
        try {
            if (hostId != null && hostId == c.id) {
                hostId = null;
                String gone = new JSONObject().put("t", "hostgone").toString();
                for (Client o : clients.values()) o.send(gone);
            } else if (!c.role.isEmpty()) {
                Client h = host();
                if (h != null) h.send(new JSONObject().put("t", "leave").put("id", c.id).toString());
            }
        } catch (Exception ignored) {
        }
    }

    private Client host() {
        return hostId == null ? null : clients.get(hostId);
    }

    private static String joinMessage(Client c) throws Exception {
        return new JSONObject()
                .put("t", "join").put("id", c.id).put("role", c.role)
                .put("name", c.name).put("deviceId", c.deviceId)
                .toString();
    }

    // ---------------- Client ----------------

    /** Each client has its own send queue and writer thread, so a slow client doesn't block the others. */
    private final class Client {
        final int id;
        final Socket sock;
        final OutputStream out;
        final boolean isLocal;
        volatile String role = "";
        String name = "";
        String deviceId = "";
        private final LinkedBlockingQueue<byte[]> queue = new LinkedBlockingQueue<>();
        private volatile boolean closed = false;

        Client(int id, Socket sock, OutputStream out, boolean isLocal) {
            this.id = id;
            this.sock = sock;
            this.out = out;
            this.isLocal = isLocal;
        }

        void startWriter() {
            Thread t = new Thread(() -> {
                try {
                    while (!closed) {
                        byte[] frame = queue.take();
                        if (frame.length == 0) break;
                        out.write(frame);
                        // send whatever is already queued too, then flush once
                        byte[] more;
                        while ((more = queue.poll()) != null && more.length > 0) out.write(more);
                        out.flush();
                    }
                } catch (Exception ignored) {
                }
                close();
            }, "ws-writer-" + id);
            t.setDaemon(true);
            t.start();
        }

        void send(String text) {
            if (closed) return;
            if (queue.size() > MAX_QUEUE) {
                Log.w(TAG, "client " + id + " too slow, dropping");
                close();
                return;
            }
            queue.offer(frame(0x1, text.getBytes(StandardCharsets.UTF_8)));
        }

        void sendControl(int opcode, byte[] payload) {
            if (!closed) queue.offer(frame(opcode, payload));
        }

        void close() {
            if (closed) return;
            closed = true;
            queue.offer(new byte[0]);
            try {
                sock.close();
            } catch (IOException ignored) {
            }
        }
    }

    private static byte[] frame(int opcode, byte[] payload) {
        int len = payload.length;
        int headerLen = len < 126 ? 2 : (len <= 0xFFFF ? 4 : 10);
        byte[] f = new byte[headerLen + len];
        f[0] = (byte) (0x80 | opcode);
        if (len < 126) {
            f[1] = (byte) len;
        } else if (len <= 0xFFFF) {
            f[1] = 126;
            f[2] = (byte) (len >> 8);
            f[3] = (byte) len;
        } else {
            f[1] = 127;
            for (int i = 0; i < 8; i++) f[2 + i] = (byte) ((long) len >> (56 - 8 * i));
        }
        System.arraycopy(payload, 0, f, headerLen, len);
        return f;
    }
}
