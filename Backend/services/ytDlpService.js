const { spawn } = require("node:child_process");

const cache = new Map();

function runYtDlp(url, timeoutMs = 60000) {
    const cached = cache.get(url);
    if (cached && Date.now() - cached.cachedAt < 5 * 60 * 1000) {
        return Promise.resolve(cached.result);
    }

    return new Promise((resolve, reject) => {
        const child = spawn(
            "python",
            ["-m", "yt_dlp", "--dump-single-json", "--skip-download", "--no-warnings", "--no-playlist", url],
            { windowsHide: true }
        );

        let stdout = "";
        let stderr = "";
        let settled = false;

        const timer = setTimeout(() => {
            if (settled) return;
            settled = true;
            child.kill();
            reject(new Error("Medya sağlayıcısı zaman aşımına uğradı."));
        }, timeoutMs);

        child.stdout.on("data", chunk => {
            stdout += chunk.toString();
        });

        child.stderr.on("data", chunk => {
            stderr += chunk.toString();
        });

        child.on("error", error => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            reject(new Error(`Medya çıkarıcı başlatılamadı: ${error.message}`));
        });

        child.on("close", code => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);

            if (code !== 0) {
                const message = stderr.toLowerCase();
                if (message.includes("sign in") || message.includes("login")) {
                    reject(new Error("Bu içerik oturum açmayı gerektiriyor."));
                } else if (message.includes("no video could be found")) {
                    reject(new Error("Bu X gönderisinde indirilebilir bir video bulunamadı."));
                } else if (message.includes("private video")) {
                    reject(new Error("Bu içerik özel veya erişim kısıtlı."));
                } else if (message.includes("drm")) {
                    reject(new Error("Bu içerik DRM korumalı olduğu için indirilemez."));
                } else {
                    reject(new Error("Medya bağlantısı işlenemedi veya içerik erişilebilir değil."));
                }
                return;
            }

            try {
                const result = JSON.parse(stdout);
                cache.set(url, { cachedAt: Date.now(), result });
                resolve(result);
            } catch {
                reject(new Error("Sağlayıcı geçerli bir medya bilgisi döndürmedi."));
            }
        });
    });
}

function isSafeMediaUrl(input) {
    try {
        const url = new URL(input);
        if (url.protocol !== "https:") return false;

        const host = url.hostname.toLowerCase();
        return host === "twimg.com" || host.endsWith(".twimg.com");
    } catch {
        return false;
    }
}

function formatMediaResult(input, platform) {
    const formats = [];
    const seen = new Set();

    for (const format of input.formats || []) {
        if (!format?.url || !isSafeMediaUrl(format.url)) continue;
        if (format.protocol && !format.protocol.startsWith("http")) continue;
        if (
            format.url.includes("/manifest/hls_playlist/") ||
            format.url.includes(".m3u8")
        ) continue;

        const isVideo =
            (format.vcodec && format.vcodec !== "none") ||
            (format.ext === "mp4" &&
                Number.isFinite(format.height) &&
                format.height > 0);
        const hasAudio =
            format.acodec &&
            format.acodec !== "none";

        if (isVideo && format.ext === "mp4") {
            const quality =
                format.height
                    ? `${format.height}p`
                    : format.format_note || "Standart";
            const key = `video:${format.height || quality}:${format.url}`;

            const qualityKey = `video:${quality}`;

            if (!seen.has(qualityKey)) {
                seen.add(qualityKey);
                formats.push({
                    quality,
                    type: "video",
                    url: format.url,
                    size: format.filesize || format.filesize_approx || null
                });
            }
        }
    }

    if (formats.length === 0) {
        for (const format of input.formats || []) {
            if (
                format?.url &&
                isSafeMediaUrl(format.url) &&
                (!format.protocol || format.protocol.startsWith("http")) &&
                !format.url.includes("/manifest/hls_playlist/") &&
                !format.url.includes(".m3u8") &&
                format.vcodec &&
                format.vcodec !== "none"
            ) {
                const quality = format.height ? `${format.height}p` : "Video";
                if (seen.has(`video:${quality}`)) continue;
                seen.add(`video:${quality}`);
                formats.push({
                    quality,
                    type: "video",
                    url: format.url,
                    size: format.filesize || format.filesize_approx || null
                });
            }
        }
    }

    const bestAudio = (input.formats || [])
        .filter(format =>
            format?.url &&
            isSafeMediaUrl(format.url) &&
            format.acodec &&
            format.acodec !== "none" &&
            (!format.vcodec || format.vcodec === "none")
        )
        .sort((a, b) =>
            (b.abr || b.tbr || 0) - (a.abr || a.tbr || 0)
        )[0];

    if (bestAudio) {
        formats.push({
            quality: "Ses",
            type: "audio",
            url: bestAudio.url,
            size: bestAudio.filesize || bestAudio.filesize_approx || null
        });
    }

    if (formats.length === 0) {
        throw new Error("İçerik için indirilebilir bir medya biçimi bulunamadı.");
    }

    return {
        success: true,
        platform,
        title: input.title || `${platform} içeriği`,
        author:
            input.uploader ||
            input.channel ||
            input.creator ||
            input.uploader_id ||
            "Bilinmiyor",
        thumbnail:
            typeof input.thumbnail === "string" ? input.thumbnail : null,
        duration:
            typeof input.duration === "number" ? input.duration : null,
        formats,
        downloadUrl: formats.find(format => format.type === "video")?.url || null,
        audioUrl: formats.find(format => format.type === "audio")?.url || null
    };
}

module.exports = {
    runYtDlp,
    isSafeMediaUrl,
    formatMediaResult
};
