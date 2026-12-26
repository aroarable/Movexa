const savedTheme = localStorage.getItem("movexa-theme");
if (savedTheme === "light" || savedTheme === "dark") {
    document.documentElement.dataset.theme = savedTheme;
}

const API_BASE_URL = (() => {
    const configuredUrl =
        typeof window.MOVEXA_API_URL === "string"
            ? window.MOVEXA_API_URL.trim().replace(/\/+$/, "")
            : "";
    if (configuredUrl) return configuredUrl;

    if (window.location.port === "5500") {
        const backendUrl = new URL(window.location.href);
        backendUrl.port = "3000";
        return backendUrl.origin;
    }
    return "";
})();

document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("downloadForm");
    const videoUrl = document.getElementById("videoUrl");
    const downloadButton = document.getElementById("downloadButton");
    const pasteButton = document.getElementById("pasteButton");
    const inputMessage = document.getElementById("inputMessage");
    const resultContainer = document.getElementById("resultContainer");
    const resultVideo = document.getElementById("resultVideo");
    const resultTitle = document.getElementById("resultTitle");
    const resultAuthor = document.getElementById("resultAuthor");
    const resultFormats = document.getElementById("resultFormats");
    const resultDownload = document.getElementById("resultDownload");
    const themeToggle = document.getElementById("themeToggle");
    const themeColor = document.querySelector('meta[name="theme-color"]');

    function showMessage(message, type = "info") {
        inputMessage.textContent = message;
        inputMessage.dataset.type = type;
    }

    function syncThemeControls() {
        const isDark = document.documentElement.dataset.theme === "dark";
        themeToggle.setAttribute("aria-pressed", String(isDark));
        themeToggle.setAttribute(
            "aria-label",
            isDark ? "Açık temaya geç" : "Koyu temaya geç"
        );
        themeToggle.title = isDark ? "Açık temaya geç" : "Koyu temaya geç";
        if (themeColor) themeColor.content = isDark ? "#181815" : "#f6f4ef";
    }

    syncThemeControls();
    themeToggle.addEventListener("click", () => {
        const nextTheme =
            document.documentElement.dataset.theme === "dark" ? "light" : "dark";
        document.documentElement.dataset.theme = nextTheme;
        localStorage.setItem("movexa-theme", nextTheme);
        syncThemeControls();
    });

    const navigation = document.getElementById("navigation");
    const menuButton = document.getElementById("menuButton");

    function closeMenu() {
        if (!navigation || !menuButton) return;
        navigation.classList.remove("open");
        menuButton.setAttribute("aria-expanded", "false");
        menuButton.setAttribute("aria-label", "Menüyü aç");
    }

    if (navigation && menuButton) {
        menuButton.addEventListener("click", () => {
            const isOpen = navigation.classList.toggle("open");
            menuButton.setAttribute("aria-expanded", String(isOpen));
            menuButton.setAttribute("aria-label", isOpen ? "Menüyü kapat" : "Menüyü aç");
        });

        navigation.querySelectorAll("a").forEach(link => {
            link.addEventListener("click", closeMenu);
        });

        document.addEventListener("click", event => {
            if (
                event.target instanceof Node &&
                !navigation.contains(event.target) &&
                !menuButton.contains(event.target)
            ) {
                closeMenu();
            }
        });

        document.addEventListener("keydown", event => {
            if (event.key === "Escape") closeMenu();
        });
    }

    function isXPostUrl(value) {
        try {
            const url = new URL(value);
            const host = url.hostname.toLowerCase();
            const isXHost =
                host === "x.com" ||
                host.endsWith(".x.com") ||
                host === "twitter.com" ||
                host.endsWith(".twitter.com");
            return (
                ["http:", "https:"].includes(url.protocol) &&
                isXHost &&
                /(?:^|\/)status\/\d+(?:\/|$)/i.test(url.pathname)
            );
        } catch {
            return false;
        }
    }

    function mediaProxyUrl(mediaUrl, download = false) {
        const query = `url=${encodeURIComponent(mediaUrl)}`;
        return `${API_BASE_URL}/api/proxy-media?${query}${download ? "&download=1" : ""}`;
    }

    function clearResult() {
        resultContainer.hidden = true;
        resultVideo.pause();
        resultVideo.removeAttribute("src");
        resultVideo.load();
        resultFormats.replaceChildren();
    }

    function displayResult(data) {
        const formats = Array.isArray(data.formats)
            ? data.formats.filter(format =>
                format &&
                format.type === "video" &&
                typeof format.url === "string" &&
                /^https:\/\//i.test(format.url)
            )
            : [];

        if (formats.length === 0) {
            showMessage("Bu gönderi için indirilebilir bir video bulunamadı.", "error");
            return false;
        }

        formats.sort((left, right) => {
            const leftHeight = Number.parseInt(left.quality, 10) || 0;
            const rightHeight = Number.parseInt(right.quality, 10) || 0;
            return rightHeight - leftHeight;
        });

        function selectFormat(format, selectedButton) {
            resultVideo.src = mediaProxyUrl(format.url);
            resultVideo.load();
            resultDownload.href = mediaProxyUrl(format.url, true);
            resultDownload.download = "movexa-x-video.mp4";
            resultFormats.querySelectorAll("button").forEach(button => {
                button.setAttribute("aria-pressed", String(button === selectedButton));
            });
        }

        resultTitle.textContent = data.title || "X videosu";
        const author = data.author && data.author !== "Bilinmiyor"
            ? data.author.replace(/^@/, "")
            : "";
        resultAuthor.textContent = author ? `@${author}` : "X gönderisi";

        resultFormats.replaceChildren();
        formats.forEach((format, index) => {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "result-format-button";
            button.textContent = format.quality || "Video";
            button.setAttribute("aria-pressed", "false");
            button.addEventListener("click", () => selectFormat(format, button));
            resultFormats.appendChild(button);

            if (index === 0) selectFormat(format, button);
        });

        resultContainer.hidden = false;
        showMessage("Video indirilmeye hazır.", "success");
        resultContainer.scrollIntoView({ behavior: "smooth", block: "nearest" });
        return true;
    }

    if (pasteButton) {
        pasteButton.addEventListener("click", async () => {
            try {
                if (!navigator.clipboard || !navigator.clipboard.readText) {
                    throw new Error("Clipboard access is unavailable");
                }
                videoUrl.value = (await navigator.clipboard.readText()).trim();
                videoUrl.focus();
                showMessage(
                    videoUrl.value ? "Bağlantı yapıştırıldı." : "Panoda bir bağlantı bulunamadı.",
                    videoUrl.value ? "success" : "info"
                );
            } catch {
                showMessage("Panoya erişilemiyor. Bağlantıyı alana kendin yapıştırabilirsin.", "info");
                videoUrl.focus();
            }
        });
    }

    if (form) {
        form.addEventListener("submit", async event => {
            event.preventDefault();
            const url = videoUrl.value.trim();
            clearResult();

            if (!url) {
                showMessage("İndirmek istediğin X gönderisinin bağlantısını gir.", "error");
                videoUrl.focus();
                return;
            }

            if (!isXPostUrl(url)) {
                showMessage("Geçerli bir X gönderi bağlantısı gir (x.com veya twitter.com/status/...).", "error");
                videoUrl.focus();
                return;
            }

            downloadButton.disabled = true;
            downloadButton.querySelector("span").textContent = "Video aranıyor...";
            showMessage("X gönderisi kontrol ediliyor, bu birkaç saniye sürebilir.", "info");

            try {
                const response = await fetch(`${API_BASE_URL}/api/download`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ url })
                });
                const data = await response.json().catch(() => null);

                if (!data) {
                    showMessage(
                        "Sunucudan geçerli yanıt alınamadı. Backend'in 3000 portunda çalıştığını kontrol et.",
                        "error"
                    );
                    return;
                }

                if (!response.ok || !data.success) {
                    showMessage(
                        data && data.message
                            ? data.message
                            : "Video alınamadı. Gönderi herkese açık olmayabilir.",
                        "error"
                    );
                    return;
                }

                displayResult(data);
            } catch (error) {
                console.error("Movexa API hatası:", error);
                showMessage("Sunucuya ulaşılamadı. Movexa sunucusunun çalıştığını kontrol et.", "error");
            } finally {
                downloadButton.disabled = false;
                downloadButton.querySelector("span").textContent = "Videoyu bul";
            }
        });
    }

    let deferredPrompt = null;
    const installButton = document.getElementById("installButton");

    function isInstalled() {
        return window.matchMedia("(display-mode: standalone)").matches ||
            window.navigator.standalone === true;
    }

    if (isInstalled()) installButton.hidden = true;

    window.addEventListener("beforeinstallprompt", event => {
        event.preventDefault();
        deferredPrompt = event;
    });

    window.addEventListener("appinstalled", () => {
        deferredPrompt = null;
        installButton.hidden = true;
    });

    installButton.addEventListener("click", async () => {
        if (deferredPrompt) {
            deferredPrompt.prompt();
            const choice = await deferredPrompt.userChoice;
            if (choice.outcome === "accepted") installButton.hidden = true;
            deferredPrompt = null;
            return;
        }

        const isAppleMobile = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
            (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
        showMessage(
            isAppleMobile
                ? "Safari’de Paylaş düğmesine dokun, ardından “Ana Ekrana Ekle”yi seç."
                : "Tarayıcı menüsünü açıp “Ana ekrana ekle” veya “Uygulamayı yükle” seçeneğini kullan.",
            "info"
        );
    });
});
