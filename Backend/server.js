
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
const { Readable } = require("node:stream");
const { pipeline } = require("node:stream/promises");
const path = require("node:path");
const mediaService = require("./services/mediaService");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(helmet());

const allowedOrigins = [
    "http://localhost:5500",
    "http://127.0.0.1:5500",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    ...(process.env.FRONTEND_ORIGINS || "")
        .split(",")
        .map(origin => origin.trim())
        .filter(Boolean)
];

app.use(cors({
    origin: allowedOrigins
}));

app.use(express.json({ limit: "10kb" }));
app.set("trust proxy", 1);

const downloadLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 20,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: {
        success: false,
        message: "Çok fazla istek gönderildi. Lütfen bir dakika sonra tekrar dene."
    }
});

app.get("/api/health", (req, res) => {
    res.json({
        success: true,
        service: "Movexa API",
        status: "online"
    });
});

app.post("/api/download", downloadLimiter, async (req, res) => {
    const { url } = req.body;

    if (!url || typeof url !== "string") {
        return res.status(400).json({
            success: false,
            message: "Lütfen bir bağlantı gir."
        });
    }

    try {
        const result = await mediaService.processUrl(url);
        return res.status(result.status).json(result.body);
    } catch (error) {
        console.error("Medya sağlayıcı hatası:", error.message);
        return res.status(502).json({
            success: false,
            message: error.message || "Video işlenemedi."
        });
    }
});

app.get("/api/proxy-media", downloadLimiter, async (req, res) => {
    const rawUrl = typeof req.query.url === "string" ? req.query.url : "";

    try {
        const url = new URL(rawUrl);
        const host = url.hostname.toLowerCase();
        const allowed =
            url.protocol === "https:" &&
            (host === "twimg.com" || host.endsWith(".twimg.com"));

        if (!allowed) {
            return res.status(400).json({
                success: false,
                message: "Geçersiz medya adresi."
            });
        }

        res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");

        const headers = {};
        if (req.headers.range) headers.Range = req.headers.range;

        const controller = new AbortController();
        const timeout = setTimeout(() => {
            const error = new Error("Medya sunucusu zaman aşımına uğradı.");
            error.name = "TimeoutError";
            controller.abort(error);
        }, 30000);
        const abortOnClientClose = () => {
            if (!res.writableEnded) controller.abort();
        };
        res.once("close", abortOnClientClose);

        try {
            const response = await fetch(url, {
                headers,
                redirect: "follow",
                signal: controller.signal
            });
            clearTimeout(timeout);

            if (!response.ok && response.status !== 206) {
                return res.status(502).json({
                    success: false,
                    message: "Medya sunucusundan dosya alınamadı."
                });
            }

            res.status(response.status);

            const contentType = response.headers.get("content-type");
            const contentLength = response.headers.get("content-length");
            const acceptRanges = response.headers.get("accept-ranges");
            const contentRange = response.headers.get("content-range");

            if (contentType) res.setHeader("Content-Type", contentType);
            if (contentLength) res.setHeader("Content-Length", contentLength);
            if (acceptRanges) res.setHeader("Accept-Ranges", acceptRanges);
            if (contentRange) res.setHeader("Content-Range", contentRange);

            const disposition = req.query.download === "1" ? "attachment" : "inline";
            res.setHeader(
                "Content-Disposition",
                `${disposition}; filename="movexa-x-video.mp4"`
            );

            await pipeline(Readable.fromWeb(response.body), res);
        } catch (error) {
            if (res.destroyed) {
                console.warn("Medya akışı istemci bağlantısı kesildi:", error.message);
                return;
            }

            if (error.name === "TimeoutError") {
                console.error("Medya proxy zaman aşımı:", error.message);
                return res.status(504).json({
                    success: false,
                    message: "Medya sunucusu zaman aşımına uğradı. Tekrar dene."
                });
            }

            console.error("Medya proxy hatası:", error.message);
            if (res.headersSent) return res.end();
            return res.status(502).json({
                success: false,
                message: "Medya dosyası şu anda indirilemiyor."
            });
        } finally {
            clearTimeout(timeout);
            res.off("close", abortOnClientClose);
        }
    } catch (error) {
        console.error("Medya proxy isteği işlenemedi:", error.message);
        return res.status(502).json({
            success: false,
            message: "Medya dosyası şu anda indirilemiyor."
        });
    }
});

app.use("/api", (req, res) => {
    res.status(404).json({
        success: false,
        message: "API adresi bulunamadı."
    });
});

const siteRoot = path.resolve(__dirname, "..");
app.get("/", (req, res) => {
    res.redirect(302, "/Anasayfa/index.html");
});
app.use("/Anasayfa", express.static(path.join(siteRoot, "Anasayfa")));
app.use("/CSS", express.static(path.join(siteRoot, "CSS")));
app.use("/JS", express.static(path.join(siteRoot, "JS")));
app.use("/PWA", express.static(path.join(siteRoot, "PWA")));
app.get("/service-worker.js", (req, res) => {
    res.sendFile(path.join(siteRoot, "service-worker.js"));
});

app.listen(PORT, () => {
    console.log(`Movexa API çalışıyor: http://localhost:${PORT}`);
});
