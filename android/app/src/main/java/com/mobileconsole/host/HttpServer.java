package com.mobileconsole.host;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.function.BiConsumer;
import java.util.function.Supplier;

/** A very small HTTP server: serves the files of the pages (ContentStore), plus /api/info and /api/content. */
public class HttpServer {
    private static final Map<String, String> ROUTES = new HashMap<>();
    private static final Map<String, String> MIME = new HashMap<>();

    static {
        ROUTES.put("/", "/c/index.html");
        ROUTES.put("/c", "/c/index.html");
        ROUTES.put("/tv", "/tv/index.html");
        ROUTES.put("/host", "/host/index.html");

        MIME.put("html", "text/html; charset=utf-8");
        MIME.put("js", "text/javascript; charset=utf-8");
        MIME.put("mjs", "text/javascript; charset=utf-8");
        MIME.put("css", "text/css; charset=utf-8");
        MIME.put("json", "application/json; charset=utf-8");
        MIME.put("svg", "image/svg+xml");
        MIME.put("png", "image/png");
        MIME.put("jpg", "image/jpeg");
        MIME.put("webp", "image/webp");
        MIME.put("mp3", "audio/mpeg");
        MIME.put("ogg", "audio/ogg");
        MIME.put("wav", "audio/wav");
        MIME.put("woff2", "font/woff2");
    }

    private final int port;
    private final ContentStore content;
    private final Supplier<String> info;
    /** WebSocket upgrades on /ws are handed over to the relay (same port as the page). */
    volatile BiConsumer<Socket, String> upgrader;
    private volatile ServerSocket server;
    volatile String lastError = null;
    private ExecutorService pool;

    public HttpServer(int port, ContentStore content, Supplier<String> info) {
        this.port = port;
        this.content = content;
        this.info = info;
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
            android.util.Log.e("HttpServer", "bind failed", e);
            return;
        }
        pool = Executors.newCachedThreadPool();
        Thread t = new Thread(this::acceptLoop, "http-accept");
        t.setDaemon(true);
        t.start();
    }

    public synchronized void stop() {
        try {
            if (server != null) server.close();
        } catch (IOException ignored) {
        }
        server = null;
        if (pool != null) pool.shutdownNow();
    }

    private void acceptLoop() {
        ServerSocket s = server;
        while (s != null && !s.isClosed()) {
            try {
                Socket c = s.accept();
                pool.execute(() -> handle(c));
            } catch (IOException e) {
                break;
            }
        }
    }

    private void handle(Socket c) {
        try {
            c.setSoTimeout(10000);
            String head = readHead(c.getInputStream());
            String[] parts = head == null ? new String[0] : head.split("\r\n", 2)[0].split(" ");
            BiConsumer<Socket, String> up = upgrader;
            if (up != null && parts.length >= 2 && parts[1].startsWith("/ws")
                    && head.toLowerCase().contains("upgrade: websocket")) {
                c.setSoTimeout(0);
                up.accept(c, head);   // the relay owns the socket from here on
                return;
            }
            handleHttp(c, head, parts);
        } catch (Exception e) {
            try { c.close(); } catch (IOException ignored) { }
        }
    }

    private void handleHttp(Socket c, String head, String[] parts) {
        try (Socket sock = c) {
            if (head == null) return;
            OutputStream out = sock.getOutputStream();
            if (parts.length < 2 || !(parts[0].equals("GET") || parts[0].equals("HEAD"))) {
                send(out, "405 Method Not Allowed", "text/plain", "405".getBytes(StandardCharsets.UTF_8), true);
                return;
            }
            boolean withBody = parts[0].equals("GET");
            String path = parts[1];
            int q = path.indexOf('?');
            if (q >= 0) path = path.substring(0, q);
            path = URLDecoder.decode(path, "UTF-8");

            if (path.equals("/api/info")) {
                send(out, "200 OK", "application/json; charset=utf-8", info.get().getBytes(StandardCharsets.UTF_8), withBody);
                return;
            }
            if (path.equals("/api/content")) {
                send(out, "200 OK", "application/json; charset=utf-8", content.status().getBytes(StandardCharsets.UTF_8), withBody);
                return;
            }
            String mapped = ROUTES.get(path);
            if (mapped != null) path = mapped;
            else if (path.endsWith("/")) path += "index.html";
            if (path.contains("..") || !path.startsWith("/")) {
                send(out, "403 Forbidden", "text/plain", "403".getBytes(StandardCharsets.UTF_8), true);
                return;
            }

            byte[] data;
            try (InputStream f = content.open(path.substring(1))) {
                data = readAll(f);
            } catch (IOException e) {
                send(out, "404 Not Found", "text/plain", "404".getBytes(StandardCharsets.UTF_8), true);
                return;
            }
            String ext = path.substring(path.lastIndexOf('.') + 1).toLowerCase();
            String type = MIME.containsKey(ext) ? MIME.get(ext) : "application/octet-stream";
            send(out, "200 OK", type, data, withBody);
        } catch (Exception ignored) {
        }
    }

    private static String readHead(InputStream in) throws IOException {
        ByteArrayOutputStream buf = new ByteArrayOutputStream();
        int state = 0;
        while (buf.size() < 65536) {
            int b = in.read();
            if (b < 0) return null;
            buf.write(b);
            // \r\n\r\n
            if ((state == 0 || state == 2) && b == '\r') state++;
            else if ((state == 1 || state == 3) && b == '\n') state++;
            else state = (b == '\r') ? 1 : 0;
            if (state == 4) return buf.toString("UTF-8");
        }
        return null;
    }

    private static byte[] readAll(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] b = new byte[16384];
        int n;
        while ((n = in.read(b)) > 0) out.write(b, 0, n);
        return out.toByteArray();
    }

    private static void send(OutputStream out, String status, String type, byte[] body, boolean withBody) throws IOException {
        String header = "HTTP/1.1 " + status + "\r\n"
                + "Content-Type: " + type + "\r\n"
                + "Content-Length: " + body.length + "\r\n"
                + "Cache-Control: no-store\r\n"
                + "Connection: close\r\n\r\n";
        out.write(header.getBytes(StandardCharsets.UTF_8));
        if (withBody) out.write(body);
        out.flush();
    }
}
