package com.mobileconsole.host;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Iterator;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * The files of the pages: those in the app, or newer ones that came as an update. The page decides what to download and when
 * (web/host/updates.js) and says so over the bridge; this class only downloads files, checks them against their hash, keeps
 * them, and serves them instead of the app's own. If a page with new files never says "ready", the next start of the app goes
 * back to the files from before. The same as ContentStore.swift and scripts/dev-content.mjs.
 */
final class ContentStore {
    /** What the pages can expect from this app: SHELL in scripts/content.mjs */
    static final int SHELL = 1;

    interface Bundled {
        InputStream open(String path) throws IOException;
    }

    /** One download: a list of files. A new one takes the place of the one before. */
    private static final class Job {
        long id;
        ExecutorService pool;
        final Map<String, Long> busy = new ConcurrentHashMap<>();
        final Map<String, String> errors = new ConcurrentHashMap<>();
    }

    private final Bundled bundled;
    private final File store;
    private final File stateFile;
    private String base = "";
    /** { base, using, old, sure, failed: { batch, times } } */
    private JSONObject state = new JSONObject();
    /** Path as the page asks for it -> hash of the file in the store */
    private volatile Map<String, String> files = Collections.emptyMap();
    private volatile Job job;

    ContentStore(Bundled bundled, File dir) {
        this.bundled = bundled;
        store = new File(dir, "files");
        stateFile = new File(dir, "state.json");
        try {
            begin();
        } catch (Exception e) {
            android.util.Log.e("ContentStore", "starting with the app's own files", e);
            state = new JSONObject();
            files = Collections.emptyMap();
        }
    }

    private void begin() throws IOException, JSONException {
        try (InputStream in = bundled.open("content.json")) {
            base = new JSONObject(readText(in)).getString("batch");
        }
        try (InputStream in = new FileInputStream(stateFile)) {
            state = new JSONObject(readText(in));
        } catch (IOException | JSONException e) {
            state = new JSONObject();
        }
        store.mkdirs();
        if (!base.equals(state.optString("base"))) {
            // A new app: what it brings is newer than what was downloaded for the old one
            clear(Collections.emptySet());
            state = new JSONObject().put("base", base).put("sure", true);
        } else if (!state.optBoolean("sure")) {
            // The last update never got as far as ready
            String batch = state.getJSONObject("using").getString("batch");
            JSONObject failed = state.optJSONObject("failed");
            int times = failed != null && batch.equals(failed.optString("batch")) ? failed.optInt("times") : 0;
            state.put("failed", new JSONObject().put("batch", batch).put("times", times + 1));
            state.put("using", state.optJSONObject("old"));
            state.remove("old");
            state.put("sure", true);
        }
        Map<String, String> wanted = filesOf(state.optJSONObject("using"));
        if (wanted == null) {
            state.remove("using");
            wanted = Collections.emptyMap();
        }
        files = wanted;
        save();
    }

    /** The files of an update, or null if one of them is not in the store */
    private Map<String, String> filesOf(JSONObject using) throws JSONException {
        if (using == null) return null;
        JSONObject list = using.getJSONObject("files");
        Map<String, String> out = new HashMap<>();
        for (Iterator<String> i = list.keys(); i.hasNext(); ) {
            String path = i.next(), sha = list.getString(path);
            if (!has(sha)) return null;
            out.put(path, sha);
        }
        return out;
    }

    private boolean has(String sha) {
        return sha.matches("[0-9a-f]{64}") && new File(store, sha).isFile();
    }

    private void clear(Set<String> keep) {
        String[] names = store.list();
        if (names != null) for (String name : names) if (!keep.contains(name)) new File(store, name).delete();
    }

    /** Written next to the old one and then renamed: the app may be closed at any moment */
    private void save() throws IOException {
        File next = new File(stateFile.getPath() + ".new");
        try (FileOutputStream out = new FileOutputStream(next)) {
            out.write(state.toString().getBytes(StandardCharsets.UTF_8));
            out.getFD().sync();
        }
        if (!next.renameTo(stateFile)) throw new IOException("state not saved");
    }

    synchronized String batch() {
        JSONObject using = state.optJSONObject("using");
        return using != null ? using.optString("batch", base) : base;
    }

    InputStream open(String path) throws IOException {
        String sha = files.get(path);
        return sha != null ? new FileInputStream(new File(store, sha)) : bundled.open(path);
    }

    /** What the page asks for while it waits: GET /api/content */
    synchronized String status() {
        try {
            Job now = job;
            JSONArray have = new JSONArray();
            String[] names = store.list();
            if (names != null) for (String name : names) if (name.length() == 64) have.put(name);
            JSONObject o = new JSONObject().put("shell", SHELL).put("base", base).put("using", state.optJSONObject("using"))
                    .put("failed", state.optJSONObject("failed")).put("have", have);
            if (now != null) {
                o.put("job", now.id).put("busy", new JSONObject(now.busy)).put("errors", new JSONObject(now.errors));
            }
            return o.toString();
        } catch (JSONException e) {
            return "{}";
        }
    }

    /** From the page on this phone, over the bridge: { do: 'fetch', job, files: [[url, sha, size]] }, { do: 'use', using }, { do: 'ready' } */
    synchronized void command(String json) {
        try {
            JSONObject m = new JSONObject(json);
            switch (m.getString("do")) {
                case "fetch":
                    fetch(m.getLong("job"), m.getJSONArray("files"));
                    break;
                case "use":
                    use(m.getJSONObject("using"));
                    break;
                case "ready":
                    ready();
                    break;
            }
        } catch (Exception e) {
            android.util.Log.e("ContentStore", "command", e);
        }
    }

    private void use(JSONObject using) throws IOException, JSONException {
        Map<String, String> wanted = filesOf(using);
        if (wanted == null) return;
        using.getString("batch");
        if (state.optBoolean("sure")) state.put("old", state.optJSONObject("using"));
        state.put("using", using).put("sure", false);
        save();
        files = wanted;
    }

    private void ready() throws IOException, JSONException {
        if (state.optBoolean("sure")) return;
        state.put("sure", true).remove("old");
        state.remove("failed");
        save();
        clear(new HashSet<>(files.values()));
    }

    private void fetch(long id, JSONArray list) throws JSONException {
        Job before = job, next = new Job();
        if (before != null) before.pool.shutdownNow();
        next.id = id;
        next.pool = Executors.newFixedThreadPool(4);
        job = next;
        for (int i = 0; i < list.length(); i++) {
            JSONArray f = list.getJSONArray(i);
            String url = f.getString(0), sha = f.getString(1);
            long size = f.getLong(2);
            next.pool.execute(() -> {
                try {
                    if (job == next && !has(sha)) download(next, url, sha, size);
                } catch (Exception e) {
                    next.errors.put(sha, store.getUsableSpace() < size + (8 << 20) ? "storage" : String.valueOf(e.getMessage()));
                }
                next.busy.remove(sha);
            });
        }
        next.pool.shutdown();
    }

    private void download(Job mine, String url, String sha, long size) throws Exception {
        if (!url.startsWith("https://") || !sha.matches("[0-9a-f]{64}")) throw new IOException("not allowed");
        File part = new File(store, sha + "." + mine.id);
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(20000);
        try {
            if (c.getResponseCode() != 200) throw new IOException("HTTP " + c.getResponseCode());
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            long got = 0;
            try (InputStream in = c.getInputStream(); FileOutputStream out = new FileOutputStream(part)) {
                byte[] b = new byte[65536];
                for (int n; (n = in.read(b)) > 0; ) {
                    if (job != mine) throw new IOException("stopped");
                    digest.update(b, 0, n);
                    out.write(b, 0, n);
                    got += n;
                    if (got > size) break;
                    mine.busy.put(sha, got);
                }
                out.getFD().sync();
            }
            StringBuilder hex = new StringBuilder();
            for (byte x : digest.digest()) hex.append(String.format("%02x", x));
            if (got != size || !hex.toString().equals(sha)) throw new IOException("not the file it should be");
            if (!part.renameTo(new File(store, sha))) throw new IOException("not saved");
        } finally {
            part.delete();
            c.disconnect();
        }
    }

    private static String readText(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] b = new byte[16384];
        for (int n; (n = in.read(b)) > 0; ) out.write(b, 0, n);
        return out.toString("UTF-8");
    }
}
