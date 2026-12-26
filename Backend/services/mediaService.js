const x = require("../providers/x");

function detectPlatform(input) {
    return x.validateUrl(input) ? "X" : null;
}

async function processUrl(input) {
    if (!detectPlatform(input)) {
        return {
            status: 400,
            body: {
                success: false,
                message: "Yalnızca X gönderilerindeki video bağlantıları destekleniyor."
            }
        };
    }

    const result = await x.processUrl(input);
    return { status: 200, body: result };
}

module.exports = {
    detectPlatform,
    processUrl
};
