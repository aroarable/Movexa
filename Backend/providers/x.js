const {
    runYtDlp,
    formatMediaResult
} = require("../services/ytDlpService");

function validateUrl(input) {
    try {
        const url = new URL(input);
        const host = url.hostname.toLowerCase();
        return (
            ["http:", "https:"].includes(url.protocol) &&
            /(?:^|\/)status\/\d+(?:\/|$)/i.test(url.pathname) &&
            (
                host === "x.com" ||
                host.endsWith(".x.com") ||
                host === "twitter.com" ||
                host.endsWith(".twitter.com")
            )
        );
    } catch {
        return false;
    }
}

async function processUrl(input) {
    if (!validateUrl(input)) {
        throw new Error("Geçerli bir X veya Twitter bağlantısı gir.");
    }

    const data = await runYtDlp(input);
    const result = formatMediaResult(data, "X");
    result.formats = result.formats.filter(format => format.type === "video");
    result.audioUrl = null;
    return result;
}

module.exports = {
    validateUrl,
    processUrl
};
