const test = require("node:test");
const assert = require("node:assert/strict");
const xProvider = require("../providers/x");
const mediaService = require("../services/mediaService");
const { formatMediaResult } = require("../services/ytDlpService");

test("accepts X and Twitter status post URLs", () => {
    assert.equal(xProvider.validateUrl("https://x.com/user/status/123456789"), true);
    assert.equal(xProvider.validateUrl("https://twitter.com/user/status/123456789?s=20"), true);
});

test("rejects non-X hosts and URLs without a status post", () => {
    assert.equal(xProvider.validateUrl("https://youtube.com/watch?v=123"), false);
    assert.equal(xProvider.validateUrl("https://x.com/user"), false);
});

test("media service rejects non-X links", async () => {
    const result = await mediaService.processUrl("https://youtube.com/watch?v=123");

    assert.equal(mediaService.detectPlatform("https://youtube.com/watch?v=123"), null);
    assert.equal(result.status, 400);
    assert.equal(result.body.success, false);
});

test("prefers downloadable MP4 formats and excludes HLS playlists", () => {
    const result = formatMediaResult({
        formats: [
            {
                url: "https://video.twimg.com/direct-720.mp4",
                ext: "mp4",
                protocol: "https",
                height: 720,
                vcodec: null,
                acodec: null
            },
            {
                url: "https://video.twimg.com/stream-720.m3u8",
                ext: "mp4",
                protocol: "m3u8_native",
                height: 720,
                vcodec: "avc1.4D400D",
                acodec: "none"
            }
        ]
    }, "X");

    assert.deepEqual(
        result.formats.map(format => ({ quality: format.quality, url: format.url })),
        [{ quality: "720p", url: "https://video.twimg.com/direct-720.mp4" }]
    );
});
